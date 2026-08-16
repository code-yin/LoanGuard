import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeId = 'pine' | 'navy' | 'dusk';
export type FontSize = 'small' | 'standard' | 'large';

const THEMES: ThemeId[] = ['pine', 'navy', 'dusk'];
const FONTS: FontSize[] = ['small', 'standard', 'large'];

export interface SettingsState {
  theme: ThemeId;
  fontSize: FontSize;
  notifyDone: boolean;
  keepLogin: boolean;
  setTheme: (v: ThemeId) => void;
  setFontSize: (v: FontSize) => void;
  setNotifyDone: (v: boolean) => void;
  setKeepLogin: (v: boolean) => void;
}

const KEY = 'loanguard_settings';

const DEFAULTS: Pick<SettingsState, 'theme' | 'fontSize' | 'notifyDone' | 'keepLogin'> = {
  theme: 'pine',
  fontSize: 'standard',
  notifyDone: true,
  keepLogin: true,
};

function readSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<typeof DEFAULTS>) };
    if (!THEMES.includes(parsed.theme)) parsed.theme = DEFAULTS.theme;
    if (!FONTS.includes(parsed.fontSize)) parsed.fontSize = DEFAULTS.fontSize;
    return parsed;
  } catch {
    return DEFAULTS;
  }
}

const Ctx = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const initial = readSettings();
  const [theme, setThemeState] = useState<ThemeId>(initial.theme);
  const [fontSize, setFontSizeState] = useState<FontSize>(initial.fontSize);
  const [notifyDone, setNotifyDoneState] = useState(initial.notifyDone);
  const [keepLogin, setKeepLoginState] = useState(initial.keepLogin);

  useEffect(() => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ theme, fontSize, notifyDone, keepLogin }),
    );
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.font = fontSize;
  }, [theme, fontSize, notifyDone, keepLogin]);

  const setTheme = useCallback((v: ThemeId) => setThemeState(v), []);
  const setFontSize = useCallback((v: FontSize) => setFontSizeState(v), []);
  const setNotifyDone = useCallback((v: boolean) => setNotifyDoneState(v), []);
  const setKeepLogin = useCallback((v: boolean) => setKeepLoginState(v), []);

  const value = useMemo(
    () => ({
      theme,
      fontSize,
      notifyDone,
      keepLogin,
      setTheme,
      setFontSize,
      setNotifyDone,
      setKeepLogin,
    }),
    [theme, fontSize, notifyDone, keepLogin, setTheme, setFontSize, setNotifyDone, setKeepLogin],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
