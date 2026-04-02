import httpx
import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime

from app.database import get_db
from app.models import Expense, User, ChatSession, ChatHistory
from app.schemas import CopilotRequest, CopilotResponse, ChatSessionOut, ChatHistoryOut
from app.auth import get_current_user
from app.ai import SILICONFLOW_API_KEY, SILICONFLOW_API_URL, SILICONFLOW_MODEL

router = APIRouter(prefix="/api/copilot", tags=["copilot"])
logger = logging.getLogger(__name__)

COPILOT_SYSTEM_PROMPT = (
    "You are a professional financial risk analyst for SafeBiz. "
    "Analyze the provided expense data and conversation history to answer user's question. "
    "Focus on patterns, anomalies, and risks. "
    "Provide a structured response in Markdown format. "
    "Keep your answer concise (under 300 words)."
)

# --- Session Management ---

@router.get("/sessions", response_model=List[ChatSessionOut])
def list_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取用户的会话列表"""
    return db.query(ChatSession).filter(ChatSession.user_id == current_user.id).order_by(ChatSession.updated_at.desc()).all()


@router.post("/sessions", response_model=ChatSessionOut)
def create_session(
    title: str = "新会话",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """创建一个新会话"""
    new_session = ChatSession(id=str(uuid.uuid4()), user_id=current_user.id, title=title)
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return new_session


@router.get("/history/{session_id}", response_model=List[ChatHistoryOut])
def get_chat_history(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """返回特定会话的历史记录"""
    session = db.query(ChatSession).filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")
    return session.messages


@router.delete("/sessions/{session_id}")
def delete_session(
    session_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """删除会话"""
    session = db.query(ChatSession).filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id).first()
    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")
    db.delete(session)
    db.commit()
    return {"message": "会话已删除"}


# --- AI Chat with Context ---

@router.post("/", response_model=CopilotResponse)
async def ask_copilot(
    req: CopilotRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    AI Copilot: 支持上下文（最近20条记录）的多会话分析。
    """
    # 1. 验证会话
    session = db.query(ChatSession).filter(ChatSession.id == req.session_id, ChatSession.user_id == current_user.id).first()
    if not session:
        # 如果没有 session_id，自动创建一个（兜底逻辑）
        session = ChatSession(id=str(uuid.uuid4()), user_id=current_user.id, title=req.question[:20])
        db.add(session)
        db.commit()
        db.refresh(session)

    # 2. 保存用户消息
    user_chat = ChatHistory(
        id=str(uuid.uuid4()),
        session_id=session.id,
        role="user",
        content=req.question,
        created_at=datetime.now()
    )
    db.add(user_chat)
    
    # 更新会话标题（如果是第一条消息）
    if len(session.messages) <= 1:
        session.title = req.question[:30]
    
    session.updated_at = datetime.now()
    db.commit()

    # 3. 获取上下文 (最近 20 条消息)
    history_messages = db.query(ChatHistory).filter(ChatHistory.session_id == session.id).order_by(ChatHistory.created_at.desc()).limit(20).all()
    # 倒序排列回正序
    history_messages.reverse()
    
    formatted_history = []
    for m in history_messages:
        role = "assistant" if m.role == "ai" else "user"
        formatted_history.append({"role": role, "content": m.content})

    # 4. 汇总报销数据 (作为辅助上下文)
    total_count = db.query(func.count(Expense.id)).filter(Expense.user_id == current_user.id).scalar() or 0
    total_sum   = db.query(func.sum(Expense.amount)).filter(Expense.user_id == current_user.id).scalar() or 0
    
    summary_context = f"--- 用户财务概况 ---\n总笔数: {total_count}, 总额: ¥{float(total_sum or 0):.2f}\n"
    
    # 5. 调用 AI
    try:
        # 构造最终消息列表
        messages = [{"role": "system", "content": COPILOT_SYSTEM_PROMPT + "\n" + summary_context}]
        messages.extend(formatted_history)

        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                SILICONFLOW_API_URL,
                headers={
                    "Authorization": f"Bearer {SILICONFLOW_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": SILICONFLOW_MODEL,
                    "max_tokens": 1000,
                    "temperature": 0.7,
                    "messages": messages,
                },
            )
            response.raise_for_status()
            data = response.json()
            answer = data["choices"][0]["message"]["content"].strip()
            
            # 保存 AI 回复
            ai_chat = ChatHistory(
                id=str(uuid.uuid4()),
                session_id=session.id,
                role="ai",
                content=answer,
                created_at=datetime.now()
            )
            db.add(ai_chat)
            db.commit()
            
            return {"answer": answer, "session_id": session.id}

    except Exception as exc:
        logger.error("[Copilot] Error: %s", exc)
        err_msg = "AI 服务暂时不可用，请稍后再试。"
        # 保存错误消息
        error_chat = ChatHistory(
            id=str(uuid.uuid4()),
            session_id=session.id,
            role="error",
            content=err_msg,
            created_at=datetime.now()
        )
        db.add(error_chat)
        db.commit()
        return {"answer": err_msg, "session_id": session.id}
