import uuid
import logging
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.models import Expense, User
from app.schemas import ExpenseOut, UploadResponse, PaginatedExpensesOut
from app.ocr import ocr_extract
from app.risk import evaluate_risk
from app.ai import generate_ai_comment, generate_auto_decision
from app.auth import get_current_user
from sqlalchemy import func, String
from datetime import datetime

router = APIRouter(prefix="/api/expenses", tags=["expenses"])
logger = logging.getLogger(__name__)


@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    返回今日、本月、本年的累计金额统计。
    维度：总金额 (total), 入库金额 (confirmed), 拒绝入库金额 (rejected), 待处理金额 (pending)
    """
    now = datetime.now()
    today_str = now.strftime("%Y-%m-%d")
    month_str = now.strftime("%Y-%m-")
    year_str  = now.strftime("%Y-")

    def get_dimension_sum(date_filter, storage_status_filter: Optional[str] = None):
        query = db.query(func.sum(Expense.amount)).filter(
            Expense.user_id == current_user.id,
            Expense.created_at.cast(String).like(f"{date_filter}%")
        )
        if storage_status_filter:
            query = query.filter(Expense.storage_status == storage_status_filter)
        return query.scalar() or 0

    def get_stats_for_period(date_p):
        return {
            "total": float(get_dimension_sum(date_p)),
            "confirmed": float(get_dimension_sum(date_p, "已入库")),
            "rejected": float(get_dimension_sum(date_p, "已拒绝")),
            "pending": float(get_dimension_sum(date_p, "待处理")),
        }

    return {
        "today": get_stats_for_period(today_str),
        "month": get_stats_for_period(month_str),
        "year": get_stats_for_period(year_str)
    }


@router.post("/upload-batch", response_model=List[UploadResponse])
async def upload_batch_expenses(
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量上传发票（并行处理）"""
    import asyncio
    
    async def safe_upload(file):
        try:
            return await upload_expense(file, db, current_user)
        except Exception as e:
            logger.error(f"Batch upload failed for {file.filename}: {e}")
            return None

    # Parallelize the OCR and AI calls
    tasks = [safe_upload(f) for f in files]
    results = await asyncio.gather(*tasks)
    
    # Filter out None results (failed uploads)
    return [r for r in results if r is not None]


@router.post("/confirm-batch")
async def confirm_batch_expenses(
    expense_ids: List[str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量确认入库。不修改风险状态值。"""
    updated_count = db.query(Expense).filter(
        Expense.id.in_(expense_ids),
        Expense.user_id == current_user.id
    ).update({
        "is_confirmed": True,
        "storage_status": "已入库",
        "updated_at": datetime.now()
    }, synchronize_session=False)
    db.commit()
    return {"message": f"成功批量入库 {updated_count} 张发票"}


@router.post("/confirm/{expense_id}")
async def confirm_expense(
    expense_id: str, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    """用户点击确认入库。不修改风险状态值。"""
    expense = db.query(Expense).filter(Expense.id == expense_id, Expense.user_id == current_user.id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    expense.is_confirmed = True
    expense.storage_status = "已入库"
    db.commit()
    return {
        "message": "发票已确认入库", 
        "invoice_number": expense.invoice_number,
        "is_duplicate": "系统拦截" in (expense.risk_reason or "")
    }


@router.post("/upload", response_model=UploadResponse)
async def upload_expense(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Upload an invoice file (image or PDF).
    Steps:
      1. OCR extraction
      2. Rule-based risk evaluation
      3. AI comment generation
      4. AI Agent Auto-decision
      5. Persist to database
    """
    # ... (OCR logic remains the same) ...
    # --- Read bytes ---
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # --- Step 1: Real OCR ---
    try:
        ocr_data = ocr_extract(file_bytes, file.content_type)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"OCR processing failed: {exc}")

    amount   = ocr_data["amount"]
    date     = ocr_data["date"]
    merchant = ocr_data["merchant"]
    category = ocr_data["category"]
    invoice_number = ocr_data["invoice_number"]
    raw_text = ocr_data.get("raw_text", "")

    # --- Step 1.1: Intelligent Full AI Re-parsing ---
    # Trigger AI if any core field is suspect (zero amount, default date, or missing merchant/ID)
    is_suspect = (
        amount <= 0 or 
        not invoice_number or 
        merchant == "Unknown Merchant" or
        category == "other"
    )

    if is_suspect and raw_text:
        logger.info("[OCR] Data incomplete or suspect. Triggering full AI re-parsing...")
        from app.ai import ai_reparse_text
        try:
            ai_data = await ai_reparse_text(raw_text)
            
            if ai_data:
                # Validate AI data before overwriting
                ai_amount = ai_data.get("amount")
                ai_date = ai_data.get("date")
                
                # Only overwrite if AI provided valid basic info (amount or date)
                if ai_amount is not None:
                    amount = float(ai_amount)
                    logger.info(f"[OCR] AI Overwrite Amount: {amount}")
                
                if ai_date:
                    date = str(ai_date)
                    logger.info(f"[OCR] AI Overwrite Date: {date}")
                
                if ai_data.get("merchant"):
                    merchant = str(ai_data["merchant"])
                
                if ai_data.get("category"):
                    category = str(ai_data["category"])
                    
                if ai_data.get("invoice_number"):
                    invoice_number = str(ai_data["invoice_number"])
                
                logger.info("[OCR] Full AI re-parsing successful.")
        except Exception as ai_err:
            logger.error(f"[OCR] AI re-parsing failed: {ai_err}. Falling back to OCR results.")

    # --- Step 2: Risk evaluation ---
    status, risk_reason = evaluate_risk(
        amount, date, merchant, category, db, 
        user_id=current_user.id, 
        invoice_number=invoice_number
    )

    # --- Step 3: AI comment ---
    ai_comment = await generate_ai_comment(amount, date, merchant, risk_reason)

    # --- Step 4: AI Agent Auto-decision ---
    decision_map = {
        "approved": "自动通过",
        "rejected": "自动拒绝",
        "need_review": "需人工审核"
    }
    
    ai_decision = await generate_auto_decision(amount, date, merchant, category, risk_reason)
    
    final_decision = decision_map.get(ai_decision.get("decision"), "需人工审核")
    confidence = ai_decision.get("confidence", 0.0)
    decision_reason = ai_decision.get("reason", "AI 代理决策引擎未能返回理由")

    # --- Step 5: Save to DB ---
    expense = Expense(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        invoice_number=invoice_number,
        amount=amount,
        date=date,
        merchant=merchant,
        category=category,
        status=status,
        risk_reason=risk_reason,
        ai_comment=ai_comment,
        final_decision=final_decision,
        confidence=confidence,
        decision_reason=decision_reason
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)

    # Use dict to populate UploadResponse to avoid Pydantic validation issues with new fields
    return {
        **expense.__dict__,
        "message": f"发票处理成功。AI 代理决策：{final_decision} (置信度: {confidence*100:.0f}%)"
    }


@router.post("/reject/{expense_id}")
async def reject_expense(
    expense_id: str, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    """手动拒绝该发票。拒绝后将同步标记为已归档，不可再次修改。库状态变为‘已拒绝’，风险状态保持不变。"""
    expense = db.query(Expense).filter(Expense.id == expense_id, Expense.user_id == current_user.id).first()
    if not expense:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    if expense.is_confirmed:
        raise HTTPException(status_code=400, detail="已归档记录不可修改状态")
    
    # expense.status = "已拒绝"  <-- Removed as per requirement: "不要修改风险状态"
    expense.storage_status = "已拒绝"
    expense.is_confirmed = True
    expense.risk_reason = (expense.risk_reason or "") + " (用户手动拒绝入库)"
    db.commit()
    return {"message": "发票已被拒绝入库并归档"}


@router.get("/", response_model=PaginatedExpensesOut)
def list_expenses(
    page: int = 1,
    size: int = 10,
    merchant: Optional[str] = None,
    status: Optional[str] = None,
    storage_status: Optional[str] = None,
    invoice_number: Optional[str] = None,
    is_confirmed: Optional[bool] = None,
    date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Return current user's expense records with pagination and multi-field search."""
    skip = (page - 1) * size
    query = db.query(Expense).filter(Expense.user_id == current_user.id)
    
    if merchant:
        query = query.filter(Expense.merchant.ilike(f"%{merchant}%"))
    if status:
        query = query.filter(Expense.status == status)
    if storage_status:
        query = query.filter(Expense.storage_status == storage_status)
    if invoice_number:
        query = query.filter(Expense.invoice_number.ilike(f"%{invoice_number}%"))
    if is_confirmed is not None:
        query = query.filter(Expense.is_confirmed == is_confirmed)
    if date:
        query = query.filter(Expense.date == date)
        
    total = query.count()
    expenses = query.order_by(Expense.created_at.desc()).offset(skip).limit(size).all()
    
    import math
    pages = math.ceil(total / size) if total > 0 else 0

    return {
        "items": expenses,
        "total": total,
        "page": page,
        "size": size,
        "pages": pages
    }
