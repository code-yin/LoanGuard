import { Link } from 'react-router-dom';
import { maskPhone, useAuth } from '../state/AuthContext';

export function ProfilePage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="page">
      <header className="page-header">
        <span className="kicker">我的</span>
        <h1>账号</h1>
        <p>演示账号仅保存在本机，退出后需重新登录。</p>
      </header>

      <div className="panel profile-card">
        <div className="profile-avatar">{user.name.slice(0, 1)}</div>
        <div>
          <strong>{user.name}</strong>
          <p className="muted">{maskPhone(user.phone)}</p>
        </div>
      </div>

      <div className="panel">
        <div className="profile-row">
          <span>账号类型</span>
          <strong>模拟演示用户</strong>
        </div>
        <div className="profile-row">
          <span>当前产品</span>
          <strong>小微企业经营贷（模拟）V1</strong>
        </div>
        <div className="profile-row">
          <span>数据范围</span>
          <strong>仅材料预审，不查征信</strong>
        </div>
      </div>

      <div className="panel">
        <Link className="settings-row" to="/settings">
          <span>设置</span>
          <strong>账号与外观</strong>
        </Link>
      </div>

      <button className="btn btn-dark btn-block" onClick={logout}>
        退出登录
      </button>
    </div>
  );
}
