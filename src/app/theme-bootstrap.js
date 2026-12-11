(() => {
  let choice = 'auto';
  try {
    const saved = localStorage.getItem('yem-theme');
    if (['light', 'dark', 'auto'].includes(saved)) choice = saved;
  } catch {
    document.documentElement.dataset.themeStorage = 'unavailable';
  }
  const dark = choice === 'dark' || (choice === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.themeChoice = choice;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
