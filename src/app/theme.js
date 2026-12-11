const validThemes = ['light', 'dark', 'auto'];

export function currentTheme() {
  const selected = localStorage.getItem('yem:theme');
  return validThemes.includes(selected) ? selected : 'auto';
}

export function resolvedTheme(theme) {
  if (theme === 'auto') {
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

export function applyTheme(theme) {
  const next = validThemes.includes(theme) ? theme : 'auto';
  document.documentElement.dataset.theme = resolvedTheme(next);
  localStorage.setItem('yem:theme', next);
  return next;
}
