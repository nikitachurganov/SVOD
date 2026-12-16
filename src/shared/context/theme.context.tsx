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
import { ConfigProvider, theme as antTheme, type ThemeConfig } from 'antd';
import { IS_CLASSIC } from '../config/design';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

const STORAGE_KEY = 'app-theme-mode';

// Keep overrides local to controls. Cards and dialogs use a different large radius.
const controlGeometry = {
  controlHeightSM: 36, controlHeight: 44, controlHeightLG: 64,
  borderRadiusSM: 8, borderRadius: 12, borderRadiusLG: 12,
};
const controlPadding = { paddingInlineSM: 12, paddingInline: 16, paddingInlineLG: 20 };

/** Mirrors the --app-* tokens in src/brand-tokens.css (antd cannot read CSS variables for its algorithm) */
const BRAND_ACTION = {
  primary: '#fc8507',
  primaryHover: '#ed7b03',
  primaryPressed: '#d97103',
  onPrimary: '#ffffff',
  primaryContainer: 'rgba(252, 133, 7, 0.12)',
};

const LIGHT_PALETTE = {
  ...BRAND_ACTION,
  onPrimaryContainer: '#7a3500',
  link: '#7a3500',
  info: '#0b57d0',
  success: '#146c2e',
  warning: '#b45309',
  error: '#c83532',
  text: '#333333',
  textSecondary: '#4e4e4e',
  textPlaceholder: '#7d7c7c',
  textDisabled: '#bbbbbb',
  canvas: '#f7f7f7',
  surface: '#ffffff',
  elevated: '#ffffff',
  pill: '#f1f3f4',
  hover: 'rgba(18, 18, 18, 0.08)',
  border: '#d2d1d1',
  split: '#eeeeee',
};

const DARK_PALETTE: typeof LIGHT_PALETTE = {
  ...BRAND_ACTION,
  onPrimaryContainer: '#ffca8a',
  link: '#ffca8a',
  info: '#a8c7fa',
  success: '#6dd58c',
  warning: '#ffb951',
  error: '#f2b8b5',
  text: '#ffffff',
  textSecondary: '#eeeeee',
  textPlaceholder: '#a7a5a5',
  textDisabled: '#696868',
  canvas: '#1f2020',
  surface: '#181717',
  elevated: '#353535',
  pill: '#2b2b2b',
  hover: 'rgba(255, 255, 255, 0.08)',
  border: '#4e4e4e',
  split: '#494848',
};

/** The backgrounds of tags and alerts in the light theme. antd derives them from the status colour,
 *  and from our dark green and amber it gets a muddy grey that the text drowns in. */
const LIGHT_STATUS_SURFACES = {
  colorSuccessBg: '#e6f4ea',
  colorSuccessBorder: '#b7dfc2',
  colorWarningBg: '#fef3e2',
  colorWarningBorder: '#f5d9a8',
};

const FONT_TEXT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const ELEVATION_2 = '0 1px 2px rgba(0, 0, 0, 0.3), 0 2px 6px 2px rgba(0, 0, 0, 0.15)';

/** The antd theme of the production design (before the redesign): its colours, antd's own shapes */
const classicThemeConfig = (isDark: boolean): ThemeConfig => ({
  algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
  token: isDark
    ? {
        colorPrimary: '#ff8a4c',
        colorText: '#f5f7fa',
        colorTextSecondary: '#c7cdd6',
        colorBgBase: '#121417',
        colorBgLayout: '#121417',
        colorBgContainer: '#1b1e23',
        colorBorder: '#505762',
        colorSplit: '#3e444d',
      }
    : {
        colorPrimary: '#c2410c',
        colorText: '#171a1f',
        colorTextSecondary: '#4b5563',
        colorBgBase: '#ffffff',
        colorBgLayout: '#f6f7f9',
        colorBgContainer: '#ffffff',
        colorBorder: '#cbd1d8',
        colorSplit: '#e2e5e9',
      },
  cssVar: { prefix: 'ant' },
});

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
    localStorage.setItem(STORAGE_KEY, preference);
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

  const isDark = themeMode === 'dark';
  // Same palette as the shared СВОД styles.
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const fieldStates = {
    ...controlGeometry,
    ...controlPadding,
    colorBgContainer: 'var(--app-input-bg)',
    colorBgContainerDisabled: 'var(--app-field-disabled-bg)',
    hoverBg: 'var(--app-field-hover-bg)',
    hoverBorderColor: 'var(--app-field-hover-border)',
    activeBorderColor: 'var(--app-field-focus-border)',
    activeShadow: 'none',
    errorActiveShadow: 'none',
    warningActiveShadow: 'none',
  };

  const newThemeConfig: ThemeConfig = {
    algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
    token: {
      colorPrimary: palette.primary,
      colorPrimaryHover: palette.primaryHover,
      colorPrimaryActive: palette.primaryPressed,
      colorLink: palette.link,
      colorLinkHover: palette.link,
      colorLinkActive: palette.link,
      colorInfo: palette.info,
      colorSuccess: palette.success,
      colorWarning: palette.warning,
      colorError: palette.error,
      ...(isDark ? {} : LIGHT_STATUS_SURFACES),
      colorText: palette.text,
      colorTextSecondary: palette.textSecondary,
      colorTextTertiary: palette.textPlaceholder,
      colorTextDescription: palette.textSecondary,
      colorTextPlaceholder: palette.textPlaceholder,
      colorTextDisabled: palette.textDisabled,
      colorBgBase: palette.surface,
      colorBgLayout: palette.canvas,
      colorBgContainer: palette.surface,
      colorBgElevated: palette.elevated,
      colorBorder: palette.border,
      colorBorderSecondary: palette.split,
      colorSplit: palette.split,
      fontFamily: FONT_TEXT,
      fontSize: 14,
      borderRadius: 12,
      borderRadiusLG: 16,
      borderRadiusSM: 8,
      borderRadiusXS: 4,
      controlHeight: 44,
      controlHeightSM: 36,
      controlHeightLG: 48,
      boxShadow: ELEVATION_2,
      boxShadowSecondary: ELEVATION_2,
      wireframe: false,
    },
    components: {
      Button: {
        ...controlGeometry,
        ...controlPadding,
        fontWeight: 400,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        primaryColor: palette.onPrimary,
        defaultBorderColor: palette.border,
        defaultBg: 'transparent',
      },
      Input: fieldStates,
      InputNumber: fieldStates,
      Select: {
        ...controlGeometry,
        selectorBg: 'var(--app-input-bg)',
        colorBgContainerDisabled: 'var(--app-field-disabled-bg)',
        optionSelectedBg: palette.primaryContainer,
        optionSelectedColor: palette.onPrimaryContainer,
      },
      Modal: {
        borderRadiusLG: 16,
        contentBg: palette.elevated,
        headerBg: palette.elevated,
        footerBg: palette.elevated,
        titleFontSize: 22,
        titleLineHeight: 1.28,
      },
      Dropdown: { borderRadiusLG: 12, paddingBlock: 8, controlItemBgHover: palette.hover },
      Menu: {
        itemBorderRadius: 8,
        itemHeight: 40,
        itemSelectedBg: palette.primaryContainer,
        itemSelectedColor: palette.onPrimaryContainer,
        itemHoverBg: palette.hover,
        itemBg: 'transparent',
        subMenuItemBg: 'transparent',
        activeBarBorderWidth: 0,
      },
      Table: {
        headerBg: 'transparent',
        headerColor: palette.textSecondary,
        headerSplitColor: 'transparent',
        rowHoverBg: palette.hover,
        rowSelectedBg: palette.primaryContainer,
        rowSelectedHoverBg: palette.primaryContainer,
        borderColor: palette.split,
        cellPaddingBlock: 14,
      },
      Tabs: { inkBarColor: palette.primary, itemSelectedColor: palette.primary },
      Tag: { borderRadiusSM: 8, defaultBg: palette.pill },
      Checkbox: { borderRadiusSM: 4 },
      Card: { borderRadiusLG: 16 },
      Popover: { borderRadiusLG: 12 },
      Tooltip: { borderRadius: 8 },
      Notification: { borderRadiusLG: 16 },
      Alert: { borderRadiusLG: 16 },
      Progress: { remainingColor: palette.pill },
    },
    cssVar: { prefix: 'ant' },
  };
  const themeConfig = IS_CLASSIC ? classicThemeConfig(isDark) : newThemeConfig;

  // Static Ant Design dialogs render outside this tree and need the current theme.
  useEffect(() => {
    if (!documentTheme) return;
    ConfigProvider.config({
      holderRender: (node) => <ConfigProvider theme={themeConfig}>{node}</ConfigProvider>,
    });
    // themeConfig is derived from themeMode only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentTheme, themeMode]);

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={themeConfig}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
};
