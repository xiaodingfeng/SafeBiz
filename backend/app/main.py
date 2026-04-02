from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.database import engine, Base
from app.routes.expenses import router as expenses_router
from app.routes.users import router as users_router
from app.routes.rules import router as rules_router
from app.routes.copilot import router as copilot_router
from app.routes.admin import router as admin_router

# --- Automatic Schema Sync ---
def sync_db():
    # 💥 重置数据库以适配新的 ChatSession 结构
    # Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    print("Database tables recreated successfully with ChatSession support.")

sync_db()

app = FastAPI(
    title="SafeBiz API",
    description="AI-powered expense reimbursement risk control system",
    version="1.0.0",
)

# CORS — allow frontend dev server and production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users_router)
app.include_router(rules_router)
app.include_router(copilot_router)
app.include_router(admin_router)
app.include_router(expenses_router)


@app.on_event("startup")
async def promote_admin():
    """Admin assignment (Auto-promote first user)"""
    from app.models import User
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        # Check if users exist and promote the first one
        first_user = db.query(User).order_by(User.created_at).first()
        if first_user and not first_user.is_admin:
            print(f"Assigning admin role to: {first_user.email}")
            first_user.is_admin = True
            db.commit()
    except Exception as e:
        print(f"Admin auto-promotion failed: {e}")
    finally:
        db.close()


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "SafeBiz API"}
