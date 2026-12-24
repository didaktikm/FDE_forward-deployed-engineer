// Главная: адаптивные подписи таблиц, мобильный переключатель сравнения,
// вкладки сценариев, snap-навигация кейсов, схема прямого внедрения и диагностика задачи.
{
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  for (const c of document.querySelectorAll('.stack td')) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan || 1;
    c.dataset.l = c.closest('table')?.rows[0]?.cells[i]?.textContent || '';
  }

  // Мобильный переключатель столбцов таблицы сравнения (#economics)
  const econBar = document.querySelector('[data-econ-bar]');
  const econWrap = document.querySelector('[data-econ-wrap]');
  if (econBar && econWrap) {
    econWrap.dataset.econCmp = 'integrator';
    econBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cmp]');
      if (!btn) return;
      const mode = btn.dataset.cmp;
      econWrap.dataset.econCmp = mode;
      econBar.querySelectorAll('[data-cmp]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  }

  // Мобильные вкладки сценариев (#scenarios): selection-follows-focus + roving tabindex
  const scenTablist = document.querySelector('[data-scen-tablist]');
  const scenPanels = document.querySelector('[data-scen-panels]');
  if (scenTablist && scenPanels) {
    scenPanels.classList.add('has-tabs');
    const tabs = [...scenTablist.querySelectorAll('[role="tab"]')];
    const panels = [...scenPanels.querySelectorAll('[data-scen-panel]')];
    const activateScen = (idx, focus = false) => {
      tabs.forEach((t, i) => {
        const sel = i === idx;
        t.setAttribute('aria-selected', String(sel));
        t.tabIndex = sel ? 0 : -1;
        if (sel && focus) {
          t.focus();
          t.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
      });
      panels.forEach((p, i) => {
        p.dataset.active = String(i === idx);
      });
    };
    scenTablist.addEventListener('click', (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (tab) activateScen(Number(tab.dataset.scenIdx), false);
    });
    scenTablist.addEventListener('keydown', (e) => {
      const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      if (cur < 0) return;
      let nxt = cur;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nxt = (cur + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nxt = (cur - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nxt = 0;
      else if (e.key === 'End') nxt = tabs.length - 1;
      else return;
      e.preventDefault();
      activateScen(nxt, true);
    });
  }

  // Мобильная snap-лента для 3 карточек кейсов (#cases)
  const casesTrack = document.querySelector('[data-cases-track]');
  const casesMarkers = document.querySelector('[data-cases-markers]');
  const casesStatus = document.getElementById('cases-status');
  if (casesTrack && casesMarkers) {
    const slides = [...casesTrack.querySelectorAll('[data-case-slide]')];
    const markers = [...casesMarkers.querySelectorAll('[data-case-target]')];
    let settledIdx = 0;

    const nearestSlide = () => {
      const center = casesTrack.scrollLeft + casesTrack.clientWidth / 2;
      let best = 0, bestDist = Infinity;
      slides.forEach((s, i) => {
        const dist = Math.abs(s.offsetLeft + s.offsetWidth / 2 - center);
        if (dist < bestDist) { bestDist = dist; best = i; }
      });
      return best;
    };

    const syncMarkers = (idx) => {
      markers.forEach((m, i) => m.setAttribute('aria-current', String(i === idx)));
    };

    casesMarkers.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-case-target]');
      if (!btn) return;
      const idx = Number(btn.dataset.caseTarget);
      const slide = slides[idx];
      if (!slide) return;
      syncMarkers(idx);
      casesTrack.scrollTo({
        left: slide.offsetLeft - casesTrack.offsetLeft,
        behavior: reducedMotion ? 'auto' : 'smooth'
      });
    });

    let rafId = 0;
    casesTrack.addEventListener('scroll', () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        syncMarkers(nearestSlide());
      });
    }, { passive: true });

    const onSettle = () => {
      const idx = nearestSlide();
      syncMarkers(idx);
      if (idx !== settledIdx && casesStatus) {
        settledIdx = idx;
        casesStatus.textContent = `Проект ${idx + 1} из ${slides.length}: ${markers[idx]?.textContent?.trim() || ''}`;
      }
    };
    if ('onscrollend' in window) {
      casesTrack.addEventListener('scrollend', onSettle);
    } else {
      let t = 0;
      casesTrack.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(onSettle, 160); }, { passive: true });
    }
  }

  // Потоковая схема прямого внедрения (#sys)
  const svg = document.getElementById('sv'), box = document.getElementById('sys');
  if (svg && box) {
    const draw = () => {
      const W = box.clientWidth, H = box.clientHeight, b = box.getBoundingClientRect();
      const coreEl = box.querySelector('.core');
      if (!coreEl || !W || !H) return;
      const core = coreEl.getBoundingClientRect();
      const cx = core.left - b.left + core.width / 2, cy = core.top - b.top + core.height / 2;
      const rx = core.width / 2, ry = core.height / 2;
      const vert = getComputedStyle(box.querySelector('.dg')).gridTemplateColumns.split(' ').length < 3;
      let o = `<defs>
        <radialGradient id="gl"><stop offset="0" stop-color="#f5a524" stop-opacity=".26"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></radialGradient>
        <marker id="arr-in" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1.5 L8 5 L1 8.5" fill="none" stroke="#d2be9c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
        <marker id="arr-out" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1.5 L8 5 L1 8.5" fill="none" stroke="#f5a524" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
      </defs><circle cx="${cx}" cy="${cy}" r="${Math.max(rx, ry) * 1.75}" fill="url(#gl)"/>`;
      const curve = (x1, y1, x2, y2, c, c2, mk) => {
        const d = vert ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
        return `<path d="${d}" stroke="${c}" stroke-opacity=".55" stroke-width="1.6" fill="none" marker-end="url(#${mk})"/><path class="flow" d="${d}" stroke="${c2}" stroke-width="2" fill="none" stroke-dasharray="4 36"/>`;
      };
      if (vert) {
        const lastLeft = [...box.querySelectorAll('.l .nd')].pop().getBoundingClientRect();
        const rightHead = box.querySelector('.r .ch').getBoundingClientRect();
        o += curve(cx, lastLeft.bottom - b.top + 2, cx, cy - ry - 4, '#d2be9c', '#d2be9c', 'arr-in') +
             curve(cx, cy + ry + 2, cx, rightHead.top - b.top - 6, '#f5a524', '#ffc766', 'arr-out');
      } else {
        box.querySelectorAll('.l .nd').forEach((n, idx) => {
          const q = n.getBoundingClientRect();
          o += curve(q.right - b.left, q.top - b.top + q.height / 2, cx - rx - 3, cy + (idx - 1) * 10, '#d2be9c', '#d2be9c', 'arr-in');
        });
        box.querySelectorAll('.r .nd').forEach((n, idx) => {
          const q = n.getBoundingClientRect();
          o += curve(cx + rx + 2, cy + (idx - 1) * 10, q.left - b.left - 3, q.top - b.top + q.height / 2, '#f5a524', '#ffc766', 'arr-out');
        });
      }
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = o;
    };
    new ResizeObserver(draw).observe(box);
    window.addEventListener('load', draw);
  }

  const hero = document.querySelector('.hero'), bg = document.getElementById('bgfx');
  if (hero && bg) {
    const drawBg = () => {
      const W = hero.clientWidth, H = hero.clientHeight;
      if (!W || !H) return;
      const fx = W * 0.72, fy = H * 0.5;
      let o = '<defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#cdb894"/><stop offset=".5" stop-color="#f5a524"/><stop offset="1" stop-color="#d9822b"/></linearGradient></defs>';
      let seed = 7;
      const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const N = W < 700 ? 14 : 26;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), y0 = H * (-0.1 + t * 1.2), y1 = H * (-0.05 + rnd() * 1.1), sp = (t - 0.5) * (W < 700 ? 36 : 78);
        o += `<path d="M-20 ${y0} C ${W * 0.28} ${y0}, ${fx - W * 0.18} ${fy + sp}, ${fx} ${fy + sp * 0.15} S ${W * 0.78} ${y1}, ${W + 20} ${y1}" fill="none" stroke="url(#lg)" stroke-width="${0.6 + rnd() * 0.8}" stroke-opacity="${0.035 + rnd() * 0.08}"/>`;
      }
      bg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      bg.innerHTML = o;
    };
    new ResizeObserver(drawBg).observe(hero);
  }

  const fxDraw = el => {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    let o = '';
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (el.dataset.fx === 'contour') {
      for (let k = 0; k < 12; k++) {
        let d = '';
        for (let x = 0; x <= W + 40; x += 40) {
          const y = H * 0.15 + k * H * 0.065 + Math.sin(x / 170 + k * 0.5) * 20 + Math.cos(x / 90 + k) * 7;
          d += (x ? ' L' : 'M') + x + ' ' + y.toFixed(1);
        }
        o += `<path d="${d}" fill="none" stroke="#cdb894" stroke-opacity="${0.035 + k * 0.005}" stroke-width="1"/>`;
      }
    } else {
      const cx = W * 0.72, cy = H * 0.5;
      for (let k = 1; k <= 8; k++) {
        o += `<circle cx="${cx}" cy="${cy}" r="${k * 72}" fill="none" stroke="#f5a524" stroke-opacity="${0.12 - k * 0.011}" ${k % 3 ? 'stroke-dasharray="2 8"' : ''}/>`;
      }
    }
    el.innerHTML = o;
  };
  const ro3 = new ResizeObserver(es => es.forEach(e => fxDraw(e.target)));
  document.querySelectorAll('.secfx').forEach(e => ro3.observe(e));

  // Вопросы и варианты строго синхронизированы с relay/main.go.
  const Q = [
    {
      q: 'Какая задача сейчас стоит перед компанией?',
      o: [
        'Навести порядок в инфраструктуре, связать 1С / CRM / БД и снизить затраты',
        'Внедрить закрытый ИИ по документам и заявкам с соблюдением 152-ФЗ',
        'Задачи застряли между бизнесом и ИТ — нужен аудит и трезвый план',
        'Разработать нестандартный веб-сервис, калькулятор или клиентскую платформу',
        'Накопилось несколько узких мест — нужен взгляд архитектора со стороны'
      ],
      n: 'Начинаем с узла, где компания уже сегодня теряет деньги, время сотрудников или клиентские заявки.',
      l: 'Смотреть проекты',
      h: '#cases'
    },
    {
      q: 'В каком состоянии эта задача находится сейчас?',
      o: [
        'Свои специалисты или подрядчики есть, но работа стоит без архитектуры и ТЗ',
        'Пробовали через интегратора, коробочный софт или пилот — рабочего результата нет',
        'Пока идея на будущее — прицениваемся к вариантам решения',
        'Процесс держится на ручных сверках и постоянном контроле руководителей'
      ],
      n: 'Точечное подключение играющего архитектора сдвигает застрявший узел за недели без найма целого отдела.',
      l: 'Сравнение подходов',
      h: '#economics'
    },
    {
      q: 'Как устроен ваш текущий ИТ-контур?',
      o: [
        'Единый контур (свои серверы или облако), доступ к данным открыт',
        'Несколько систем (1С, CRM, базы, облака), цифры между ними расходятся',
        'Закрытый периметр с жёсткими требованиями безопасности и 152-ФЗ',
        'Системный контур только строится, работа идёт в таблицах и мессенджерах'
      ],
      n: 'Локальные серверы, закрытый периметр и связка разнородных баз — штатная среда работы: данные не покидают ваш контур.',
      l: 'Сценарии работы',
      h: '#scenarios'
    },
    {
      q: 'Считали ли уже потери времени или переплату в деньгах?',
      o: [
        'Да, понимаем объём ежемесячных потерь или лишних счетов в рублях',
        'Потери очевидны, но точный расчёт ещё не собирали',
        'Нет, нужно посчитать экономику вместе на обследовании'
      ],
      n: 'Если точной цифры пока нет — соберём фактуру вместе с вашими специалистами до старта разработки.',
      l: 'Порядок работы',
      h: '#how'
    },
    {
      q: 'Кто со стороны компании подключится к обсуждению?',
      o: [
        'Я лично (собственник / CEO) или ИТ-директор с профильной командой',
        'Операционный директор или руководитель бизнес-направления',
        'Штатные инженеры или подрядчики, которым нужна архитектура и сложный код',
        'Владельца задачи внутри компании ещё предстоит определить'
      ],
      n: 'Прямой контакт с владельцем процесса и вашими инженерами экономит недели переписки.',
      l: 'Об авторе',
      h: '/about/'
    },
    {
      q: 'В какой горизонт нужен первый ощутимый результат?',
      o: [
        'В ближайшие 2–4 недели',
        'В текущем квартале',
        'В горизонте полугода',
        'Пока изучаю подходы на будущее'
      ],
      n: 'Ревизия затрат с планом действий или боевой прототип ключевого узла занимают недели, а не полгода.',
      l: 'Форматы работы',
      h: '#scenarios'
    }
  ];

  const formatsByGoal = [
    'Формат Б · Связка систем и снижение ИТ-затрат',
    'Формат В · Закрытый ИИ-инструмент в контуре 152-ФЗ',
    'Формат А · Аудит процессов и ИТ-инфраструктуры',
    'Формат Г · Разработка веб-сервиса или платформы под ключ',
    'Формат А · Аудит процессов и ИТ-инфраструктуры (старт без ТЗ)'
  ];

  const A = Array(Q.length).fill(null);
  let step = 0;
  const qb = document.getElementById('qbox');

  if (qb) {
    const prog = k => `<div class="prog" aria-hidden="true">${Q.map((_, i) => `<i class="${i < k ? 'is-done' : i === k ? 'is-active' : ''}"></i>`).join('')}</div>`;

    function show(focusIdx = null, animate = false) {
      const it = Q[step], a = A[step], activeIdx = a !== null ? a : 0;
      qb.innerHTML =
        `<div class="q-meta"><span class="qn">Вопрос ${step + 1} из ${Q.length}</span></div>` +
        prog(step) +
        `<div class="q-stage${animate && !reducedMotion ? ' is-entering' : ''}">` +
        `<h3 id="q-step-h">${it.q}</h3>` +
        `<div class="opts" role="radiogroup" aria-labelledby="q-step-h">${it.o.map((t, i) => `<button type="button" role="radio" aria-checked="${a === i}" tabindex="${i === activeIdx ? '0' : '-1'}" class="opt${a === i ? ' sel' : ''}" data-i="${i}"><kbd>${'АБВГД'[i]}</kbd><span>${t}</span><span class="opt-radio" aria-hidden="true">✓</span></button>`).join('')}</div>` +
        `</div>` +
        (a !== null ? `<div class="note" role="status">${it.n} <a href="${it.h}">${it.l}</a></div>` : '') +
        `<div class="qnav"><button type="button" class="btn s sm" id="back" ${step ? '' : 'hidden'}>Назад</button><button type="button" class="btn p" id="next" ${a === null ? 'disabled' : ''}>${step === Q.length - 1 ? 'Показать сводку' : 'Дальше'}</button></div>`;
      if (focusIdx !== null) {
        qb.querySelector(`.opt[data-i="${focusIdx}"]`)?.focus();
      }
    }

    function result() {
      const exploring = A[1] === 2 || A[5] === 3;
      const urgentReady = !exploring && A[3] === 0 && A[5] <= 1;
      const summaryHeading = exploring
        ? 'Начнём с 20-минутной сверки вариантов, чтобы не заложить лишнего'
        : urgentReady
          ? 'Можно начинать с предметного разбора живого контура'
          : 'Оптимальный старт — короткая ревизия контура и расчёт экономики';

      const recFormat = formatsByGoal[A[0]] || formatsByGoal[4];
      const adv = [`<strong>Рекомендуемый сценарий:</strong> ${recFormat}.`];

      if (A[3] !== 0) adv.push('На первом шаге оцифруем текущие затраты участка (серверы, лицензии и часы ручных операций), чтобы проверить окупаемость до написания кода.');
      if (A[2] === 1) adv.push('Разберём стыки между 1С, CRM и базами данных, чтобы убрать ручные сверки и настроить контроль сбоев.');
      else if (A[2] === 2) adv.push('Спроектируем архитектуру строго внутри вашего закрытого периметра по 152-ФЗ без выгрузки чувствительных данных наружу.');

      if (A[1] === 0) adv.push('Снимем блокер отсутствия ТЗ: зафиксируем схему решения вместе с вашими специалистами, а самый сложный узел я напишу сам.');
      else if (A[4] === 3) adv.push('На стартовом созвоне определим владельца процесса от бизнеса и контактного инженера внутри штата.');
      if (adv.length < 3) adv.push('Двигаемся короткими этапами: сначала проверка решения на реальной выборке данных, затем промышленный запуск и передача репозитория команде.');

      qb.innerHTML =
        prog(Q.length) +
        `<div class="q-stage${!reducedMotion ? ' is-entering' : ''}">` +
        `<div class="quiz-summary-head"><h3 style="margin:0">${summaryHeading}</h3></div>` +
        `<ol class="adv">${adv.slice(0, 3).map(t => `<li>${t}</li>`).join('')}</ol>` +
        `<div class="qnav" style="justify-content:flex-start"><a class="btn p" id="talk" target="_blank" rel="noopener noreferrer">Переслать сводку Павлу в Telegram ↗</a><button type="button" class="btn s sm" id="redo">Пройти заново</button></div>` +
        `<p class="qn" style="margin-top:14px">Откроется личный чат @fdecraft с готовым текстом ваших ответов — вы сами решаете, отправить его сразу или дополнить своими деталями.</p>` +
        `</div>`;

      const text = [
        'Здравствуйте, Павел! Прошёл диагностику задачи на fdecraft.ru.',
        `Ориентир: ${recFormat}`,
        ...Q.map((q, i) => `• ${q.q} ${q.o[A[i]]}`),
        'Хочу коротко обсудить задачу.'
      ].join('\n');

      document.getElementById('talk').href = qb.dataset.contact + '?text=' + encodeURIComponent(text);
      document.getElementById('redo').onclick = () => { A.fill(null); step = 0; show(0, true); };
      try {
        fetch(qb.dataset.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: A }),
          keepalive: true
        }).catch(() => {});
      } catch {}
    }

    qb.addEventListener('click', e => {
      const o = e.target.closest('.opt');
      if (o) {
        const idx = +o.dataset.i;
        A[step] = idx;
        show(idx);
        return;
      }
      if (e.target.id === 'next' && A[step] !== null) {
        if (step < Q.length - 1) { step++; show(A[step] ?? 0, true); } else result();
      }
      if (e.target.id === 'back' && step > 0) { step--; show(A[step] ?? 0, true); }
    });

    qb.addEventListener('keydown', e => {
      const o = e.target.closest('.opt');
      if (!o) return;
      const len = Q[step].o.length;
      const cur = +o.dataset.i;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        const nxt = (cur + 1) % len;
        A[step] = nxt;
        show(nxt);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const prv = (cur - 1 + len) % len;
        A[step] = prv;
        show(prv);
      } else if (e.key === 'Enter' && A[step] !== null) {
        e.preventDefault();
        qb.querySelector('#next')?.click();
      }
    });

    show();
  }
}
