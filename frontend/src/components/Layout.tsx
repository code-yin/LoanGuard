import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';

function formatIosTime(date: Date) {
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function SignalIcon() {
  return (
    <svg className="status-icon" viewBox="0 0 18 12" aria-hidden="true">
      <rect x="0" y="8" width="3" height="4" rx="0.6" fill="currentColor" />
      <rect x="5" y="5.5" width="3" height="6.5" rx="0.6" fill="currentColor" />
      <rect x="10" y="3" width="3" height="9" rx="0.6" fill="currentColor" />
      <rect x="15" y="0.5" width="3" height="11.5" rx="0.6" fill="currentColor" />
    </svg>
  );
}

function WifiIcon() {
  return (
    <svg className="status-icon" viewBox="0 0 16 12" aria-hidden="true">
      <path
        d="M1.2 4.2c3.7-3.6 9.9-3.6 13.6 0M3.6 6.6c2.4-2.3 6.4-2.3 8.8 0M6.1 9c1.1-1 2.7-1 3.8 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="11.1" r="1.05" fill="currentColor" />
    </svg>
  );
}

function BatteryIcon() {
  return (
    <svg className="status-battery" viewBox="0 0 27 13" aria-hidden="true">
      <rect x="0.6" y="0.6" width="22.5" height="11.8" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="2.3" y="2.3" width="16.2" height="8.4" rx="1.2" fill="currentColor" />
      <path d="M24.2 4.2h1.1c.7 0 1.2.5 1.2 1.1v2.4c0 .6-.5 1.1-1.2 1.1h-1.1" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 11.2 12 4.8l7.5 6.4v8.3a1.2 1.2 0 0 1-1.2 1.2H5.7a1.2 1.2 0 0 1-1.2-1.2v-8.3Z" />
      <path d="M9.4 20.7v-6.2h5.2v6.2" />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.2 5.4h7.6v1.8H8.2z" />
      <path d="M8.8 4.2h6.4a1.4 1.4 0 0 1 1.4 1.4v1.3h1.5A1.7 1.7 0 0 1 19.8 8.6v11.1a1.7 1.7 0 0 1-1.7 1.7H5.9a1.7 1.7 0 0 1-1.7-1.7V8.6A1.7 1.7 0 0 1 5.9 6.9h1.5V5.6A1.4 1.4 0 0 1 8.8 4.2Z" />
      <path d="M8.4 11.4h7.2M8.4 14.6h7.2M8.4 17.8h4.6" />
    </svg>
  );
}

function CompareIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.2 6.2 4.4 9l2.8 2.8" />
      <path d="M16.8 17.8 19.6 15l-2.8-2.8" />
      <path d="M5.1 9h9.4M9.5 15h9.4" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5.4 6.2h13.2A1.6 1.6 0 0 1 20.2 7.8v7.4a1.6 1.6 0 0 1-1.6 1.6H10l-4.2 3.1v-3.1H5.4A1.6 1.6 0 0 1 3.8 15.2V7.8A1.6 1.6 0 0 1 5.4 6.2Z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.6 19.2 6v6.1c0 4.1-2.9 7.8-7.2 9.3-4.3-1.5-7.2-5.2-7.2-9.3V6L12 3.6Z" />
      <path d="m9.3 12.1 1.9 1.9 3.6-3.8" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 13a7.8 7.8 0 0 0 0-2l2-1.2-2-3.5-2.3.6a7.7 7.7 0 0 0-1.7-1L13 3.5h-2L10 5.9a7.7 7.7 0 0 0-1.7 1L6 6.3l-2 3.5 2 1.2a7.8 7.8 0 0 0 0 2L4 15.2l2 3.5 2.3-.6a7.7 7.7 0 0 0 1.7 1l1 2.4h2l1.1-2.4a7.7 7.7 0 0 0 1.7-1l2.3.6 2-3.5-2-1.2Z" />
    </svg>
  );
}

const tabs = [
  { to: '/', label: '首页', end: true, icon: HomeIcon },
  { to: '/workspace', label: '预审', icon: ClipboardIcon },
  { to: '/compare', label: '对比', icon: CompareIcon },
  { to: '/rules', label: '规则', icon: ChatIcon },
  { to: '/about', label: '合规', icon: ShieldIcon },
  { to: '/settings', label: '设置', icon: GearIcon },
];

export function PhoneFrame() {
  const [now, setNow] = useState(() => formatIosTime(new Date()));

  useEffect(() => {
    const tick = () => setNow(formatIosTime(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="device-stage">
      <p className="stage-hint">LoanGuard 演示 App · 电脑上看成手机框，手机可添加到主屏幕</p>
      <div className="phone">
        <div className="status-bar">
          <span className="status-time">{now}</span>
          <div className="dynamic-island" aria-hidden="true">
            <span className="island-sensor" />
            <span className="island-camera" />
          </div>
          <div className="status-icons">
            <SignalIcon />
            <WifiIcon />
            <BatteryIcon />
          </div>
        </div>
        <Outlet />
        <div className="home-indicator" />
      </div>
    </div>
  );
}

export function AuthLayout() {
  return (
    <main className="app-main">
      <Outlet />
    </main>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const current = tabs.find((t) => (t.end ? pathname === t.to : pathname.startsWith(t.to)));
  const title = current?.label ?? (pathname === '/me' ? '我的' : '首页');

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <strong>LoanGuard</strong>
          <span>材料预审系统</span>
        </div>
        <Link className="header-user" to="/me" title="我的账号">
          <span className="header-avatar">{user?.name.slice(0, 1) || '我'}</span>
          <span className="header-user-meta">
            <strong>{title}</strong>
          </span>
        </Link>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="主导航">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) => (isActive ? 'tab active' : 'tab')}
            >
              <Icon />
              <span>{t.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
