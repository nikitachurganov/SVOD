import { create, themes, type ThemeVarsColors } from 'storybook/theming';

// Both Storybook documents load the product tokens from main.ts.
const brand = getComputedStyle(document.documentElement);
const token = (name: string) => brand.getPropertyValue(`--app-${name}`).trim();
const colorCanvas = document.createElement('canvas');
colorCanvas.width = colorCanvas.height = 1;
const colorContext = colorCanvas.getContext('2d', { willReadFrequently: true });

function colorToken(name: string, key: keyof ThemeVarsColors) {
  const value = token(name);
  if (!CSS.supports('color', value)) return themes.light[key];
  if (value.startsWith('#')) return value;
  if (!colorContext) return themes.light[key];

  // Storybook's color parser needs legacy RGB syntax, even for CSS color-mix() tokens.
  colorContext.clearRect(0, 0, 1, 1);
  colorContext.fillStyle = value;
  colorContext.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = colorContext.getImageData(0, 0, 1, 1).data;
  return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}

export const svodTheme = create({
  base: 'light',
  brandTitle: 'SVOD Storybook',
  brandImage: './brand/logo-wordmark.svg',
  brandUrl: './?path=/story/svod-catalog--components',
  brandTarget: '_self',
  colorPrimary: colorToken('primary', 'colorPrimary'),
  colorSecondary: colorToken('focus', 'colorSecondary'),
  appBg: colorToken('bg', 'appBg'),
  appContentBg: colorToken('surface', 'appContentBg'),
  appPreviewBg: colorToken('bg', 'appPreviewBg'),
  appHoverBg: colorToken('surface-hover', 'appHoverBg'),
  appBorderColor: colorToken('border-secondary', 'appBorderColor'),
  appBorderRadius: Number.parseFloat(token('radius-md')),
  fontBase: token('font-text'),
  textColor: colorToken('text', 'textColor'),
  textMutedColor: colorToken('text-helper', 'textMutedColor'),
  textInverseColor: colorToken('text-on-brand', 'textInverseColor'),
  barBg: colorToken('bg', 'barBg'),
  barTextColor: colorToken('text-secondary', 'barTextColor'),
  barHoverColor: colorToken('menu-active-text', 'barHoverColor'),
  barSelectedColor: colorToken('primary', 'barSelectedColor'),
  buttonBg: colorToken('surface', 'buttonBg'),
  buttonBorder: colorToken('border', 'buttonBorder'),
  booleanBg: colorToken('pill-bg', 'booleanBg'),
  booleanSelectedBg: colorToken('surface-selected', 'booleanSelectedBg'),
  inputBg: colorToken('input-bg', 'inputBg'),
  inputBorder: colorToken('border', 'inputBorder'),
  inputTextColor: colorToken('text', 'inputTextColor'),
  inputBorderRadius: Number.parseFloat(token('radius-sm')),
});
