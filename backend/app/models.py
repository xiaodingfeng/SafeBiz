import uuid
from datetime import datetime
from sqlalchemy import Column, String, Float, Date, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.now)

    expenses = relationship("Expense", back_populates="owner")
    rules = relationship("Rule", back_populates="owner")
    sessions = relationship("ChatSession", back_populates="owner", order_by="ChatSession.updated_at.desc()")


class Rule(Base):
    __tablename__ = "rules"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    name = Column(String, nullable=False)
    condition = Column(String, nullable=False)  # e.g., "amount > 1000"
    action = Column(String, nullable=False)     # 已通过 / 已拒绝 / 待核查
    created_at = Column(DateTime, default=datetime.now)

    owner = relationship("User", back_populates="rules")


class SystemRule(Base):
    """全局预制规则，由管理员控制"""
    __tablename__ = "system_rules"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    condition = Column(String, nullable=False)
    action = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.now)


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    invoice_number = Column(String, nullable=True) # 发票号码
    amount = Column(Float, nullable=False)
    date = Column(String, nullable=False)
    merchant = Column(String, nullable=False)
    category = Column(String, nullable=False)
    status = Column(String, nullable=False, default="待处理")  # 已通过 / 已拒绝 / 待核查
    is_confirmed = Column(Boolean, default=False) # 用户点击确认入库后才标记为 True
    storage_status = Column(String, nullable=False, default="待处理") # 待处理 / 已入库 / 已拒绝
    risk_reason = Column(String, nullable=True)
    ai_comment = Column(Text, nullable=True)
    
    # --- AI Agent Auto-Decision Fields ---
    final_decision = Column(String, nullable=True) # 自动通过 / 自动拒绝 / 需人工审核
    confidence = Column(Float, nullable=True)
    decision_reason = Column(Text, nullable=True)
    
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)

    owner = relationship("User", back_populates="expenses")


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False, default="新会话")
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)

    owner = relationship("User", back_populates="sessions")
    messages = relationship("ChatHistory", back_populates="session", order_by="ChatHistory.created_at.asc()", cascade="all, delete-orphan")


class ChatHistory(Base):
    __tablename__ = "chat_history"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("chat_sessions.id"), nullable=False)
    role = Column(String, nullable=False) # user / ai / error
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.now)

    session = relationship("ChatSession", back_populates="messages")
