// Согласие на cookie и Яндекс.Метрику. Счётчик загружается только после «Согласен»:
// до этого сайт не обращается к mc.yandex.ru. Выбор хранится в localStorage этого браузера.
// Цели для Метрики (создать в интерфейсе как «JavaScript-событие»): quiz_done, telegram.
(() => {
  const box = document.getElementById('consent');
  const id = box && Number(box.dataset.ym);
  if (!id) return;
  const KEY = 'fde-consent';
  const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const put = (v) => { try { localStorage.setItem(KEY, v); } catch {} };
  let on = false;

  function load() {
    if (on) return;
    on = true;
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(id, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }
  // Цели: вызывают home.js и обработчик ниже; без согласия ничего не делают.
  window.fdeGoal = (name) => { if (on && window.ym) window.ym(id, 'reachGoal', name); };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="https://t.me/"]');
    if (a) window.fdeGoal('telegram');
  });

  const show = (v, focus) => { box.hidden = !v; if (v && focus) box.querySelector('button').focus({ preventScroll: true }); };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-choice]');
    if (!b) return;
    const yes = b.dataset.choice === 'yes';
    const was = get();
    put(yes ? 'granted' : 'denied');
    show(false);
    if (yes) load();
    else if (was === 'granted') {
      // Отзыв согласия: стираем cookie Метрики и перезагружаем страницу без счётчика.
      document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ym|^yandexuid|^yabs|^i$/.test(n))
        .forEach((n) => { document.cookie = `${n}=; Max-Age=0; path=/`; document.cookie = `${n}=; Max-Age=0; path=/; domain=.${location.hostname}`; });
      location.reload();
    }
  });
  document.querySelectorAll('[data-consent-open]').forEach((b) => {
    b.hidden = false;
    b.addEventListener('click', () => show(true, true));
  });

  const choice = get();
  if (choice === 'granted') load();
  else if (choice !== 'denied') show(true);
})();
