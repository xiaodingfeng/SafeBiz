from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
import uuid

from app.database import get_db
from app.models import User, Expense, SystemRule
from app.schemas import UserOut, SystemRuleCreate, SystemRuleOut
from app.auth import get_current_user
from app.risk import validate_condition

router = APIRouter(prefix="/api/admin", tags=["admin"])

def check_admin(user: User = Depends(get_current_user)):
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return user

# --- 系统规则管理 ---

@router.post("/rules", response_model=SystemRuleOut)
def create_system_rule(rule: SystemRuleCreate, db: Session = Depends(get_db), _ = Depends(check_admin)):
    if not validate_condition(rule.condition):
        raise HTTPException(status_code=400, detail="无效的规则表达式。例如: amount > 1000")
    new_rule = SystemRule(id=str(uuid.uuid4()), **rule.dict())
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule

@router.get("/rules", response_model=List[SystemRuleOut])
def list_system_rules(db: Session = Depends(get_db), _ = Depends(check_admin)):
    return db.query(SystemRule).all()

@router.delete("/rules/{rule_id}")
def delete_system_rule(rule_id: str, db: Session = Depends(get_db), _ = Depends(check_admin)):
    db.query(SystemRule).filter(SystemRule.id == rule_id).delete()
    db.commit()
    return {"message": "规则已删除"}

# --- 用户与系统管理 ---

@router.get("/users", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), _ = Depends(check_admin)):
    return db.query(User).all()

@router.get("/stats")
def get_global_stats(db: Session = Depends(get_db), _ = Depends(check_admin)):
    def get_sum(status: Optional[str] = None):
        query = db.query(func.sum(Expense.amount))
        if status:
            query = query.filter(Expense.storage_status == status)
        return query.scalar() or 0

    total_amount = float(get_sum())
    confirmed_amount = float(get_sum("已入库"))
    rejected_amount = float(get_sum("已拒绝"))
    pending_amount = float(get_sum("待处理"))
    
    total_expenses = db.query(func.count(Expense.id)).scalar()
    total_users = db.query(func.count(User.id)).scalar()
    
    return {
        "total_expenses": total_expenses,
        "total_users": total_users,
        "total_amount": total_amount,
        "confirmed_amount": confirmed_amount,
        "rejected_amount": rejected_amount,
        "pending_amount": pending_amount
    }
