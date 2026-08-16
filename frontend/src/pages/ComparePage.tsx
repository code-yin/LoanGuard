import { Link } from 'react-router-dom';
import { useApp } from '../state/AppContext';
import type { CompareResult } from '../types';

function deltaTone(value: number, invert = false) {
  if (value === 0) return 'flat';
  const improved = invert ? value < 0 : value > 0;
  return improved ? 'up' : 'down';
}

function deltaLabel(value: number) {
  if (value === 0) return '持平';
  return `${value > 0 ? '+' : ''}${value}`;
}

function verdict(data: CompareResult) {
  const bits: string[] = [];
  if (data.score_delta > 0) bits.push(`完整性提升 ${data.score_delta} 分`);
  else if (data.score_delta < 0) bits.push(`完整性下降 ${Math.abs(data.score_delta)} 分`);
  if (data.missing_delta < 0) bits.push(`补齐 ${-data.missing_delta} 项`);
  else if (data.missing_delta > 0) bits.push(`缺件增加 ${data.missing_delta} 项`);
  if (data.high_risk_delta > 0) bits.push('高风险增加');
  else if (data.high_risk_delta < 0) bits.push('高风险下降');
  if (data.after.needs_human_review) bits.push('仍需人工复核');
  else if (data.before.needs_human_review) bits.push('已解除人工复核');
  return bits.join('，') || '两次预审结果基本一致';
}

function IdList({ ids }: { ids: string[] }) {
  if (!ids.length) return <span className="muted">无</span>;
  return (
    <span className="id-chips">
      {ids.map((id) => (
        <span className="id-chip" key={id}>
          {id}
        </span>
      ))}
    </span>
  );
}

export function ComparePage() {
  const { compare, history, report } = useApp();

  if (!compare && history.length < 2) {
    return (
      <div className="page">
        <header className="page-header">
          <h1>补件前后对比</h1>
          <p>补件后再预审一次，就能看到分数、缺件和高风险有没有变化。</p>
        </header>
        <div className="panel">
          <h2>还没有对比记录</h2>
          <p className="panel-intro">先做一次预审，补齐材料后再预审一次。</p>
          <Link className="btn btn-primary" to="/workspace">
            去预审
          </Link>
        </div>
      </div>
    );
  }

  const data = compare;

  return (
    <div className="page stack">
      <header className="page-header">
        <h1>补件前后对比</h1>
        <p>看最近两次预审差在哪。</p>
      </header>

      {data ? (
        <>
          <div className="panel">
            <div className="compare-versions">
              <span>预审 #{data.before.version}</span>
              <span className="compare-arrow">→</span>
              <span>预审 #{data.after.version}</span>
            </div>
            <p className="compare-verdict">{verdict(data)}</p>
            <div className="compare-metrics">
              <div className="compare-metric">
                <div className="label">完整性</div>
                <div className="nums">
                  {data.before.completeness_score}
                  <span>→</span>
                  {data.after.completeness_score}
                </div>
                <div className={`delta ${deltaTone(data.score_delta)}`}>{deltaLabel(data.score_delta)}</div>
              </div>
              <div className="compare-metric">
                <div className="label">缺件</div>
                <div className="nums">
                  {data.before.missing_count}
                  <span>→</span>
                  {data.after.missing_count}
                </div>
                <div className={`delta ${deltaTone(data.missing_delta, true)}`}>
                  {deltaLabel(data.missing_delta)}
                </div>
              </div>
              <div className={`compare-metric ${data.after.high_risk_count > 0 ? 'alert' : ''}`}>
                <div className="label">高风险</div>
                <div className="nums">
                  {data.before.high_risk_count}
                  <span>→</span>
                  {data.after.high_risk_count}
                </div>
                <div className={`delta ${deltaTone(data.high_risk_delta, true)}`}>
                  {deltaLabel(data.high_risk_delta)}
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <h2>对照明细</h2>
            <div className="compare-board">
              <div className="compare-board-row head">
                <span />
                <span>补件前</span>
                <span>补件后</span>
              </div>
              <div className="compare-board-row">
                <span>缺件</span>
                <IdList ids={data.before.missing_ids} />
                <IdList ids={data.after.missing_ids} />
              </div>
              <div className="compare-board-row">
                <span>高风险</span>
                <IdList ids={data.before.high_risk_ids} />
                <IdList ids={data.after.high_risk_ids} />
              </div>
              <div className="compare-board-row">
                <span>复核</span>
                <span className={data.before.needs_human_review ? 'risk-text' : ''}>
                  {data.before.needs_human_review ? '需要' : '不需要'}
                </span>
                <span className={data.after.needs_human_review ? 'risk-text' : ''}>
                  {data.after.needs_human_review ? '需要' : '不需要'}
                </span>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="panel">
          <p className="muted">暂无对比结果。</p>
        </div>
      )}

      <div className="panel">
        <h2>历史版本</h2>
        <div className="compare-history">
          {history.map((h) => {
            const high = h.risks.filter((r) => r.level === '高').length;
            const current = report?.version === h.version;
            return (
              <div className={`compare-history-item ${current ? 'current' : ''}`} key={`${h.version}-${h.case_id}`}>
                <span className="ver">v{h.version}</span>
                <div>
                  <strong>得分 {h.completeness_score}</strong>
                  <p>
                    缺件 {h.missing_items.length}
                    {high > 0 ? ` · 高风险 ${high}` : ''}
                    {h.needs_human_review ? ' · 需复核' : ''}
                  </p>
                </div>
                {current && <span className="badge badge-ok">当前</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
