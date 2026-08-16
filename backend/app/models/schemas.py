from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


RiskLevel = Literal["高", "中", "低"]


class MaterialMeta(BaseModel):
    id: str
    name: str
    requirement: str
    how_to_fix: str


class UploadedFile(BaseModel):
    filename: str
    content: str


class AgentStep(BaseModel):
    id: str
    title: str
    status: Literal["pending", "running", "done", "error", "warn"] = "pending"
    detail: str = ""
    tool_name: str = ""


class ToolCallRecord(BaseModel):
    name: str
    title: str
    input_summary: str
    output_summary: str
    status: Literal["ok", "warn", "error"] = "ok"
    elapsed_ms: int = 0


class KnowledgeHit(BaseModel):
    section: str
    snippet: str
    score: float = 0


class ModelInfo(BaseModel):
    enabled: bool = False
    provider: str = "none"
    model: str = ""
    used_for: str = "未调用在线模型。缺件与风险由规则引擎判定。"
    not_used_for: str = "材料是否缺失、风险是否触发、完整性得分、是否需人工复核"


class MissingItem(BaseModel):
    material_id: str
    name: str
    reason: str
    how_to_fix: str


class RiskItem(BaseModel):
    rule_id: str
    name: str
    level: RiskLevel
    description: str
    evidence: str
    suggestion: str


class ProfileCard(BaseModel):
    company_name: str = "未提供"
    legal_person: str = "未提供"
    founded_date: str = "未提供"
    business_scope: str = "未提供"
    industry: str = "未提供"
    venue: str = "未提供"
    cashflow_range: str = "未提供"
    cashflow_scale: str = "未提供"
    purpose: str = "未提供"
    intended_amount: str = "未提供"
    material_completeness: str = "未提供"
    disclaimer: str = "经营信息摘要（基于已上传材料自动整理，未验证真实性，不构成信用评价）"


class HighRiskExplain(BaseModel):
    rule_id: str
    what: str
    triggered_rule: str
    applicant_action: str
    officer_action: str
    boundary: str = "本解释仅用于预审辅助，不构成拒贷或授信决定。"


class ChecklistItem(BaseModel):
    material_id: str
    name: str
    found: bool
    note: str = ""


class PrecheckReport(BaseModel):
    case_id: str
    product_name: str = "小微企业经营贷（模拟）V1"
    completeness_score: int
    found_materials: list[str]
    checklist: list[ChecklistItem]
    missing_items: list[MissingItem]
    risks: list[RiskItem]
    profile: ProfileCard
    needs_human_review: bool
    review_suggestions: list[str] = Field(default_factory=list)
    next_actions: list[str] = Field(default_factory=list)
    agent_steps: list[AgentStep] = Field(default_factory=list)
    tool_calls: list[ToolCallRecord] = Field(default_factory=list)
    knowledge_hits: list[KnowledgeHit] = Field(default_factory=list)
    exceptions: list[str] = Field(default_factory=list)
    model_info: ModelInfo = Field(default_factory=ModelInfo)
    high_risk_explains: list[HighRiskExplain] = Field(default_factory=list)
    disclaimer: str
    version: int = 1
    raw_text_preview: str = ""


class CompareSnapshot(BaseModel):
    version: int
    completeness_score: int
    missing_count: int
    high_risk_count: int
    needs_human_review: bool
    missing_ids: list[str]
    high_risk_ids: list[str]


class CompareResult(BaseModel):
    before: CompareSnapshot
    after: CompareSnapshot
    score_delta: int
    missing_delta: int
    high_risk_delta: int
    summary: str


class PrecheckRequest(BaseModel):
    files: list[UploadedFile] = Field(default_factory=list)
    case_id: str | None = None
    previous_report: PrecheckReport | None = None


class PrecheckResponse(BaseModel):
    report: PrecheckReport
    compare: CompareResult | None = None


class QARequest(BaseModel):
    question: str


class QAResponse(BaseModel):
    answer: str
    citations: list[str] = Field(default_factory=list)
    snippets: list[KnowledgeHit] = Field(default_factory=list)
    tool_calls: list[ToolCallRecord] = Field(default_factory=list)
    model_info: ModelInfo = Field(default_factory=ModelInfo)
    covered: bool = True
    disclaimer: str = "回答依据来自模拟产品说明书。若规则未覆盖，请人工确认。本问答不构成法律或信贷审批意见。"


class ToolSpec(BaseModel):
    name: str
    title: str
    description: str
    input_schema: str
    output_schema: str


class LegalDoc(BaseModel):
    id: str
    title: str
    markdown: str


class SampleCaseInfo(BaseModel):
    id: str
    name: str
    product_name: str
    description: str
    file_count: int
    expected: dict[str, Any] = Field(default_factory=dict)


class SampleCaseDetail(BaseModel):
    id: str
    name: str
    product_name: str
    description: str
    files: list[UploadedFile]
    expected: dict[str, Any] = Field(default_factory=dict)


class ProductInfo(BaseModel):
    id: str
    name: str
    version: str
    materials: list[MaterialMeta]
    rule_doc: str


class ParsedUpload(BaseModel):
    files: list[UploadedFile]
    notes: list[str] = Field(default_factory=list)
