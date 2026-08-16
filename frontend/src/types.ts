export type RiskLevel = '高' | '中' | '低';

export interface UploadedFile {
  filename: string;
  content: string;
}

export interface AgentStep {
  id: string;
  title: string;
  status: 'pending' | 'running' | 'done' | 'error' | 'warn';
  detail: string;
  tool_name?: string;
}

export interface ToolCallRecord {
  name: string;
  title: string;
  input_summary: string;
  output_summary: string;
  status: 'ok' | 'warn' | 'error';
  elapsed_ms: number;
}

export interface KnowledgeHit {
  section: string;
  snippet: string;
  score: number;
}

export interface ModelInfo {
  enabled: boolean;
  provider: string;
  model: string;
  used_for: string;
  not_used_for: string;
}

export interface MissingItem {
  material_id: string;
  name: string;
  reason: string;
  how_to_fix: string;
}

export interface RiskItem {
  rule_id: string;
  name: string;
  level: RiskLevel;
  description: string;
  evidence: string;
  suggestion: string;
}

export interface ProfileCard {
  company_name: string;
  legal_person: string;
  founded_date: string;
  business_scope: string;
  industry: string;
  venue: string;
  cashflow_range: string;
  cashflow_scale: string;
  purpose: string;
  intended_amount: string;
  material_completeness: string;
  disclaimer: string;
}

export interface HighRiskExplain {
  rule_id: string;
  what: string;
  triggered_rule: string;
  applicant_action: string;
  officer_action: string;
  boundary: string;
}

export interface ChecklistItem {
  material_id: string;
  name: string;
  found: boolean;
  note: string;
}

export interface PrecheckReport {
  case_id: string;
  product_name: string;
  completeness_score: number;
  found_materials: string[];
  checklist: ChecklistItem[];
  missing_items: MissingItem[];
  risks: RiskItem[];
  profile: ProfileCard;
  needs_human_review: boolean;
  review_suggestions: string[];
  next_actions: string[];
  agent_steps: AgentStep[];
  tool_calls?: ToolCallRecord[];
  knowledge_hits?: KnowledgeHit[];
  exceptions?: string[];
  model_info?: ModelInfo;
  high_risk_explains: HighRiskExplain[];
  disclaimer: string;
  version: number;
  raw_text_preview: string;
}

export interface CompareSnapshot {
  version: number;
  completeness_score: number;
  missing_count: number;
  high_risk_count: number;
  needs_human_review: boolean;
  missing_ids: string[];
  high_risk_ids: string[];
}

export interface CompareResult {
  before: CompareSnapshot;
  after: CompareSnapshot;
  score_delta: number;
  missing_delta: number;
  high_risk_delta: number;
  summary: string;
}

export interface PrecheckResponse {
  report: PrecheckReport;
  compare: CompareResult | null;
}

export interface SampleCaseInfo {
  id: string;
  name: string;
  product_name: string;
  description: string;
  file_count: number;
  expected: Record<string, unknown>;
}

export interface SampleCaseDetail {
  id: string;
  name: string;
  product_name: string;
  description: string;
  files: UploadedFile[];
  expected: Record<string, unknown>;
}

export interface MaterialMeta {
  id: string;
  name: string;
  requirement: string;
  how_to_fix: string;
}

export interface ProductInfo {
  id: string;
  name: string;
  version: string;
  materials: MaterialMeta[];
  rule_doc: string;
}

export interface QAResponse {
  answer: string;
  citations: string[];
  snippets?: KnowledgeHit[];
  tool_calls?: ToolCallRecord[];
  model_info?: ModelInfo;
  covered: boolean;
  disclaimer: string;
}

export interface ToolSpec {
  name: string;
  title: string;
  description: string;
  input_schema: string;
  output_schema: string;
}

export interface LegalDoc {
  id: string;
  title: string;
  markdown: string;
}

export interface ParsedUpload {
  files: UploadedFile[];
  notes: string[];
}
