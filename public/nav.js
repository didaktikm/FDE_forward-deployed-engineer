// Мобильное меню и кнопка «Наверх». Без JS меню на мобильном остаётся как раньше.
(() => {
  const head = document.querySelector('.masthead');
  const btn = head && head.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (btn && nav) {
    btn.hidden = false;
    const set = (open) => {
      head.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      document.documentElement.classList.toggle('nav-open', open);
    };
    btn.addEventListener('click', () => set(!head.classList.contains('open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && head.classList.contains('open')) { set(false); btn.focus(); }
    });
    document.addEventListener('click', (e) => { if (head.classList.contains('open') && !head.contains(e.target)) set(false); });
    matchMedia('(min-width: 981px)').addEventListener('change', (m) => { if (m.matches) set(false); });
  }
  const top = document.querySelector('.to-top');
  if (top) {
    top.hidden = false;
    const tick = () => top.classList.toggle('show', scrollY > innerHeight * 1.2);
    addEventListener('scroll', tick, { passive: true });
    tick();
    top.addEventListener('click', (e) => {
      e.preventDefault();
      const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
      const main = document.getElementById('main');
      if (main) main.focus({ preventScroll: true });
    });
  }
})();
