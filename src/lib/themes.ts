// Colour themes for light and dark mode. The colours themselves live in
// globals.css, selected by the data attributes below on <html>. Both are always
// set; which one applies depends on whether <html> has the `dark` class.
export type ThemeMode = 'light' | 'dark';

export interface ColorTheme {
  value: string;
  label: string;
  // Preview colours: page background and primary
  swatch: [background: string, primary: string];
}

// The first theme of each mode is the default.
export const COLOR_THEMES: Record<ThemeMode, ColorTheme[]> = {
  light: [
    { value: 'clean-white', label: 'Clean white', swatch: ['#ffffff', '#0f172a'] },
    { value: 'latte', label: 'Latte', swatch: ['#eff1f5', '#1e66f5'] },
  ],
  dark: [
    { value: 'clean-black', label: 'Clean black', swatch: ['#020817', '#f8fafc'] },
    { value: 'frappe', label: 'Frappé', swatch: ['#303446', '#8caaee'] },
    { value: 'macchiato', label: 'Macchiato', swatch: ['#24273a', '#8aadf4'] },
    { value: 'mocha', label: 'Mocha', swatch: ['#1e1e2e', '#89b4fa'] },
  ],
};

const ATTRIBUTES: Record<ThemeMode, string> = {
  light: 'data-light-theme',
  dark: 'data-dark-theme',
};

const STORAGE_KEYS: Record<ThemeMode, string> = {
  light: 'offcourselearn:lightTheme',
  dark: 'offcourselearn:darkTheme',
};

export function resolveColorTheme(mode: ThemeMode, value: string | undefined): string {
  const themes = COLOR_THEMES[mode];
  return (themes.find((t) => t.value === value) ?? themes[0]).value;
}

// Applies a theme and remembers it in this browser, so the next page load can
// show it before the user's profile is available (see colorThemeInitScript).
export function applyColorTheme(mode: ThemeMode, value: string) {
  document.documentElement.setAttribute(ATTRIBUTES[mode], value);
  try {
    localStorage.setItem(STORAGE_KEYS[mode], value);
  } catch {
    // Storage unavailable: the theme still applies to this page
  }
}

// Inlined into the page by the root layout; runs before first paint.
export const colorThemeInitScript = `try{${(['light', 'dark'] as const)
  .map(
    (mode) =>
      `var v=localStorage.getItem('${STORAGE_KEYS[mode]}');if(v)document.documentElement.setAttribute('${ATTRIBUTES[mode]}',v);`
  )
  .join('')}}catch(e){}`;
