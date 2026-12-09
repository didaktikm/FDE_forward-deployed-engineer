(() => {
  const btn = document.querySelector('[data-theme-toggle]');
  if (!btn) return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const getSystem = () => (mq && mq.matches ? 'dark' : 'light');
  const syncUI = (theme) => {
    document.documentElement.dataset.theme = theme;
    const next = theme === 'dark' ? 'светлую' : 'тёмную';
    btn.setAttribute('aria-label', `Переключить на ${next} тему`);
    btn.setAttribute('title', `Переключить на ${next} тему`);
  };
  const applyFromStorage = () => {
    let saved = null;
    try { saved = localStorage.getItem('fdecraft_theme'); } catch {}
    if (saved === 'dark' || saved === 'light') {
      if (meta) meta.content = saved;
      syncUI(saved);
    } else {
      if (meta) meta.content = 'light dark';
      syncUI(getSystem());
    }
  };
  applyFromStorage();
  btn.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const target = current === 'dark' ? 'light' : 'dark';
    const sys = getSystem();
    try {
      if (target === sys) {
        localStorage.removeItem('fdecraft_theme');
        if (meta) meta.content = 'light dark';
      } else {
        localStorage.setItem('fdecraft_theme', target);
        if (meta) meta.content = target;
      }
    } catch {}
    syncUI(target);
  });
  if (mq) {
    mq.addEventListener('change', () => {
      let saved = null;
      try { saved = localStorage.getItem('fdecraft_theme'); } catch {}
      if (!saved) applyFromStorage();
    });
  }
  window.addEventListener('storage', (e) => {
    if (e.key === 'fdecraft_theme') applyFromStorage();
  });
})();
