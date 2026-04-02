from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class UserBase(BaseModel):
    email: EmailStr


class UserCreate(UserBase):
    password: str


class UserOut(UserBase):
    id: str
    is_admin: bool = False
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    user_id: Optional[str] = None


class RuleBase(BaseModel):
    name: str
    condition: str
    action: str  # 已通过 / 已拒绝 / 待核查


class RuleCreate(RuleBase):
    pass


class RuleOut(RuleBase):
    id: str
    user_id: str
    created_at: datetime

    class Config:
        from_attributes = True


class SystemRuleBase(BaseModel):
    name: str
    condition: str
    action: str
    is_active: bool = True


class SystemRuleCreate(SystemRuleBase):
    pass


class SystemRuleOut(SystemRuleBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# --- Copilot & Chat Schemas ---

class ChatHistoryOut(BaseModel):
    role: str
    content: str
    created_at: datetime

    class Config:
        from_attributes = True


class ChatSessionOut(BaseModel):
    id: str
    title: str
    updated_at: datetime

    class Config:
        from_attributes = True


class CopilotRequest(BaseModel):
    question: str
    session_id: str


class CopilotResponse(BaseModel):
    answer: str
    session_id: str


class ExpenseBase(BaseModel):
    invoice_number: Optional[str] = None
    amount: float
    date: str
    merchant: str
    category: str
    status: str
    is_confirmed: bool = False
    storage_status: str = "待处理"
    risk_reason: Optional[str] = None
    ai_comment: Optional[str] = None
    final_decision: Optional[str] = None
    confidence: Optional[float] = None
    decision_reason: Optional[str] = None
    updated_at: Optional[datetime] = None


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseOut(ExpenseBase):
    id: str
    user_id: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class PaginatedExpensesOut(BaseModel):
    items: List[ExpenseOut]
    total: int
    page: int
    size: int
    pages: int


class UploadResponse(BaseModel):
    id: str
    invoice_number: Optional[str] = None
    amount: float
    date: str
    merchant: str
    category: str
    status: str
    is_confirmed: bool = False
    storage_status: str = "待处理"
    risk_reason: Optional[str] = None
    ai_comment: Optional[str] = None
    message: str
