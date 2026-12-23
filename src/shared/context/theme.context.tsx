/* eslint-disable react-refresh/only-export-components -- hook is intentionally exported next to provider */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

const STORAGE_KEY = 'app-theme-mode';

const getInitialTheme = (): ThemePreference => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return 'system';
};

interface ThemeContextValue {
  themeMode: ThemeMode;
  themePreference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const useThemeMode = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeMode must be used inside <ThemeProvider>');
  return ctx;
};

interface ThemeProviderProps {
  children: ReactNode;
  mode?: ThemeMode;
  documentTheme?: boolean;
}

export const ThemeProvider = ({ children, mode, documentTheme = true }: ThemeProviderProps) => {
  const [themePreference, setPreference] = useState<ThemePreference>(getInitialTheme);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  );
  const themeMode: ThemeMode = mode ?? (themePreference === 'system' ? systemTheme : themePreference);

  const setThemePreference = useCallback((preference: ThemePreference) => {
    if (window.location.pathname !== '/support-view') localStorage.setItem(STORAGE_KEY, preference);
    setPreference(preference);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? 'dark' : 'light');
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePreference(themeMode === 'light' ? 'dark' : 'light');
  }, [setThemePreference, themeMode]);

  useEffect(() => {
    if (documentTheme) document.documentElement.dataset.theme = themeMode;
  }, [documentTheme, themeMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({ themeMode, themePreference, setThemePreference, toggleTheme }),
    [themeMode, themePreference, setThemePreference, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};
