import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import type { ProductInfo } from '../types';

interface ChatItem {
  role: 'user' | 'bot';
  text: string;
  citations?: string[];
  snippets?: { section: string; snippet: string }[];
  tools?: string;
  model?: string;
}

const SUGGESTIONS = [
  '流水需要最近几个月的？',
  '执照过期还能预审吗？',
  '法人和流水户名不一致怎么办？',
  '系统会批准贷款吗？',
];

export function RulesPage() {
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [question, setQuestion] = useState('');
  const [showDoc, setShowDoc] = useState(false);
  const [log, setLog] = useState<ChatItem[]>([
    {
      role: 'bot',
      text: '可以问这份产品的材料要求，比如流水要几个月、执照过没过期。规则里没有的，会提示你找人确认。',
    },
  ]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.product().then(setProduct).catch(() => undefined);
  }, []);

  async function ask(q: string) {
    const text = q.trim();
    if (!text) return;
    setLog((prev) => [...prev, { role: 'user', text }]);
    setQuestion('');
    setLoading(true);
    try {
      const resp = await api.qa(text);
      setLog((prev) => [
        ...prev,
        {
          role: 'bot',
          text: `${resp.answer}\n\n${resp.disclaimer}`,
          citations: resp.citations,
          snippets: resp.snippets,
          tools: (resp.tool_calls || []).map((c) => `${c.name} → ${c.output_summary}`).join('\n'),
          model: resp.model_info?.used_for,
        },
      ]);
    } catch (e) {
      setLog((prev) => [
        ...prev,
        { role: 'bot', text: e instanceof Error ? e.message : String(e) },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>规则问答</h1>
      </header>
      <div className="layout-grid">
        <aside className="panel">
          <h2>必备材料</h2>
          <p className="panel-intro">这份产品需要准备这 7 项。</p>
          <div className="checklist">
            {(product?.materials || []).map((m) => (
              <div className="check-item found" key={m.id}>
                <div className="mark ok">{m.id.replace('M0', '')}</div>
                <div>
                  <strong>
                    {m.id} {m.name}
                  </strong>
                  <div className="muted">{m.requirement}</div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="stack">
          <div className="panel chat">
            <h2>问一问</h2>
            <div className="cta-row">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="btn btn-ghost" onClick={() => void ask(s)} disabled={loading}>
                  {s}
                </button>
              ))}
            </div>
            <div className="chat-log">
              {log.map((item, idx) => (
                <div key={`${item.role}-${idx}`} className={`bubble ${item.role}`}>
                  {item.text}
                  {item.citations && item.citations.length > 0 && (
                    <div style={{ marginTop: '0.45rem', opacity: 0.85 }}>
                      依据：{item.citations.join(' · ')}
                    </div>
                  )}
                  {item.snippets && item.snippets.length > 0 && (
                    <div className="cite-box">
                      {item.snippets.map((hit) => (
                        <p key={hit.section}>
                          § {hit.section}：{hit.snippet}
                        </p>
                      ))}
                    </div>
                  )}
                  {item.tools && <div className="muted">工具：{item.tools}</div>}
                  {item.model && <div className="muted">{item.model}</div>}
                </div>
              ))}
            </div>
            <form className="chat-form" onSubmit={onSubmit}>
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="例如：流水需要最近几个月的？"
              />
              <button className="btn btn-primary" disabled={loading}>
                {loading ? '检索中…' : '提问'}
              </button>
            </form>
          </div>

          <div className="panel">
            <h2>规则原文</h2>
            <p className="panel-intro">预审和问答都按这份模拟说明书执行。日常不用通读，需要核对依据时再打开。</p>
            <button className="btn btn-ghost btn-block" type="button" onClick={() => setShowDoc((v) => !v)}>
              {showDoc ? '收起规则原文' : '查看规则原文'}
            </button>
            {showDoc && <pre className="rule-doc">{product?.rule_doc || '加载中…'}</pre>}
          </div>
        </section>
      </div>
    </div>
  );
}
