"""
智能识别模块：
  - pyzbar       → 识别二维码/条形码（高精度提取发票号）
  - pytesseract  → 图像 OCR 识别
  - pdfplumber   → PDF 文本提取
  - regex        → 正则匹配核心字段
"""

import io
import re
import logging
from datetime import datetime
from typing import Dict, Any, Optional

import pytesseract
from PIL import Image, ImageFilter, ImageEnhance
import pdfplumber
from pyzbar.pyzbar import decode

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# 类别关键词库
# ---------------------------------------------------------------------------
CATEGORY_KEYWORDS: Dict[str, list] = {
    "meal": [
        "餐", "饭", "食", "饮", "咖啡", "茶", "酒", "料理", "火锅", "烧烤",
        "restaurant", "cafe", "coffee", "food", "dining", "meal", "bistro",
    ],
    "transport": [
        "交通", "出行", "打车", "滴滴", "高铁", "火车", "机票", "航空", "地铁",
        "公交", "出租", "taxi", "uber", "didi", "train", "flight",
    ],
    "office": [
        "办公", "文具", "耗材", "打印", "复印", "电脑", "设备", "软件", "会议",
        "office", "supply", "supplies", "stationery",
    ],
    "entertainment": [
        "娱乐", "游乐", "电影", "ktv", "演出", "展览", "体育", "健身",
        "entertainment", "cinema", "movie",
    ],
}


# ---------------------------------------------------------------------------
# 图像预处理
# ---------------------------------------------------------------------------

def _preprocess_image(img: Image.Image) -> Image.Image:
    """灰度化、锐化及对比度增强。"""
    img = img.convert("L")
    img = img.filter(ImageFilter.SHARPEN)
    enhancer = ImageEnhance.Contrast(img)
    img = enhancer.enhance(2.0)
    return img


# ---------------------------------------------------------------------------
# 文本提取核心
# ---------------------------------------------------------------------------

def _extract_text_from_image(file_bytes: bytes) -> str:
    """使用 Tesseract OCR 提取文本。"""
    img = Image.open(io.BytesIO(file_bytes))
    img = _preprocess_image(img)
    text = pytesseract.image_to_string(img, lang="chi_sim+eng", config="--psm 6")
    return text


def _extract_text_from_pdf(file_bytes: bytes) -> str:
    """直接提取 PDF 文本。"""
    all_text: list[str] = []
    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text() or ""
            all_text.append(page_text)
    return "\n".join(all_text)


# ---------------------------------------------------------------------------
# 字段解析器
# ---------------------------------------------------------------------------

def _parse_amount(text: str) -> Optional[float]:
    """提取报销金额。"""
    patterns = [
        r"(?:合计|总计|实付|金额|小计|收款|价税合计)[^\d]*([0-9]{1,6}(?:[,，][0-9]{3})*(?:\.[0-9]{1,2})?)",
        r"(?:total|amount|subtotal)[^\d]*([0-9]{1,6}(?:[,，][0-9]{3})*(?:\.[0-9]{1,2})?)",
        r"[¥￥\$€]\s*([0-9]{1,6}(?:[,，][0-9]{3})*(?:\.[0-9]{1,2})?)",
    ]
    candidates: list[float] = []
    for pattern in patterns:
        for m in re.finditer(pattern, text, re.IGNORECASE):
            raw = m.group(1).replace(",", "").replace("，", "")
            try:
                val = float(raw)
                if 0.01 <= val <= 999_999: candidates.append(val)
            except ValueError: pass
    return max(candidates) if candidates else None


def _parse_date(text: str) -> Optional[str]:
    """提取日期 (YYYY-MM-DD)。"""
    patterns = [
        (r"(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日", "%Y-%m-%d"),
        (r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", "%Y-%m-%d"),
    ]
    for pattern, fmt in patterns:
        m = re.search(pattern, text)
        if m:
            try:
                year, month, day = m.group(1), m.group(2), m.group(3)
                datetime(int(year), int(month), int(day))
                return f"{int(year)}-{int(month):02d}-{int(day):02d}"
            except ValueError: continue
    return None


def _parse_merchant(text: str) -> Optional[str]:
    """提取销售方。"""
    # 专项识别
    if "铁路" in text or "车票" in text:
        railway_match = re.search(r"([^\s\n]*铁路局|[^\s\n]*站)", text)
        if railway_match: return railway_match.group(1)
        if "中国铁路" in text: return "中国铁路"

    label_patterns = [
        r"(?:销售方|商户|商家|店名|单位名称|名称)[：:]\s*(.+)",
        r"(?:seller|merchant|vendor|company)[:\s]+(.+)",
    ]
    buyer_labels = ["购买方", "发票抬头", "付款人", "购货单位"]
    
    for pattern in label_patterns:
        m = re.search(pattern, text, re.IGNORECASE)
        if m:
            name = m.group(1).strip().split("\n")[0].strip()
            if not any(bl in name for bl in buyer_labels): return name[:60]

    for line in text.splitlines():
        line = line.strip()
        if any(kw in line for kw in ["公司", "中心", "局", "店", "行"]):
            if not any(bl in line for bl in buyer_labels) and len(line) > 4:
                clean_line = re.sub(r"^[^\u4e00-\u9fa5]+", "", line)
                if clean_line: return clean_line[:60]
    return None


def _parse_category(text: str) -> str:
    """费用自动归类。"""
    text_lower = text.lower()
    scores: Dict[str, int] = {cat: 0 for cat in CATEGORY_KEYWORDS}
    for cat, keywords in CATEGORY_KEYWORDS.items():
        for kw in keywords:
            if kw.lower() in text_lower: scores[cat] += 1
    best_cat = max(scores, key=lambda c: scores[c])
    return best_cat if scores[best_cat] > 0 else "other"


# ---------------------------------------------------------------------------
# 公开接口
# ---------------------------------------------------------------------------

def ocr_extract(file_bytes: bytes, content_type: str) -> Dict[str, Any]:
    """
    全量识别入口：
    扫码 -> 文本提取 -> 字段解析 -> 默认值处理
    """
    # 1. 扫码识别
    raw_qr_data = None
    try:
        img = Image.open(io.BytesIO(file_bytes))
        decoded_objs = decode(img)
        if decoded_objs:
            raw_qr_data = decoded_objs[0].data.decode('utf-8')
            logger.info(f"[OCR] 识别到二维码/条形码: {raw_qr_data}")
    except Exception as e:
        logger.warning(f"[OCR] 扫码跳过: {e}")

    # 2. 文本提取
    try:
        if content_type == "application/pdf":
            text = _extract_text_from_pdf(file_bytes)
        else:
            text = _extract_text_from_image(file_bytes)
    except Exception as exc:
        logger.error(f"[OCR] 提取失败: {exc}")
        text = ""

    # 3. 字段解析
    amount   = _parse_amount(text)
    date     = _parse_date(text)
    merchant = _parse_merchant(text)
    category = _parse_category(text)

    # 4. 发票号码（优先扫码结果）
    invoice_num = None
    if raw_qr_data and "," in raw_qr_data:
        parts = raw_qr_data.split(",")
        if len(parts) > 3: invoice_num = parts[3]

    if not invoice_num:
        num_patterns = [
            r"(?:发票号码|NO|No|Number)[:：\s]*([0-9]{8,20})",
            r"(?:代码|Code)[:：\s]*([0-9]{10,12})",
        ]
        for p in num_patterns:
            match = re.search(p, text, re.IGNORECASE)
            if match:
                invoice_num = match.group(1)
                break

    today = datetime.today().strftime("%Y-%m-%d")

    return {
        "amount":   amount if amount is not None else 0.0,
        "date":     date if date is not None else today,
        "merchant": merchant if merchant is not None else "Unknown Merchant",
        "category": category,
        "invoice_number": invoice_num,
        "raw_text": text[:2000], 
    }
