from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers.api import router

settings = get_settings()

app = FastAPI(
    title="LoanGuard API",
    description="信贷材料预审 Agent —— 材料完整性检查与风险提示（不构成授信审批）",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.get("/")
def root():
    return {
        "name": "LoanGuard",
        "message": "信贷材料预审 Agent API",
        "docs": "/docs",
        "boundary": "仅材料预审辅助，不替代持牌机构授信决策",
    }
