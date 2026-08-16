import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { maskPhone, useAuth } from '../state/AuthContext';
import { useSettings, type FontSize, type ThemeId } from '../state/SettingsContext';

const THEMES: { id: ThemeId; name: string }[] = [
  { id: 'pine', name: '松绿' },
  { id: 'navy', name: '藏蓝' },
  { id: 'dusk', name: '深色' },
];

const FONTS: { id: FontSize; name: string }[] = [
  { id: 'small', name: '较小' },
  { id: 'standard', name: '标准' },
  { id: 'large', name: '较大' },
];

export function SettingsPage() {
  const { user, updateName, changePassword, logout } = useAuth();
  const settings = useSettings();
  const [name, setName] = useState(user?.name ?? '');
  const [editingName, setEditingName] = useState(false);
  const [editingPwd, setEditingPwd] = useState(false);
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function flash(ok: string) {
    setError(null);
    setMessage(ok);
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    try {
      updateName(name);
      setEditingName(false);
      flash('昵称已更新');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function savePassword(e: FormEvent) {
    e.preventDefault();
    try {
      changePassword(oldPwd, newPwd);
      setOldPwd('');
      setNewPwd('');
      setEditingPwd(false);
      flash('登录密码已更新');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>设置</h1>
      </header>

      {error && <div className="error-banner">{error}</div>}
      {message && <p className="auth-hint">{message}</p>}

      <p className="settings-label">账号与安全</p>
      <div className="panel settings-group">
        <Link className="settings-row" to="/me">
          <span>账号资料</span>
          <strong>{user ? maskPhone(user.phone) : ''}</strong>
        </Link>
        <button type="button" className="settings-row" onClick={() => setEditingName((v) => !v)}>
          <span>修改昵称</span>
          <strong>{user?.name}</strong>
        </button>
        {editingName && (
          <form className="settings-edit" onSubmit={saveName}>
            <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder="请输入昵称" />
            <button className="btn btn-primary" type="submit">
              保存
            </button>
          </form>
        )}
        <button type="button" className="settings-row" onClick={() => setEditingPwd((v) => !v)}>
          <span>登录密码</span>
          <strong>修改</strong>
        </button>
        {editingPwd && (
          <form className="settings-edit" onSubmit={savePassword}>
            <input
              type="password"
              placeholder="原密码"
              value={oldPwd}
              onChange={(e) => setOldPwd(e.target.value)}
            />
            <input
              type="password"
              placeholder="新密码，至少 6 位"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
            />
            <button className="btn btn-primary" type="submit">
              更新密码
            </button>
          </form>
        )}
        <div className="settings-row">
          <span>验证码登录</span>
          <strong>已开启</strong>
        </div>
      </div>

      <p className="settings-label">外观</p>
      <div className="panel settings-group">
        <div className="settings-row static">
          <span>页面颜色</span>
        </div>
        <div className="theme-picks">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`theme-pick ${settings.theme === item.id ? 'active' : ''} theme-${item.id}`}
              onClick={() => settings.setTheme(item.id)}
            >
              <i />
              {item.name}
            </button>
          ))}
        </div>
        <div className="settings-row static">
          <span>字号</span>
        </div>
        <div className="theme-picks">
          {FONTS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`theme-pick font-pick-${item.id} ${settings.fontSize === item.id ? 'active' : ''}`}
              onClick={() => settings.setFontSize(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <p className="settings-label">通用</p>
      <div className="panel settings-group">
        <label className="settings-row">
          <span>预审完成提醒</span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.notifyDone}
            onChange={(e) => settings.setNotifyDone(e.target.checked)}
          />
        </label>
        <label className="settings-row">
          <span>记住登录状态</span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.keepLogin}
            onChange={(e) => settings.setKeepLogin(e.target.checked)}
          />
        </label>
      </div>

      <p className="settings-label">关于</p>
      <div className="panel settings-group">
        <div className="settings-row">
          <span>当前版本</span>
          <strong>1.0.0</strong>
        </div>
        <Link className="settings-row" to="/about">
          <span>合规说明</span>
          <strong>查看</strong>
        </Link>
        <Link className="settings-row" to="/privacy">
          <span>隐私政策</span>
          <strong>查看</strong>
        </Link>
        <Link className="settings-row" to="/terms">
          <span>用户协议</span>
          <strong>查看</strong>
        </Link>
      </div>

      <button className="btn btn-dark btn-block" onClick={logout}>
        退出登录
      </button>
    </div>
  );
}
