export function resolveTheme(choice, systemDark) {
  return choice === 'auto' ? (systemDark ? 'dark' : 'light') : choice;
}

export function readTheme() {
  try {
    const saved = localStorage.getItem('yem-theme');
    return ['light', 'dark', 'auto'].includes(saved) ? saved : 'auto';
  } catch {
    document.documentElement.dataset.themeStorage = 'unavailable';
    return 'auto';
  }
}

export function applyTheme(choice) {
  const valid = ['light', 'dark', 'auto'].includes(choice) ? choice : 'auto';
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.themeChoice = valid;
  document.documentElement.dataset.theme = resolveTheme(valid, dark);
  try {
    localStorage.setItem('yem-theme', valid);
  } catch {
    const status = document.querySelector('[data-status]');
    if (status) status.textContent = 'Theme could not be saved in this browser.';
  }
}

export function watchSystemTheme() {
  const media = matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', () => {
    if (document.documentElement.dataset.themeChoice === 'auto') applyTheme('auto');
  });
}
