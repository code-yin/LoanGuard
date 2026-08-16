import { Link } from 'react-router-dom';

const FEATURES = [
  { title: '必备材料清单', desc: '对照营业执照、证件、流水等 7 项，缺件当场标出。' },
  { title: '经营信息摘录', desc: '从已交材料整理企业名称、法人、用途等，不评估信用。' },
  { title: '补件对照', desc: '补交前后的完整性、缺件和风险提示可逐项核对。' },
  { title: '规则查询', desc: '材料要求可在线查询，答复附规则依据。' },
];

export function HomePage() {
  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-copy">
          <span className="kicker">模拟演示</span>
          <h1>材料先齐，再谈审批。</h1>
          <p className="lead">
            支撑用户在送审前先核对一遍材料：缺哪几项、有没有明显问题，系统会整理出明确清单供用户参考，以提高材料一次通过率。
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary btn-block" to="/workspace">
              进入预审工作台
            </Link>
            <Link className="btn btn-ghost btn-block" to="/rules">
              查看模拟规则
            </Link>
          </div>
        </div>

        <div className="hero-visual">
          <span className="kicker">预审流程</span>
          <h2>提交材料 → 核验 → 预审意见 → 补件 → 复检</h2>
          <div className="hero-features">
            {FEATURES.map((item, i) => (
              <div className="hero-feature" key={item.title}>
                <span className="hero-feature-num">0{i + 1}</span>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="hero-note">本系统仅提供材料预审辅助，贷款审批由持牌机构完成。</div>
        </div>
      </section>
    </div>
  );
}
