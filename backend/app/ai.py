"""
AI audit comment generator.
Uses SiliconFlow API (OpenAI-compatible) with Qwen2.5-7B-Instruct.
Falls back to rule-based templates when the API is unavailable.
"""

import os
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# SiliconFlow configuration  (OpenAI-compatible endpoint)
# ---------------------------------------------------------------------------
SILICONFLOW_API_KEY = os.getenv(
    "SILICONFLOW_API_KEY",
    "sk-ijoeeqzztrkagmhiusgiobevbqfoefarsbqxibzkuotnpuza",
)
SILICONFLOW_API_URL = "https://api.siliconflow.cn/v1/chat/completions"
SILICONFLOW_MODEL   = os.getenv("SILICONFLOW_MODEL", "Qwen/Qwen2.5-7B-Instruct")


# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = (
    "你是一名专业的财务审计师，正在审核员工的报销申请。"
    "你的任务是编写简洁、清晰的审计意见。"
    "始终使用中文回答。意见字数控制在 40 字以内。"
)


# ---------------------------------------------------------------------------
# Public interface
# ---------------------------------------------------------------------------

async def generate_ai_comment(
    amount: float,
    date: str,
    merchant: str,
    risk_reason: Optional[str],
) -> str:
    """
    Call SiliconFlow (Qwen2.5-7B-Instruct) to generate an audit comment.
    Automatically falls back to rule-based comments on any failure.
    """
    if not SILICONFLOW_API_KEY:
        return _fallback_comment(amount, date, merchant, risk_reason)

    risk_text = risk_reason or "未检测到风险点。"
    # Ensure amount is a float to avoid formatting errors
    safe_amount = float(amount) if amount is not None else 0.0

    user_prompt = (
        f"分析以下费用并提供简短的审计意见（最多 40 字）：\n\n"
        f"  金额   : ¥{safe_amount:.2f}\n"
        f"  日期   : {date}\n"
        f"  商家   : {merchant}\n"
        f"  风险点 : {risk_text}\n"
    )

# ... (rest of the function logic remains same) ...

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                SILICONFLOW_API_URL,
                headers={
                    "Authorization": f"Bearer {SILICONFLOW_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": SILICONFLOW_MODEL,
                    "max_tokens": 100,
                    "temperature": 0.3,
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user",   "content": user_prompt},
                    ],
                },
            )
            response.raise_for_status()
            data = response.json()
            comment = data["choices"][0]["message"]["content"].strip()
            logger.info("[AI] comment generated (%d chars)", len(comment))
            return comment

    except httpx.HTTPStatusError as exc:
        logger.error("[AI] HTTP %s — %s", exc.response.status_code, exc.response.text[:200])
    except Exception as exc:
        logger.error("[AI] SiliconFlow call failed: %s", exc)

    return _fallback_comment(amount, date, merchant, risk_reason)


import json

# ... existing code ...

async def ai_reparse_text(raw_text: str) -> dict:
    """
    利用 AI 对原始文本进行全量结构化提取。
    """
    if not SILICONFLOW_API_KEY:
        return {}

    prompt = (
        f"请从以下 OCR 文本中准确提取发票信息。请务必区分 '销售方 (Seller)' 和 '购买方 (Buyer)'：\n"
        f"1. merchant (销售方/商家名称，例如：'上海铁路局'、'XX餐饮公司')。不要将个人姓名或购买单位识别为销售方。\n"
        f"2. invoice_number (发票号码，通常是8位或20位数字)\n"
        f"3. amount (报销总金额，数字格式，例如：125.50)\n"
        f"4. date (发票日期，格式：YYYY-MM-DD)\n"
        f"5. category (分类，仅限: meal, transport, office, entertainment, other)\n\n"
        f"文本内容：\n{raw_text[:2000]}\n\n"
        f"注意：只返回 JSON，不要任何解释文字。"
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                SILICONFLOW_API_URL,
                headers={"Authorization": f"Bearer {SILICONFLOW_API_KEY}"},
                json={
                    "model": SILICONFLOW_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.1
                }
            )
            response.raise_for_status()
            data = json.loads(response.json()["choices"][0]["message"]["content"])
            # Ensure amount is float
            if 'amount' in data:
                try:
                    data['amount'] = float(str(data['amount']).replace(',', ''))
                except:
                    pass
            return data
    except Exception as e:
        logger.error("[AI Reparse] Failed: %s", e)
        return {}


async def generate_auto_decision(
    amount: float,
    date: str,
    merchant: str,
    category: str,
    risk_reason: Optional[str],
) -> dict:
    """
    AI Agent decides the final status: approved, rejected, or need_review.
    Returns a dict with 'decision', 'confidence', and 'reason'.
    """
    if not SILICONFLOW_API_KEY:
        return {"decision": "need_review", "confidence": 0.5, "reason": "AI服务不可用"}

    risk_text = risk_reason or "无明显风险点"
    safe_amount = float(amount) if amount is not None else 0.0
    
    agent_prompt = (
        f"作为 AI 审批员，请对以下报销单做出最终决策：\n\n"
        f"金额: ¥{safe_amount:.2f}\n"
        f"日期: {date}\n"
        f"商家: {merchant}\n"
        f"类别: {category}\n"
        f"风控引擎输出: {risk_text}\n\n"
        f"请返回 JSON 格式，包含：\n"
        f"1. decision: ('approved', 'rejected', 'need_review')\n"
        f"2. confidence: (0.0 到 1.0 的浮点数)\n"
        f"3. reason: (简短的中文决策理由)\n"
        f"注意：只返回 JSON 文本，不要有其他解释性文字。"
    )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                SILICONFLOW_API_URL,
                headers={
                    "Authorization": f"Bearer {SILICONFLOW_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": SILICONFLOW_MODEL,
                    "max_tokens": 200,
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": "You are a precise AI Agent specialized in financial approvals. Output strictly JSON."},
                        {"role": "user",   "content": agent_prompt},
                    ],
                },
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"].strip()
            
            # Clean up potential markdown formatting
            if content.startswith("```json"):
                content = content[7:-3].strip()
            elif content.startswith("```"):
                content = content[3:-3].strip()
                
            decision_data = json.loads(content)
            return decision_data

    except Exception as exc:
        logger.error("[AI Agent] Auto-decision failed: %s", exc)
        return {"decision": "need_review", "confidence": 0.0, "reason": "AI 决策过程中出错"}

def _fallback_comment(
    amount: float,
    date: str,
    merchant: str,
    risk_reason: Optional[str],
) -> str:
    """当 AI API 无法访问时使用的确定性后备方案。"""
    if not risk_reason:
        return (
            f"金额为 ¥{amount:.2f} 的 {merchant}（日期：{date}）报销单符合政策，未发现问题。"
        )
    if "重复" in risk_reason or "Duplicate" in risk_reason:
        return (
            f"检测到重复提交：¥{amount:.2f}（日期：{date}）。请核实是否为多次报销。"
        )
    if "类别" in risk_reason or "Category" in risk_reason:
        return (
            f"费用类别不属于报销政策覆盖范围。请重新分类或申请主管批准。"
        )
    if "超过" in risk_reason or "exceeds" in risk_reason:
        return (
            f"在 {merchant} 的高额支出 ¥{amount:.2f}。报销前需由主管签核。"
        )
    return f"该笔报销需要审核：{risk_reason[:80]}。"
