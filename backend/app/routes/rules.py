from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import uuid

from app.database import get_db
from app.models import Rule, User
from app.schemas import RuleCreate, RuleOut
from app.auth import get_current_user
from app.risk import validate_condition

router = APIRouter(prefix="/api/rules", tags=["rules"])


@router.post("/", response_model=RuleOut)
def create_rule(
    rule_data: RuleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new risk rule."""
    if not validate_condition(rule_data.condition):
        raise HTTPException(
            status_code=400, 
            detail="无效的规则表达式。例如: amount > 1000"
        )

    new_rule = Rule(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        name=rule_data.name,
        condition=rule_data.condition,
        action=rule_data.action
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule


@router.get("/", response_model=List[RuleOut])
def list_rules(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all rules for the current user."""
    rules = db.query(Rule).filter(Rule.user_id == current_user.id).all()
    return rules


@router.delete("/{rule_id}")
def delete_rule(
    rule_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a rule."""
    rule = db.query(Rule).filter(Rule.id == rule_id, Rule.user_id == current_user.id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    
    db.delete(rule)
    db.commit()
    return {"message": "Rule deleted"}
