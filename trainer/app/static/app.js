// Тренажёр Claude Code: клиент. Без сборки и зависимостей.
(() => {
  'use strict';
  const app = document.getElementById('app');
  const LEVEL_LABEL = { junior: 'Базовый', senior: 'Средний', power: 'Продвинутый' };
  const NAME_KEY = 'trainer_name';
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let meta = null;
  let run = null; // текущая попытка

  // ---------- утилиты ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  function md(text) {
    const out = [];
    const blocks = String(text || '').split(/```/);
    blocks.forEach((block, i) => {
      if (i % 2 === 1) {
        const body = block.replace(/^[a-z]*\n/, '');
        out.push(`<pre><code>${esc(body.replace(/\n$/, ''))}</code></pre>`);
        return;
      }
      block.split(/\n{2,}/).forEach((para) => {
        const lines = para.split('\n').filter((l) => l.trim());
        if (!lines.length) return;
        if (lines.every((l) => /^\s*-\s/.test(l))) {
          out.push('<ul>' + lines.map((l) => `<li>${inline(l.replace(/^\s*-\s/, ''))}</li>`).join('') + '</ul>');
        } else {
          out.push(`<p>${lines.map(inline).join('<br>')}</p>`);
        }
      });
    });
    return `<div class="md">${out.join('')}</div>`;
  }
  async function api(path, body) {
    const opts = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Ошибка ${res.status}`);
    return data;
  }
  const getName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
  const setName = (n) => { try { localStorage.setItem(NAME_KEY, n); } catch {} };
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  function toast(html, kind = '') {
    let host = document.querySelector('.toasts');
    if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.append(host); }
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = html;
    host.append(el);
    setTimeout(() => el.classList.add('is-leaving'), reducedMotion ? 2200 : 1800);
    setTimeout(() => el.remove(), 2600);
  }
  function setNav(view) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  function focusMain() { const m = document.getElementById('main'); if (m) m.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }

  // ---------- профиль навыков ----------
  function gradeBlock(p) {
    const g = p.grade;
    const span = g.next_at ? g.next_at - g.from : 1;
    const into = g.next_at ? p.xp - g.from : span;
    const next = g.next_title ? `до ${esc(g.next_title)}: ${g.next_at - p.xp} XP` : 'максимальный грейд';
    const v = pct(into, span);
    return `
      <div class="grade">
        <div class="ring" style="--v:${v}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="Прогресс до следующего грейда"><span>${v}%</span></div>
        <div class="grade-info">
          <span class="grade-title">${esc(g.title)}</span>
          <span class="grade-meta">${p.xp} XP · ${next}</span>
          <span class="grade-meta">освоено ${p.mastered} из ${p.total}</span>
        </div>
      </div>`;
  }
  function masteryBars(p) {
    return `<div class="bars">${p.topics.map((t) => `
      <div class="bar-row">
        <span>${esc(t.title)} <small class="mastery">${esc(t.level)}</small></span>
        <span class="num">${t.mastered}/${t.total}</span>
        <div class="track"><div class="fill ${t.mastered / t.total < 0.4 ? 'is-low' : ''}" style="width:${pct(t.mastered, t.total)}%"></div></div>
      </div>`).join('')}</div>`;
  }
  function achievementsBlock(p, fresh = new Set()) {
    return `<ul class="achievements">${p.achievements.map((a) => `
      <li class="achievement ${a.earned ? 'is-earned' : ''} ${fresh.has(a.id) ? 'is-new' : ''}" title="${esc(a.description)}">
        <span class="medal" aria-hidden="true"></span>
        <span><strong>${esc(a.title)}</strong><small>${esc(a.description)}</small></span>
        <span class="visually-hidden">${a.earned ? 'получено' : 'не получено'}</span>
      </li>`).join('')}</ul>`;
  }

  // ---------- главная ----------
  async function viewHome() {
    setNav('home');
    const name = getName();
    const levels = ['junior', 'senior', 'power'].filter((l) => meta.levels[l]);
    const mainTopics = meta.topics.filter((t) => !t.optional);
    const total = mainTopics.reduce((s, t) => s + t.questions, 0);
    const expert = meta.topics.filter((t) => t.optional).reduce((s, t) => s + t.questions, 0);
    app.innerHTML = `
      <section class="trainer-hero">
        <div class="wrap">
          <div id="resume"></div>
          <p class="eyebrow">Инженерный практикум FDE Craft · Бесплатно</p>
          <h1>Тренажёр Claude Code: агентная разработка без иллюзий</h1>
          <p class="lead">Практическая проверка для инженеров, тимлидов и архитекторов: от экономии контекста и настройки CLAUDE.md до хуков безопасности, MCP-серверов и метрик код-ревью в команде. Все разборы сверены с официальной документацией Anthropic.</p>
          <ul class="hero-facts">
            <li><strong>${total}</strong> ${plural(total, 'вопрос', 'вопроса', 'вопросов')}</li>
            <li><strong>${mainTopics.length}</strong> ${plural(mainTopics.length, 'тема', 'темы', 'тем')}</li>
            ${expert ? `<li><strong>+${expert}</strong> ${plural(expert, 'задача', 'задачи', 'задач')} для экспертов</li>` : ''}
            <li><strong>5</strong> грейдов: Пользователь → Архитектор</li>
          </ul>
        </div>
      </section>
      <section class="band">
        <div class="wrap setup-grid">
          <form class="panel panel-accent" id="setup" novalidate>
            <h2>Новая попытка</h2>
            <p>Вопросы идут от простых к сложным. Прогресс сохраняется после каждого ответа: можно закрыть и продолжить позже, в том числе с другого устройства под тем же ником.</p>
            <div class="field">
              <label class="field-label" for="name">Уникальный ник</label>
              <input class="text-input" id="name" name="name" maxlength="60" autocomplete="nickname" required value="${esc(name)}" placeholder="например, ivan.petrov.spb" aria-describedby="name-hint" />
              <span class="field-hint" id="name-hint">Прогресс хранится по нику. Под одинаковым ником, например «Иван», двое людей получат общий прогресс, поэтому выберите ник, который вряд ли повторится, и вводите его же на других устройствах.</span>
              <span class="field-warn" id="name-warn" role="status"></span>
            </div>
            <fieldset class="field">
              <legend class="field-label">Режим</legend>
              <div class="mode-cards">
                <label class="chip"><input type="radio" name="mode" value="train" checked><span><strong>Тренировка</strong><em>Разбор сразу после ответа, XP и серии</em></span></label>
                <label class="chip"><input type="radio" name="mode" value="exam"><span><strong>Экзамен</strong><em>Ответы и разбор только в конце</em></span></label>
              </div>
            </fieldset>
            <fieldset class="field">
              <legend class="field-label">Сложность</legend>
              <div class="chips">${levels.map((l) => `<label class="chip"><input type="checkbox" name="level" value="${l}" checked><span>${LEVEL_LABEL[l] || l} <small>${meta.levels[l]}</small></span></label>`).join('')}</div>
            </fieldset>
            <details class="topic-disclosure" id="topic-picker">
              <summary>
                <span>Фильтр по темам и экспертная секция</span>
                <span class="topic-summary-meta" id="topic-count-badge">Все ${meta.topics.filter((t) => !t.optional).length} тем курса</span>
              </summary>
              <div class="topic-drawer-body">
                <span class="field-hint" style="margin:0">Ничего не выбрано — значит, все темы основного курса. <button type="button" class="link-btn" data-act="topics-none">Сбросить</button></span>
                <div class="chips">${meta.topics.filter((t) => !t.optional).map((t) => `<label class="chip"><input type="checkbox" name="topic" value="${t.id}"><span>${esc(t.title)} <small>${t.questions}</small></span></label>`).join('')}</div>
                ${meta.topics.filter((t) => t.optional).map((t) => `
                <div style="padding-top:10px;border-top:1px solid var(--line)">
                  <label class="chip chip-wide"><input type="checkbox" name="topic" value="${t.id}"><span><strong>${esc(t.title)} · ${t.questions}</strong><em>Задачи для программистов и людей с математическим образованием. В обычные попытки не входят; отметьте, чтобы добавить.</em></span></label>
                </div>`).join('')}
              </div>
            </details>
            <fieldset class="field">
              <legend class="field-label">Длина</legend>
              <div class="chips">${[10, 20, 40].map((n, i) => `<label class="chip"><input type="radio" name="count" value="${n}" ${i === 1 ? 'checked' : ''}><span>${n}</span></label>`).join('')}<label class="chip"><input type="radio" name="count" value="200"><span>Все</span></label></div>
            </fieldset>
            <div class="actions">
              <button class="btn btn-primary" type="submit">Начать</button>
              <span class="error" id="setup-error" role="alert"></span>
            </div>
          </form>
          <aside>
            <div class="panel panel-signal" id="profile">
              <h2>Ваш профиль</h2>
              <p>${name ? 'Загружаем…' : 'Введите ник и пройдите первую попытку: здесь появятся грейд, освоенные темы и достижения.'}</p>
            </div>
            <div class="panel">
              <h2>Опыт и 5 грейдов</h2>
              <ul class="side-list">
                <li><span>Вопрос освоен впервые</span><span>+10 XP</span></li>
                <li><span>Повторный верный ответ</span><span>+2 XP</span></li>
                <li><span>Ошибка на освоенном</span><span>снова в работе</span></li>
              </ul>
              <ul class="grade-ladder" aria-label="Лестница грейдов">
                <li><b>0 XP</b><span>Пользователь</span></li>
                <li><b>250 XP</b><span>Практик</span></li>
                <li><b>550 XP</b><span>Специалист</span></li>
                <li><b>850 XP</b><span>Эксперт</span></li>
                <li><b>950 XP</b><span>Архитектор</span></li>
              </ul>
            </div>
          </aside>
        </div>
      </section>`;
    const form = document.getElementById('setup');
    form.name.addEventListener('change', async () => {
      const n = form.name.value.trim();
      const warn = document.getElementById('name-warn');
      warn.textContent = '';
      if (!n || n === getName()) return;
      try {
        const p = await api(`api/profile?name=${encodeURIComponent(n)}`);
        if (p.attempts || p.open_attempt || p.xp) warn.textContent = `Ник «${n}» уже занят: под ним есть прогресс (${p.xp} XP). Если это вы, продолжайте. Если нет, выберите другой ник.`;
      } catch { /* необязательно */ }
    });
    const mainCount = meta.topics.filter((t) => !t.optional).length;
    const syncTopicBadge = () => {
      const checked = form.querySelectorAll('input[name="topic"]:checked').length;
      const badge = document.getElementById('topic-count-badge');
      if (badge) badge.textContent = checked ? `Выбрано тем: ${checked}` : `Все ${mainCount} тем курса`;
    };
    form.addEventListener('change', syncTopicBadge);
    form.querySelector('[data-act="topics-none"]').addEventListener('click', () => { form.querySelectorAll('input[name="topic"]').forEach((i) => { i.checked = false; }); syncTopicBadge(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('setup-error');
      const fd = new FormData(form);
      const n = String(fd.get('name') || '').trim();
      if (!n) { err.textContent = 'Укажите ник: по нему сохраняется прогресс.'; form.name.focus(); return; }
      const lv = fd.getAll('level');
      if (!lv.length) { err.textContent = 'Выберите хотя бы одну сложность.'; return; }
      setName(n);
      try {
        const before = await api(`api/profile?name=${encodeURIComponent(n)}`).catch(() => null);
        const data = await api('api/attempts', { name: n, mode: fd.get('mode'), levels: lv, topics: fd.getAll('topic'), count: Number(fd.get('count')) });
        run = { ...data, index: 0, answers: {}, streak: 0, bestStreak: 0, xp: 0, before, name: n };
        viewQuestion();
      } catch (ex) { err.textContent = ex.message; }
    });
    if (name) {
      try {
        const p = await api(`api/profile?name=${encodeURIComponent(name)}`);
        const box = document.getElementById('profile');
        if (box) box.innerHTML = `<h2>${esc(p.name)}</h2>${gradeBlock(p)}${p.attempts ? masteryBars(p) + achievementsBlock(p) : '<p class="empty">Завершённых попыток пока нет.</p>'}`;
        resumeCard(p);
      } catch { /* профиль не обязателен */ }
    }
  }

  // ---------- вопрос ----------
  function trackStrip() {
    return `<ol class="track-strip" aria-label="Ход попытки">${run.questions.map((q, i) => {
      const a = run.answers[q.id];
      const cls = a === undefined ? (i === run.index ? 'is-current' : '') : (a.is_correct === undefined ? 'is-done' : a.is_correct ? 'is-ok' : 'is-bad');
      return `<li class="${cls}"><span class="visually-hidden">Вопрос ${i + 1}</span></li>`;
    }).join('')}</ol>`;
  }
  function viewQuestion() {
    setNav('home');
    const q = run.questions[run.index];
    const topic = meta.topics.find((t) => t.id === q.topic);
    const n = run.questions.length;
    const isTrain = run.mode === 'train';
    app.innerHTML = `
      <div class="wrap quiz-wrap">
        <div class="quiz-top">
          <span>Вопрос ${run.index + 1} из ${n} · ${isTrain ? 'тренировка' : 'экзамен'}</span>
          ${isTrain ? `<span class="hud"><span class="hud-streak ${run.streak >= 3 ? 'is-hot' : ''}" title="Серия верных ответов">серия ×${run.streak}</span><span class="hud-xp">+${run.xp} XP</span></span>` : ''}
        </div>
        ${trackStrip()}
        <div class="badges">
          <span class="badge">${esc(topic ? topic.title : q.topic)}</span>
          <span class="badge ${q.level === 'power' ? 'is-power' : ''}">${LEVEL_LABEL[q.level] || q.level}</span>
          ${q.id.startsWith('D-') ? '<span class="badge is-docs">по официальной документации</span>' : ''}
        </div>
        <div class="panel quiz-card">
        <h1 class="question-text">${inline(q.text)}</h1>
        <ul class="options">${q.options.map((o, i) => `
          <li><button type="button" class="option" data-key="${o.key}"><span class="key">${i + 1}</span><span>${inline(o.text)}</span><span class="state-pill" aria-hidden="true"></span></button></li>`).join('')}
        </ul>
        <div id="feedback"></div>
        <div class="actions" id="nav-actions"></div>
        </div>
        <p class="kbd-hint">Клавиши: 1–${q.options.length} — ответ, Enter — дальше</p>
      </div>`;
    focusMain();
    app.querySelectorAll('.option').forEach((b) => b.addEventListener('click', () => answer(b.dataset.key)));
  }
  async function answer(key) {
    const q = run.questions[run.index];
    if (run.answers[q.id] && run.mode === 'train') return;
    const buttons = app.querySelectorAll('.option');
    buttons.forEach((b) => { b.disabled = true; });
    let res;
    try {
      res = await api(`api/attempts/${run.attempt_id}/answer`, { question_id: q.id, choice: key });
    } catch (ex) {
      buttons.forEach((b) => { b.disabled = false; });
      document.getElementById('feedback').innerHTML = `<p class="error" role="alert">${esc(ex.message)}</p>`;
      return;
    }
    run.answers[q.id] = { choice: key, is_correct: res.is_correct };
    if (run.mode === 'train') {
      buttons.forEach((b) => {
        const pill = b.querySelector('.state-pill');
        if (b.dataset.key === res.correct) { b.classList.add('is-correct'); if (pill) pill.textContent = '✓ Верно'; }
        else if (b.dataset.key === key) { b.classList.add('is-wrong'); if (pill) pill.textContent = '✕ Ваш выбор'; }
      });
      if (res.is_correct) {
        run.streak += 1; run.bestStreak = Math.max(run.bestStreak, run.streak); run.xp += res.xp_gain;
        const streakNote = run.streak >= 3 && run.streak % 5 === 0 ? ` · серия ×${run.streak}` : '';
        toast(`<span class="medal" aria-hidden="true"></span> Верно · +${res.xp_gain} XP${streakNote}`, 'is-ok');
      } else {
        if (run.streak >= 3) toast(`Серия ×${run.streak} прервана`, 'is-bad');
        run.streak = 0;
      }
      const links = [
        res.docs_url ? `<a href="${esc(res.docs_url)}" target="_blank" rel="noopener">Документация Anthropic ↗</a>` : '',
        res.guide_url ? `<a href="${esc(res.guide_url)}" target="_blank" rel="noopener">Раздел руководства (EN) ↗</a>` : '',
      ].join('');
      document.getElementById('feedback').innerHTML = `
        <div class="feedback ${res.is_correct ? '' : 'is-wrong'}">
          <p class="feedback-title">${res.is_correct ? 'Верно' : 'Неверно'}</p>
          ${md(res.explanation)}
          ${links ? `<div class="refs">${links}</div>` : ''}
        </div>`;
      if (window.matchMedia('(max-width: 700px)').matches) {
        const fb = document.querySelector('#feedback .feedback');
        if (fb) fb.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
      }
      const hud = app.querySelector('.hud');
      if (hud) hud.innerHTML = `<span class="hud-streak ${run.streak >= 3 ? 'is-hot' : ''}" title="Серия верных ответов">серия ×${run.streak}</span><span class="hud-xp">+${run.xp} XP</span>`;
    } else {
      buttons.forEach((b) => { if (b.dataset.key === key) b.classList.add('is-selected'); });
    }
    const strip = app.querySelector('.track-strip');
    if (strip) strip.outerHTML = trackStrip();
    const last = run.index === run.questions.length - 1;
    const nav = document.getElementById('nav-actions');
    nav.innerHTML = `${!last ? '<button class="btn btn-ghost" type="button" id="finish-early">Завершить досрочно…</button>' : '<span></span>'}
      <button class="btn btn-primary" type="button" id="next">${last ? 'Завершить' : 'Дальше'}</button>`;
    document.getElementById('next').addEventListener('click', next);
    const early = document.getElementById('finish-early');
    if (early) early.addEventListener('click', () => {
      const dlg = document.getElementById('early-finish-dialog');
      if (dlg && dlg.showModal) dlg.showModal(); else finish();
    });
    if (run.mode === 'exam' && !reducedMotion) setTimeout(() => { if (run && run.questions[run.index] === q) next(); }, 350);
    else document.getElementById('next').focus();
  }
  function next() {
    if (!run) return;
    if (run.index < run.questions.length - 1) { run.index += 1; viewQuestion(); } else finish();
  }

  // ---------- продолжение незаконченной попытки ----------
  function resumeCard(p) {
    const slot = document.getElementById('resume');
    const o = p && p.open_attempt;
    if (!slot || !o) return;
    slot.innerHTML = `
      <div class="resume-card" role="region" aria-label="Незаконченная попытка">
        <div class="resume-info">
          <span class="resume-label">Незаконченная попытка · ${o.mode === 'exam' ? 'экзамен' : 'тренировка'}</span>
          <strong>Отвечено ${o.answered} из ${o.total}</strong>
          <div class="resume-track" aria-hidden="true"><div style="width:${pct(o.answered, o.total)}%"></div></div>
        </div>
        <button class="btn btn-primary" type="button" id="resume-btn">Продолжить</button>
      </div>`;
    document.getElementById('resume-btn').addEventListener('click', () => resume(o.id, p.name, p));
  }
  async function resume(id, name, before) {
    const btn = document.getElementById('resume-btn');
    if (btn) btn.disabled = true;
    try {
      const data = await api(`api/attempts/${id}`);
      const answers = {};
      let streak = 0, bestStreak = 0;
      data.questions.forEach((q) => {
        const a = data.answers[q.id];
        if (!a) return;
        answers[q.id] = { choice: a.choice, is_correct: a.is_correct };
        if (a.is_correct) { streak += 1; bestStreak = Math.max(bestStreak, streak); } else if (a.is_correct === false) streak = 0;
      });
      const first = data.questions.findIndex((q) => !answers[q.id]);
      run = { ...data, answers, streak, bestStreak, xp: data.xp || 0, before, name, index: first === -1 ? data.questions.length - 1 : first };
      if (first === -1) { finish(); return; }
      viewQuestion();
      toast(`Продолжаем с вопроса ${run.index + 1} из ${run.questions.length}`, 'is-ok');
    } catch (ex) {
      if (btn) btn.disabled = false;
      const slot = document.getElementById('resume');
      if (slot) slot.insertAdjacentHTML('beforeend', `<p class="error" role="alert">${esc(ex.message)}</p>`);
    }
  }

  // ---------- итоги ----------
  async function finish() {
    const r = run;
    if (!r) return;
    run = null;
    let res, after;
    try {
      res = await api(`api/attempts/${r.attempt_id}/finish`, {});
      after = await api(`api/profile?name=${encodeURIComponent(r.name)}`).catch(() => null);
    } catch (ex) {
      app.innerHTML = `<div class="wrap single-page"><p class="error">${esc(ex.message)}</p></div>`;
      return;
    }
    const before = r.before;
    const fresh = new Set();
    if (after && before) after.achievements.forEach((a, i) => { if (a.earned && !before.achievements[i].earned) fresh.add(a.id); });
    const gained = after && before ? after.xp - before.xp : 0;
    const promoted = after && before && after.grade.title !== before.grade.title;
    const wrongFirst = [...res.review].sort((a, b) => Number(a.is_correct) - Number(b.is_correct));
    app.innerHTML = `
      <section class="band">
        <div class="wrap">
          <p class="eyebrow">Итоги · ${res.mode === 'exam' ? 'экзамен' : 'тренировка'}</p>
          <div class="score">
            <span class="score-value">${res.score}/${res.total}</span>
            <span class="score-label">${pct(res.score, res.total)}% верно${gained > 0 ? ` · +${gained} XP` : ''}${r.bestStreak >= 3 ? ` · лучшая серия ×${r.bestStreak}` : ''}</span>
          </div>
          ${promoted ? `<p class="promo"><span class="medal" aria-hidden="true"></span> Новый грейд: <strong>${esc(after.grade.title)}</strong></p>` : ''}
          ${fresh.size ? `<p class="promo">Новые достижения: ${after.achievements.filter((a) => fresh.has(a.id)).map((a) => `<strong>${esc(a.title)}</strong>`).join(', ')}</p>` : ''}
          <div class="setup-grid" style="margin-top:1.5rem">
            <div class="panel">
              <h2>По темам в этой попытке</h2>
              <div class="bars">${res.by_topic.map((t) => `
                <div class="bar-row"><span>${esc(t.topic)}</span><span class="num">${t.ok}/${t.total}</span>
                <div class="track"><div class="fill ${t.ok / t.total < 0.6 ? 'is-low' : ''}" style="width:${pct(t.ok, t.total)}%"></div></div></div>`).join('')}</div>
            </div>
            ${after ? `<div class="panel panel-signal"><h2>${esc(after.name)}</h2>${gradeBlock(after)}${achievementsBlock(after, fresh)}</div>` : ''}
          </div>
          <div class="actions"><a class="btn btn-primary" href="#/">Новая попытка</a><a class="btn btn-secondary" href="#/notes">Открыть конспект</a></div>
        </div>
      </section>
      <section class="band band-tint">
        <div class="wrap">
          <div class="section-head"><div><h2>Разбор</h2><p class="section-sub">Сначала ошибки. У каждого ответа — пояснение и ссылка на первоисточник.</p></div></div>
          <ul class="review">${wrongFirst.map((it) => `
            <li class="review-item ${it.is_correct ? '' : 'is-wrong'}">
              <h3>${inline(it.text)}</h3>
              ${it.is_correct ? '' : `<p class="review-answer"><b>ваш ответ</b>${it.choice_text ? inline(it.choice_text) : 'нет ответа'}</p>`}
              <p class="review-answer"><b>верно</b>${inline(it.correct_text)}</p>
              <details><summary>Пояснение</summary>${md(it.explanation)}
                <div class="refs">${it.docs_url ? `<a href="${esc(it.docs_url)}" target="_blank" rel="noopener">Документация Anthropic ↗</a>` : ''}${it.guide_url ? `<a href="${esc(it.guide_url)}" target="_blank" rel="noopener">Руководство (EN) ↗</a>` : ''}</div>
              </details>
            </li>`).join('')}</ul>
        </div>
      </section>`;
    focusMain();
    if (promoted) toast(`<span class="medal" aria-hidden="true"></span> Грейд ${esc(after.grade.title)}`, 'is-ok');
  }

  // ---------- конспект ----------
  function viewNotes() {
    setNav('notes');
    const total = meta.topics.reduce((s, t) => s + t.notes.length, 0);
    let seq = 0;
    const displayNum = new Map();
    meta.topics.forEach((t) => {
      if (!t.optional) {
        seq += 1;
        displayNum.set(t.id, String(seq).padStart(2, '0'));
      }
    });
    const label = (t) => (t.optional ? 'Спецраздел для экспертов' : `Раздел ${displayNum.get(t.id)}`);
    const toc = (cls) => `<ul class="${cls}">${meta.topics.map((t) => `
      <li><a href="#/notes" data-jump="note-${esc(t.id)}"><span class="toc-num">${t.optional ? '★' : displayNum.get(t.id)}</span><span>${esc(t.title)}</span></a></li>`).join('')}
      <li><a href="#/notes" data-jump="glossary"><span class="toc-num">Aa</span><span>Термины (словарь)</span></a></li></ul>`;
    app.innerHTML = `
      <section class="catalog-header"><div class="wrap">
        <p class="eyebrow">Конспект · Claude Code</p>
        <h1>Главное по 17 темам</h1>
        <p class="lead">Сжатые инженерные тезисы перед проверкой. Подробности — по прямым ссылкам на документацию Anthropic и исходное руководство.</p>
        <ul class="hero-facts"><li><strong>${meta.topics.length}</strong> ${plural(meta.topics.length, 'тема', 'темы', 'тем')}</li><li><strong>${total}</strong> ${plural(total, 'тезис', 'тезиса', 'тезисов')}</li><li><strong>${meta.glossary.length}</strong> ${plural(meta.glossary.length, 'термин', 'термина', 'терминов')} в словаре</li></ul>
      </div></section>
      <div class="wrap notes-layout">
        <nav class="notes-rail" aria-label="Темы конспекта"><p class="rail-title">Темы конспекта</p>${toc('notes-toc')}</nav>
        <div class="notes-body">
          <details class="notes-mobile-toc"><summary>Оглавление конспекта (${meta.topics.length} тем и словарь)</summary>${toc('notes-toc')}</details>
          ${meta.topics.map((t) => `
          <article class="note-topic${t.optional ? ' is-optional' : ''}" id="note-${esc(t.id)}" aria-labelledby="note-${esc(t.id)}-h">
            <p class="note-meta"><span>${label(t)}</span><span>${t.questions} ${plural(t.questions, 'вопрос', 'вопроса', 'вопросов')}</span></p>
            <h2 id="note-${esc(t.id)}-h">${esc(t.title)}</h2>
            <ul class="note-list">${t.notes.map((n) => `<li><span>${inline(n)}</span></li>`).join('')}</ul>
            <div class="note-foot"><a class="btn btn-secondary sm" href="#/" data-topic="${esc(t.id)}">Тренировать тему</a>${t.guide_url ? `<a class="note-ext" href="${esc(t.guide_url)}" target="_blank" rel="noopener">Раздел руководства (EN) ↗</a>` : ''}</div>
          </article>`).join('')}
          <section class="note-topic note-glossary" id="glossary" aria-labelledby="glossary-h">
            <p class="note-meta"><span>Словарь</span><span>${meta.glossary.length} ${plural(meta.glossary.length, 'термин', 'термина', 'терминов')}</span></p>
            <h2 id="glossary-h">Термины</h2>
            <dl class="glossary">${meta.glossary.map((g) => `<div class="glossary-row"><dt>${esc(g.term)}</dt><dd>${inline(g.definition)}</dd></div>`).join('')}</dl>
          </section>
        </div>
      </div>`;
    focusMain();
    app.querySelectorAll('[data-topic]').forEach((a) => a.addEventListener('click', () => { sessionStorage.setItem('trainer_topic', a.dataset.topic); }));
    app.querySelectorAll('[data-jump]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.jump);
      if (!target) return;
      const d = a.closest('details'); if (d) d.open = false;
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }));
    // Подсветка текущей темы в оглавлении
    if ('IntersectionObserver' in window) {
      const links = app.querySelectorAll('.notes-rail [data-jump]');
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          links.forEach((l) => l.classList.toggle('is-active', l.dataset.jump === en.target.id));
        });
      }, { rootMargin: '-90px 0px -65% 0px' });
      app.querySelectorAll('.note-topic').forEach((el) => io.observe(el));
    }
  }

  // ---------- статистика ----------
  async function viewStats() {
    setNav('stats');
    app.innerHTML = '<div class="wrap single-page"><p>Загружаем статистику…</p></div>';
    const s = await api('api/stats');
    const date = (iso) => (iso ? new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' }) : '');
    app.innerHTML = `
      <section class="catalog-header"><div class="wrap">
        <p class="eyebrow">Статистика</p>
        <h1>Где команда ошибается</h1>
        <p class="lead">Сводка по всем завершённым попыткам на этом сервере: слабые темы и вопросы, на которых чаще всего ошибаются.</p>
      </div></section>
      <section class="band"><div class="wrap setup-grid">
        <div class="panel"><h2>Точность по темам</h2>${s.topics.length ? `<div class="bars">${s.topics.map((t) => `
          <div class="bar-row"><span>${esc(t.topic)}</span><span class="num">${t.accuracy}%</span>
          <div class="track"><div class="fill ${t.accuracy < 60 ? 'is-low' : ''}" style="width:${t.accuracy}%"></div></div></div>`).join('')}</div>` : '<p class="empty">Пока нет ответов.</p>'}</div>
        <div class="panel"><h2>Последние попытки</h2>${s.recent.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Имя</th><th>Режим</th><th>Результат</th><th>Когда</th></tr></thead><tbody>${s.recent.map((r) => `
          <tr><td>${esc(r.name)}</td><td>${r.mode === 'exam' ? 'экзамен' : 'тренировка'}</td><td class="num">${r.score}/${r.total}</td><td class="num">${date(r.finished_at)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Пока никто не завершил попытку.</p>'}</div>
      </div></section>
      <section class="band band-tint"><div class="wrap">
        <div class="section-head"><div><h2>Самые трудные вопросы</h2><p class="section-sub">Учитываются вопросы минимум с тремя ответами.</p></div></div>
        ${s.hardest.length ? `<div class="table-scroll"><table class="data-table"><thead><tr><th>Вопрос</th><th>Ответов</th><th>Верно</th></tr></thead><tbody>${s.hardest.map((h) => `
          <tr><td>${inline(h.text)}</td><td class="num">${h.answers}</td><td class="num">${h.accuracy}%</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Данных пока мало.</p>'}
      </div></section>`;
    focusMain();
  }

  // ---------- маршрутизация ----------
  async function route() {
    if (run && location.hash !== '#/quiz') { if (!confirmLeave()) return; }
    const h = location.hash || '#/';
    try {
      if (h === '#/notes') viewNotes();
      else if (h === '#/stats') await viewStats();
      else if (h !== '#/quiz') {
        await viewHome();
        const pre = sessionStorage.getItem('trainer_topic');
        if (pre) {
          sessionStorage.removeItem('trainer_topic');
          const box = app.querySelector(`input[name="topic"][value="${CSS.escape(pre)}"]`);
          if (box) {
            box.checked = true;
            const det = box.closest('details');
            if (det) det.open = true;
            box.dispatchEvent(new Event('change', { bubbles: true }));
            box.scrollIntoView({ block: 'center' });
          }
        }
      }
    } catch (ex) {
      app.innerHTML = `<div class="wrap single-page"><p class="error" role="alert">${esc(ex.message)}</p></div>`;
    }
  }
  function confirmLeave() { run = null; return true; } // незавершённая попытка остаётся в базе без итога

  document.addEventListener('keydown', (e) => {
    if (!run || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const n = Number(e.key);
    const opts = app.querySelectorAll('.option');
    if (n >= 1 && n <= opts.length && !opts[n - 1].disabled) { e.preventDefault(); opts[n - 1].click(); }
    else if (e.key === 'Enter') { const b = document.getElementById('next'); if (b && document.activeElement !== b) { e.preventDefault(); b.click(); } }
  });

  const dlg = document.getElementById('early-finish-dialog');
  if (dlg) {
    document.getElementById('dlg-cancel')?.addEventListener('click', () => dlg.close());
    document.getElementById('dlg-confirm')?.addEventListener('click', () => { dlg.close(); finish(); });
  }
  window.addEventListener('hashchange', route);
  (async () => {
    try { meta = await api('api/meta'); } catch (ex) {
      app.innerHTML = `<div class="wrap single-page"><p class="error" role="alert">Не удалось загрузить тренажёр: ${esc(ex.message)}</p></div>`;
      return;
    }
    route();
  })();
})();
