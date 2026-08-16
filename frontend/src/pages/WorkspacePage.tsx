import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state/AppContext';
import type { SampleCaseInfo, UploadedFile } from '../types';

const FLOW_STEPS = ['确认产品', '上传材料', 'Agent 执行', '查看报告', '补件复检'];

export function WorkspacePage() {
  const app = useApp();
  const [samples, setSamples] = useState<SampleCaseInfo[]>([]);

  useEffect(() => {
    api.samples().then(setSamples).catch((e) => app.setError(String(e.message || e)));
  }, []);

  const foundCount = useMemo(
    () => app.report?.checklist.filter((c) => c.found).length ?? 0,
    [app.report],
  );

  async function loadSample(id: string) {
    try {
      app.setLoading(true);
      app.setError(null);
      const detail = await api.sample(id);
      app.setFiles(detail.files, detail.id, detail.product_name);
      app.setStepIndex(1);
    } catch (e) {
      app.setError(e instanceof Error ? e.message : String(e));
    } finally {
      app.setLoading(false);
    }
  }

  async function onUpload(fileList: FileList | null, append = false) {
    if (!fileList?.length) return;
    const binaries: File[] = [];
    const texts: UploadedFile[] = [];
    for (const file of Array.from(fileList)) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf' || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
        binaries.push(file);
      } else {
        texts.push({ filename: file.name, content: await file.text() });
      }
    }
    try {
      app.setLoading(true);
      let notes: string[] = [];
      let incoming = [...texts];
      if (binaries.length) {
        const parsed = await api.parseFiles(binaries);
        incoming = [...incoming, ...parsed.files];
        notes = parsed.notes;
      }
      const merged = append
        ? [...app.files.filter((old) => !incoming.some((n) => n.filename === old.filename)), ...incoming]
        : incoming;
      app.setFiles(
        merged,
        app.caseId || `upload-${Date.now()}`,
        append ? `${app.caseLabel || '本地上传'} · 已补件` : '本地上传',
      );
      if (notes.length) app.setError(notes.join('；'));
    } catch (e) {
      app.setError(e instanceof Error ? e.message : String(e));
    } finally {
      app.setLoading(false);
    }
  }

  function scrollToId(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function runPrecheck(asRecheck = false) {
    if (!app.files.length) {
      app.setError('请先加载演示样例或上传材料');
      return;
    }
    try {
      app.setLoading(true);
      app.setError(null);
      app.setStepIndex(2);
      const previous = asRecheck || app.report ? app.report : null;
      const resp = await api.precheck(app.files, app.caseId || undefined, previous);
      app.applyResult(resp.report, resp.compare);
    } catch (e) {
      app.setError(e instanceof Error ? e.message : String(e));
      app.setStepIndex(1);
    } finally {
      app.setLoading(false);
    }
  }

  async function exportMarkdown() {
    if (!app.report) return;
    const { markdown } = await api.reportMarkdown({ report: app.report, compare: app.compare });
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LoanGuard-report-v${app.report.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>预审工作台</h1>
        <p>上传材料后，系统会按步骤走完检查、报告与补件复检。</p>
      </header>
      <div className="layout-grid">
        <aside className="panel sidebar">
          <h2>产品与样例</h2>
          <p className="panel-intro">
            {app.caseId || app.files.length > 0
              ? `当前产品：${app.caseLabel || '本地上传'}`
              : '待上传资料'}
          </p>
          {samples.map((s) => (
            <div
              key={s.id}
              className={`sample-card ${app.caseId === s.id ? 'active' : ''}`}
              onClick={() => loadSample(s.id)}
            >
              <strong>{s.name}</strong>
              <p className="sample-product">{s.product_name}</p>
              <p>{s.description}</p>
              <p className="file-count">{s.file_count} 个文件</p>
            </div>
          ))}
          <button className="btn btn-ghost" style={{ width: '100%', marginTop: '0.4rem' }} onClick={app.clearAll}>
            清空工作区
          </button>
        </aside>

        <section className="stack">
          <div className="panel">
            <div className="steps">
              {FLOW_STEPS.map((label, idx) => (
                <div
                  key={label}
                  className={`step ${app.stepIndex === idx ? 'active' : ''} ${app.stepIndex > idx ? 'done' : ''}`}
                >
                  <span className="step-num">0{idx + 1}</span>
                  <span className="step-label">{label}</span>
                </div>
              ))}
            </div>

            <div className="dropzone" id="upload-zone">
              <p className="dropzone-title">上传申请材料</p>
              <p className="muted" style={{ margin: '0 0 0.9rem' }}>
                支持 txt / md；PDF 走后端文字层解析。图片暂不 OCR，会记入异常。
              </p>
              <label className="btn btn-ghost btn-block file-btn">
                选择本地文件
                <input
                  type="file"
                  multiple
                  accept=".txt,.md,.pdf,text/plain"
                  onChange={(e) => onUpload(e.target.files)}
                />
              </label>
              {app.files.length > 0 && (
                <div className="file-list">
                  {app.files.map((f) => (
                    <span className="chip" key={f.filename}>
                      {f.filename}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="cta-row">
              <button className="btn btn-primary" disabled={app.loading || !app.files.length} onClick={() => runPrecheck(false)}>
                {app.loading ? '预审执行中…' : '开始预审'}
              </button>
              <button
                className="btn btn-dark"
                disabled={app.loading || !app.files.length || !app.report}
                onClick={() => runPrecheck(true)}
              >
                补件后复检
              </button>
              <button className="btn btn-ghost" disabled={!app.report} onClick={exportMarkdown}>
                导出报告 Markdown
              </button>
            </div>

            {app.caseLabel && (
              <p className="muted" style={{ marginBottom: 0 }}>
                当前案例：{app.caseLabel}
              </p>
            )}
            {app.error && <div className="error-banner">{app.error}</div>}
          </div>

          {app.loading && (
            <div className="panel">
              <h3>Agent 正在执行</h3>
              <div className="agent-steps">
                {['正在解析材料文本…', '识别材料类型…', '对照必备清单…', '执行风险规则…', '生成解释与补件建议…'].map(
                  (t, i) => (
                    <div className="agent-step" key={t}>
                      <div className={`dot ${i < 3 ? 'done' : 'running'}`} />
                      <div>{t}</div>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          {app.report && (
            <>
              <div className="panel">
                <div className="section-title">
                  <h2>预审报告 v{app.report.version}</h2>
                  <span className={`badge ${app.report.needs_human_review ? 'badge-danger' : 'badge-ok'}`}>
                    {app.report.needs_human_review ? '需人工复核' : '未见强制复核项'}
                  </span>
                </div>
                <p className="model-line">
                  {app.report.model_info?.enabled
                    ? `模型已用于解释润色：${app.report.model_info.model}。${app.report.model_info.not_used_for}`
                    : '未调用在线模型。缺件、风险、得分由规则引擎判定。'}
                </p>
                <div className="score-row">
                  <div className="score-card">
                    <div className="score-label">完整性得分</div>
                    <div className="num">{app.report.completeness_score}</div>
                    <div className="score-unit">满分 100 · 非授信评分</div>
                  </div>
                  <div>
                    <h3>Agent 步骤</h3>
                    <div className="agent-steps">
                      {app.report.agent_steps.map((s) => (
                        <div className={`agent-step ${s.status}`} key={s.id}>
                          <div className={`dot ${s.status}`} />
                          <div>
                            <strong>
                              {s.title}
                              {s.tool_name ? <span className="tool-tag">{s.tool_name}</span> : null}
                              {s.status === 'error' && <span className="badge badge-danger">风险</span>}
                              {s.status === 'warn' && <span className="badge badge-warn">注意</span>}
                            </strong>
                            <div className="muted">{s.detail}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {(app.report.tool_calls?.length ?? 0) > 0 && (
                <div className="panel" id="tool-panel">
                  <h2>工具调用记录</h2>
                  <p className="panel-intro">编排层按顺序调用工具。规则结论不由模型改写。</p>
                  <div className="tool-list">
                    {app.report.tool_calls!.map((call, idx) => (
                      <div className={`tool-item ${call.status}`} key={`${call.name}-${idx}`}>
                        <div className="tool-head">
                          <strong>
                            {idx + 1}. {call.title}
                          </strong>
                          <span className={`badge ${call.status === 'ok' ? 'badge-ok' : call.status === 'error' ? 'badge-danger' : 'badge-warn'}`}>
                            {call.name} · {call.elapsed_ms}ms
                          </span>
                        </div>
                        <p className="muted">入参：{call.input_summary}</p>
                        <p>出参：{call.output_summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(app.report.exceptions?.length ?? 0) > 0 && (
                <div className="panel">
                  <h2>异常与降级</h2>
                  <ul className="exception-list">
                    {app.report.exceptions!.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="report-grid">
              <div className="panel">
                <div className="section-title">
                  <h2>材料清单进度</h2>
                  <span className="progress-caption">{foundCount}/7</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(foundCount / 7) * 100}%` }} />
                </div>
                <div className="checklist">
                  {app.report.checklist.map((item) => (
                    <div key={item.material_id} className={`check-item ${item.found ? 'found' : 'missing'}`}>
                      <div className={`mark ${item.found ? 'ok' : 'no'}`}>{item.found ? '✓' : ''}</div>
                      <div>
                        <strong>
                          {item.material_id} {item.name}
                        </strong>
                        <div className="muted">{item.note}</div>
                      </div>
                      {!item.found && <span className="badge badge-danger">去补件</span>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel">
                <h2>经营信息摘要</h2>
                <p className="panel-intro">基于已上传材料自动整理，未验证真实性，不构成信用评价。</p>
                <div className="kv-grid">
                  {[
                    ['企业名称', app.report.profile.company_name],
                    ['法人', app.report.profile.legal_person],
                    ['成立日期', app.report.profile.founded_date],
                    ['行业', app.report.profile.industry],
                    ['经营范围', app.report.profile.business_scope],
                    ['经营场所', app.report.profile.venue],
                    ['流水区间', app.report.profile.cashflow_range],
                    ['流水规模', app.report.profile.cashflow_scale],
                    ['申请用途', app.report.profile.purpose],
                    ['意向金额', app.report.profile.intended_amount],
                    ['材料完整度', app.report.profile.material_completeness],
                  ].map(([k, v]) => (
                    <div className="kv" key={k}>
                      <label>{k}</label>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
              </div>
              </div>

              <div className="panel" id="missing-panel">
                <h2>缺失项</h2>
                {app.report.missing_items.length === 0 ? (
                  <p className="muted">未发现必备材料缺失。</p>
                ) : (
            <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>材料ID</th>
                        <th>名称</th>
                        <th>为什么需要</th>
                        <th>如何补齐</th>
                      </tr>
                    </thead>
                    <tbody>
                      {app.report.missing_items.map((m) => (
                        <tr key={m.material_id}>
                          <td data-label="材料ID">{m.material_id}</td>
                          <td data-label="名称">{m.name}</td>
                          <td data-label="为什么需要">{m.reason}</td>
                          <td data-label="如何补齐">{m.how_to_fix}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
            </div>
                )}
              </div>

              <div className="panel" id="risk-panel">
                <h2>风险点</h2>
                {app.report.risks.length === 0 ? (
                  <p className="muted">未触发风险规则。</p>
                ) : (
              <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>等级</th>
                        <th>规则ID</th>
                        <th>问题</th>
                        <th>证据</th>
                        <th>建议</th>
                      </tr>
                    </thead>
                    <tbody>
                      {app.report.risks.map((r) => (
                        <tr key={`${r.rule_id}-${r.name}`}>
                          <td data-label="等级">
                            <span className={`badge ${r.level === '高' ? 'badge-danger' : 'badge-warn'}`}>
                              {r.level}
                            </span>
                          </td>
                          <td data-label="规则ID">{r.rule_id}</td>
                          <td data-label="问题">{r.description}</td>
                          <td data-label="证据">{r.evidence}</td>
                          <td data-label="建议">{r.suggestion}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
              </div>
                )}
              </div>

              {app.report.high_risk_explains.length > 0 && (
                <div className="panel">
                  <h2>高风险解释模式</h2>
                  <div className="stack">
                    {app.report.high_risk_explains.map((e) => (
                      <div key={e.rule_id} className="kv" style={{ padding: '1rem' }}>
                        <label>{e.triggered_rule}</label>
                        <p>
                          <strong>风险是什么：</strong>
                          {e.what}
                        </p>
                        <p>
                          <strong>申请人建议：</strong>
                          {e.applicant_action}
                        </p>
                        <p>
                          <strong>客户经理核实：</strong>
                          {e.officer_action}
                        </p>
                        <p className="muted">{e.boundary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="panel">
                <h2>下一步动作</h2>
                <p className="panel-intro">按当前预审结果，直接做对应操作。</p>
                <div className="next-actions">
                  {app.report.missing_items.length > 0 && (
                    <div className="next-action">
                      <p>按补件清单上传缺失的 {app.report.missing_items.length} 项材料后再次预审</p>
                      <div className="cta-row">
                        <label className="btn btn-primary file-btn">
                          上传缺失材料
                          <input
                            type="file"
                            multiple
                            accept=".txt,.md,.pdf,text/plain"
                            onChange={(e) => {
                              onUpload(e.target.files, true);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <button
                          className="btn btn-dark"
                          disabled={app.loading || !app.files.length}
                          onClick={() => runPrecheck(true)}
                        >
                          {app.loading ? '复检执行中…' : '补件后复检'}
                        </button>
                        <button className="btn btn-ghost" type="button" onClick={() => scrollToId('missing-panel')}>
                          查看缺件清单
                        </button>
                      </div>
                    </div>
                  )}

                  {app.report.risks.some((r) => r.level === '高') && (
                    <div className="next-action">
                      <p>针对高风险提示准备说明材料，并提交人工复核</p>
                      <div className="cta-row">
                        <button className="btn btn-ghost" type="button" onClick={() => scrollToId('risk-panel')}>
                          查看风险说明
                        </button>
                        <Link className="btn btn-ghost" to="/rules">
                          查询规则依据
                        </Link>
                      </div>
                    </div>
                  )}

                  <div className="next-action">
                    <p>
                      {app.report.missing_items.length === 0 && !app.report.risks.some((r) => r.level === '高')
                        ? '材料预审未见明显缺件与高风险，可进入人工初审流程（非审批通过）'
                        : '将本报告与原始材料一并交给银行/助贷初审助理核实'}
                    </p>
                    <div className="cta-row">
                      <button className="btn btn-ghost" type="button" disabled={!app.report} onClick={exportMarkdown}>
                        导出报告
                      </button>
                      {app.compare && (
                        <Link className="btn btn-ghost" to="/compare">
                          查看补件对比
                        </Link>
                      )}
                      <Link className="btn btn-ghost" to="/about">
                        合规说明
                      </Link>
                    </div>
                  </div>
                </div>
                <div className="disclaimer">{app.report.disclaimer}</div>
                {(app.report.knowledge_hits?.length ?? 0) > 0 && (
                  <div className="cite-box">
                    <strong>说明书依据</strong>
                    {app.report.knowledge_hits!.map((hit) => (
                      <p key={hit.section}>
                        § {hit.section}：{hit.snippet}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
