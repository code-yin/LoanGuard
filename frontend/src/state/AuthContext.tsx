import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

export interface User {
  phone: string;
  name: string;
}

interface StoredUser extends User {
  password: string;
}

interface AuthState {
  user: User | null;
  login: (phone: string, password: string) => void;
  loginWithCode: (phone: string, code: string) => void;
  register: (payload: { phone: string; code: string; password: string; name: string }) => void;
  updateName: (name: string) => void;
  changePassword: (oldPassword: string, nextPassword: string) => void;
  logout: () => void;
}

const USERS_KEY = 'loanguard_users';
const SESSION_KEY = 'loanguard_session';
export const DEMO_PHONE = '13800138000';
export const DEMO_PASSWORD = '123456';
export const DEMO_CODE = '123456';

const DEMO_USER: StoredUser = {
  phone: DEMO_PHONE,
  name: '演示用户',
  password: DEMO_PASSWORD,
};

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [DEMO_USER];
    const parsed = JSON.parse(raw) as StoredUser[];
    if (!parsed.some((u) => u.phone === DEMO_PHONE)) return [DEMO_USER, ...parsed];
    return parsed;
  } catch {
    return [DEMO_USER];
  }
}

function writeUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function readSession(): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function isPhone(value: string) {
  return /^1[3-9]\d{9}$/.test(value);
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readSession());

  const persist = useCallback((next: User | null) => {
    setUser(next);
    let keep = true;
    try {
      const raw = localStorage.getItem('loanguard_settings');
      if (raw) keep = JSON.parse(raw).keepLogin !== false;
    } catch {
      keep = true;
    }
    if (next && keep) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  const login = useCallback(
    (phone: string, password: string) => {
      if (!isPhone(phone)) throw new Error('请输入正确的手机号');
      if (password.length < 6) throw new Error('密码至少 6 位');
      const found = readUsers().find((u) => u.phone === phone);
      if (!found || found.password !== password) throw new Error('手机号或密码不正确');
      persist({ phone: found.phone, name: found.name });
    },
    [persist],
  );

  const loginWithCode = useCallback(
    (phone: string, code: string) => {
      if (!isPhone(phone)) throw new Error('请输入正确的手机号');
      if (code !== DEMO_CODE) throw new Error('验证码不正确（演示码 123456）');
      const found = readUsers().find((u) => u.phone === phone);
      if (!found) throw new Error('该手机号尚未注册，请先注册');
      persist({ phone: found.phone, name: found.name });
    },
    [persist],
  );

  const register = useCallback(
    (payload: { phone: string; code: string; password: string; name: string }) => {
      if (!isPhone(payload.phone)) throw new Error('请输入正确的手机号');
      if (payload.code !== DEMO_CODE) throw new Error('验证码不正确（演示码 123456）');
      if (payload.password.length < 6) throw new Error('密码至少 6 位');
      const users = readUsers();
      if (users.some((u) => u.phone === payload.phone)) throw new Error('该手机号已注册，请直接登录');
      const name = payload.name.trim() || `用户${payload.phone.slice(-4)}`;
      const created: StoredUser = { phone: payload.phone, name, password: payload.password };
      writeUsers([...users, created]);
      persist({ phone: created.phone, name: created.name });
    },
    [persist],
  );

  const logout = useCallback(() => persist(null), [persist]);

  const updateName = useCallback(
    (name: string) => {
      if (!user) throw new Error('请先登录');
      const next = name.trim();
      if (!next) throw new Error('昵称不能为空');
      if (next.length > 12) throw new Error('昵称不超过 12 个字');
      writeUsers(readUsers().map((u) => (u.phone === user.phone ? { ...u, name: next } : u)));
      persist({ phone: user.phone, name: next });
    },
    [persist, user],
  );

  const changePassword = useCallback(
    (oldPassword: string, nextPassword: string) => {
      if (!user) throw new Error('请先登录');
      if (nextPassword.length < 6) throw new Error('新密码至少 6 位');
      const users = readUsers();
      const found = users.find((u) => u.phone === user.phone);
      if (!found || found.password !== oldPassword) throw new Error('原密码不正确');
      writeUsers(users.map((u) => (u.phone === user.phone ? { ...u, password: nextPassword } : u)));
    },
    [user],
  );

  const value = useMemo(
    () => ({ user, login, loginWithCode, register, updateName, changePassword, logout }),
    [user, login, loginWithCode, register, updateName, changePassword, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function GuestOnly() {
  const { user } = useAuth();
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

export function maskPhone(phone: string) {
  return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
}
