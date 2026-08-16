import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DEMO_CODE, useAuth } from '../state/AuthContext';

export function RegisterPage() {
  const auth = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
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
    if (!agreed) {
      setError('请先阅读并同意用户协议和隐私政策');
      return;
    }
    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setLoading(true);
    try {
      auth.register({
        phone: phone.trim(),
        code: code.trim(),
        password,
        name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Link className="auth-back" to="/login">
          返回登录
        </Link>
        <h1>注册账号</h1>
        <p className="muted">用手机号创建 LoanGuard 演示账号</p>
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

        <label className="auth-field">
          <span>设置密码</span>
          <div className="auth-input-row">
            <input
              type={showPwd ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="至少 6 位"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="auth-eye" onClick={() => setShowPwd((v) => !v)}>
              {showPwd ? '隐藏' : '显示'}
            </button>
          </div>
        </label>

        <label className="auth-field">
          <span>确认密码</span>
          <input
            type={showPwd ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="再次输入密码"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>

        <label className="auth-field">
          <span>昵称（选填）</span>
          <input
            placeholder="默认用手机尾号"
            value={name}
            maxLength={12}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label className="auth-agree">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            我已阅读并同意
            <Link to="/terms">《用户协议》</Link>
            和
            <Link to="/privacy">《隐私政策》</Link>
            。本账号仅用于模拟演示，不构成真实开户。
          </span>
        </label>

        {error && <div className="error-banner">{error}</div>}
        {hint && <p className="auth-hint">{hint}</p>}

        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? '注册中…' : '注册并登录'}
        </button>
      </form>

      <p className="auth-switch">
        已有账号？<Link to="/login">去登录</Link>
      </p>
    </div>
  );
}
