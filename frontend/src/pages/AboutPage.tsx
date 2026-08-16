import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { ToolSpec } from '../types';

export function AboutPage() {
  const [tools, setTools] = useState<ToolSpec[]>([]);

  useEffect(() => {
    api.tools().then(setTools).catch(() => undefined);
  }, []);
  return (
    <div className="page">
      <header className="page-header">
        <h1>关于合规</h1>
        <p className="compliance-alert">！不批准贷款　！不查征信</p>
      </header>
      <div className="about-grid">
        <div className="panel">
          <h2>能做什么</h2>
          <p className="panel-intro">正式送审前，先把材料核对一遍。</p>
          <ul>
            <li>对照 7 项必备材料，标出缺件</li>
            <li>提示执照过期、主体不一致等明显问题</li>
            <li>给出补件清单，补完可以再查一次</li>
            <li>规则问答能查到依据，不是口头说说</li>
          </ul>
        </div>

        <div className="panel">
          <h2>明确不做</h2>
          <ul className="dont-list">
            <li>不批准、不拒绝贷款</li>
            <li>不给额度，不做担保方案</li>
            <li>不查征信，不评价信用好坏</li>
            <li>不替代持牌机构的人工审批</li>
          </ul>
        </div>

        <div className="panel">
          <h2>Agent 工具接口</h2>
          <p className="panel-intro">主闭环由编排层调用下列工具。模型不能改写规则结论。</p>
          <div className="tool-list">
            {tools.map((tool) => (
              <div className="tool-item" key={tool.name}>
                <div className="tool-head">
                  <strong>{tool.title}</strong>
                  <span className="tool-tag">{tool.name}</span>
                </div>
                <p>{tool.description}</p>
                <p className="muted">入参 {tool.input_schema}</p>
                <p className="muted">出参 {tool.output_schema}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2>什么时候转人工</h2>
          <p className="panel-intro">
            出现高风险，或关键信息看不清时，会标「需人工复核」。系统只提示问题，借不借仍由银行或持牌机构确认。
          </p>
          <Link className="btn btn-ghost btn-block" to="/rules">
            去看规则依据
          </Link>
        </div>

        <div className="panel">
          <h2>数据授权与隐私</h2>
          <p className="panel-intro">演示数据全部自编。上传材料仅用于当次预审，默认不落盘、不送第三方模型。</p>
          <ul>
            <li>加载样例不涉及真实客户授权</li>
            <li>自行上传即授权当次解析；请勿上传未脱敏真实证件</li>
            <li>仅当配置 LLM Key 时，才会发送已判定摘要用于润色解释</li>
            <li>缺件与风险始终由本地规则引擎决定</li>
          </ul>
          <div className="cta-row">
            <Link className="btn btn-ghost" to="/privacy">
              隐私政策
            </Link>
            <Link className="btn btn-ghost" to="/terms">
              用户协议
            </Link>
          </div>
          <div className="disclaimer">
            【重要声明】本系统由 LoanGuard 自动生成结果，仅用于「贷款申请材料预审」辅助参考。
            系统不提供贷款审批结论、授信额度决定、担保方案决定或任何形式的金融服务承诺。
            材料真实性、合法性及最终信贷决策，均由申请人与持牌金融机构通过人工流程确认。
          </div>
        </div>
      </div>
    </div>
  );
}
