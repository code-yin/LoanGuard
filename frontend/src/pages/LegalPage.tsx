import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';

function renderMarkdown(markdown: string) {
  const blocks = markdown.split(/\n\n+/);
  return blocks.map((block, idx) => {
    const line = block.trim();
    if (!line) return null;
    if (line.startsWith('# ')) return <h1 key={idx}>{line.slice(2)}</h1>;
    if (line.startsWith('## ')) return <h2 key={idx}>{line.slice(3)}</h2>;
    if (line.includes('|') && line.includes('\n')) {
      const rows = line.split('\n').filter((r) => !/^\|?\s*-+\s*\|/.test(r));
      return (
        <div className="table-wrap" key={idx}>
          <table className="table">
            <tbody>
              {rows.map((row) => (
                <tr key={row}>
                  {row
                    .split('|')
                    .map((cell) => cell.trim())
                    .filter(Boolean)
                    .map((cell) => (
                      <td key={cell}>{cell}</td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (line.startsWith('- ')) {
      return (
        <ul key={idx}>
          {line.split('\n').map((item) => (
            <li key={item}>{item.replace(/^- /, '')}</li>
          ))}
        </ul>
      );
    }
    return <p key={idx}>{line}</p>;
  });
}

export function LegalPage({ docId }: { docId: 'privacy' | 'terms' }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(docId === 'privacy' ? '隐私政策' : '用户协议');
  const [markdown, setMarkdown] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    api
      .legal(docId)
      .then((doc) => {
        setTitle(doc.title);
        setMarkdown(doc.markdown);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [docId]);

  return (
    <main className="app-main">
      <div className="page legal-page">
        <header className="page-header">
          <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>
            返回
          </button>
          <h1>{title}</h1>
          <p className="muted">模拟演示文档，不构成真实金融机构法律文本。</p>
        </header>
        {error && <div className="error-banner">{error}</div>}
        <div className="panel legal-body">{markdown ? renderMarkdown(markdown) : <p>加载中…</p>}</div>
        <p className="muted">
          也可查看
          {docId === 'privacy' ? <Link to="/terms">《用户协议》</Link> : <Link to="/privacy">《隐私政策》</Link>}
          ，或返回 <Link to="/login">登录页</Link>。
        </p>
      </div>
    </main>
  );
}
