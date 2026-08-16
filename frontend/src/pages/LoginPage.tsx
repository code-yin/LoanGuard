import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_CODE, DEMO_PASSWORD, DEMO_PHONE, useAuth } from '../state/AuthContext';

type Mode = 'password' | 'code';

export function LoginPage() {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('password');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function sendCode() {
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError('请先输入正确的手机号');
      return;
    }
    if (countdown > 0) return;
    setError(null);
    setHint(`验证码已发送，演示码 ${DEMO_CODE}`);
    setCountdown(60);
    const timer = window.setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return n - 1;
      });
    }, 1000);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'password') auth.login(phone.trim(), password);
      else auth.loginWithCode(phone.trim(), code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function demoLogin() {
    setError(null);
    auth.login(DEMO_PHONE, DEMO_PASSWORD);
  }

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <div className="auth-logo">LG</div>
        <p className="auth-hello">你好，</p>
        <h1>欢迎使用 LoanGuard</h1>
        <p className="muted">材料预审助手 · 模拟演示</p>
      </div>

      <div className="auth-seg" role="tablist">
        <button type="button" className={mode === 'password' ? 'active' : ''} onClick={() => setMode('password')}>
          密码登录
        </button>
        <button type="button" className={mode === 'code' ? 'active' : ''} onClick={() => setMode('code')}>
          验证码登录
        </button>
      </div>

      <form className="auth-form" onSubmit={onSubmit}>
        <label className="auth-field">
          <span>手机号</span>
          <input
            inputMode="numeric"
            autoComplete="tel"
            maxLength={11}
            placeholder="请输入手机号"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          />
        </label>

        {mode === 'password' ? (
          <label className="auth-field">
            <span>密码</span>
            <div className="auth-input-row">
              <input
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="请输入密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="auth-eye" onClick={() => setShowPwd((v) => !v)}>
                {showPwd ? '隐藏' : '显示'}
              </button>
            </div>
          </label>
        ) : (
          <label className="auth-field">
            <span>验证码</span>
            <div className="auth-input-row">
              <input
                inputMode="numeric"
                maxLength={6}
                placeholder="请输入验证码"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
              <button type="button" className="auth-code-btn" onClick={sendCode} disabled={countdown > 0}>
                {countdown > 0 ? `${countdown}s` : '获取验证码'}
              </button>
            </div>
          </label>
        )}

        {error && <div className="error-banner">{error}</div>}
        {hint && <p className="auth-hint">{hint}</p>}

        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? '登录中…' : '登录'}
        </button>
      </form>

      <p className="auth-switch">
        还没有账号？<Link to="/register">立即注册</Link>
      </p>

      <div className="auth-or">
        <span>其他方式</span>
      </div>
      <div className="auth-social">
        <button type="button" className="auth-social-btn" onClick={demoLogin}>
          微信
        </button>
        <button type="button" className="auth-social-btn" onClick={demoLogin}>
          Apple
        </button>
      </div>

      <button type="button" className="btn btn-primary btn-block" onClick={demoLogin}>
        评委演示通道（一键进入）
      </button>
      <p className="muted">演示号 {DEMO_PHONE} / 密码 {DEMO_PASSWORD}，不采集真实身份。</p>
    </div>
  );
}
