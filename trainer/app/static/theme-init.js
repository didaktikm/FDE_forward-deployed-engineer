// Та же логика темы, что и на fdecraft.ru: общий ключ localStorage `fdecraft_theme`.
(() => {
  try {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const saved = localStorage.getItem('fdecraft_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || saved === 'light') {
      if (meta) meta.content = saved;
      document.documentElement.dataset.theme = saved;
    } else {
      if (meta) meta.content = 'light dark';
      document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light';
    }
    if (new URLSearchParams(location.search).has('embed')) document.documentElement.dataset.embed = '1';
  } catch {}
})();
