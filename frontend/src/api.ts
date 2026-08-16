import type {
  LegalDoc,
  ParsedUpload,
  PrecheckReport,
  PrecheckResponse,
  ProductInfo,
  QAResponse,
  SampleCaseDetail,
  SampleCaseInfo,
  ToolSpec,
  UploadedFile,
} from './types';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>('/health'),
  product: () => request<ProductInfo>('/product'),
  samples: () => request<SampleCaseInfo[]>('/samples'),
  sample: (id: string) => request<SampleCaseDetail>(`/samples/${id}`),
  precheck: (files: UploadedFile[], caseId?: string, previous?: PrecheckReport | null) =>
    request<PrecheckResponse>('/precheck', {
      method: 'POST',
      body: JSON.stringify({
        files,
        case_id: caseId,
        previous_report: previous || null,
      }),
    }),
  qa: (question: string) =>
    request<QAResponse>('/qa', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  reportMarkdown: (payload: PrecheckResponse) =>
    request<{ markdown: string }>('/report/markdown', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  tools: () => request<ToolSpec[]>('/agent/tools'),
  legal: (id: 'privacy' | 'terms') => request<LegalDoc>(`/legal/${id}`),
  parseFiles: async (files: File[]): Promise<ParsedUpload> => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    const res = await fetch(`${API_BASE}/files/parse`, { method: 'POST', body: form });
    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        detail = body.detail || JSON.stringify(body);
      } catch {
        /* ignore */
      }
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    return res.json() as Promise<ParsedUpload>;
  },
};
