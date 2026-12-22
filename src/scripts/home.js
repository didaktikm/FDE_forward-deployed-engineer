// Главная: адаптивные подписи таблиц, схема трансформации со стрелками потока,
// фон и доступная бизнес-диагностика (WAI-ARIA radiogroup + roving tabindex).
{
  for (const c of document.querySelectorAll('.stack td')) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan || 1;
    c.dataset.l = c.closest('table')?.rows[0]?.cells[i]?.textContent || '';
  }

  const svg = document.getElementById('sv'), box = document.getElementById('sys');
  if (svg && box) {
    const draw = () => {
      const W = box.clientWidth, H = box.clientHeight, b = box.getBoundingClientRect();
      const coreEl = box.querySelector('.core');
      if (!coreEl || !W || !H) return;
      const core = coreEl.getBoundingClientRect();
      const cx = core.left - b.left + core.width / 2, cy = core.top - b.top + core.height / 2, r = core.width / 2;
      const vert = getComputedStyle(box.querySelector('.dg')).gridTemplateColumns.split(' ').length < 3;
      let o = `<defs>
        <radialGradient id="gl"><stop offset="0" stop-color="#f5a524" stop-opacity=".28"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></radialGradient>
        <marker id="arr-in" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1.5 L8 5 L1 8.5" fill="none" stroke="#d2be9c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
        <marker id="arr-out" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1.5 L8 5 L1 8.5" fill="none" stroke="#f5a524" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker>
      </defs><circle cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="url(#gl)"/>`;
      const curve = (x1, y1, x2, y2, c, c2, mk) => {
        const d = vert ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
        return `<path d="${d}" stroke="${c}" stroke-opacity=".55" stroke-width="1.6" fill="none" marker-end="url(#${mk})"/><path class="flow" d="${d}" stroke="${c2}" stroke-width="2" fill="none" stroke-dasharray="4 36"/>`;
      };
      if (vert) {
        const lastLeft = [...box.querySelectorAll('.l .nd')].pop().getBoundingClientRect();
        const rightHead = box.querySelector('.r .ch').getBoundingClientRect();
        o += curve(cx, lastLeft.bottom - b.top + 2, cx, cy - r - 4, '#d2be9c', '#d2be9c', 'arr-in') +
             curve(cx, cy + r + 2, cx, rightHead.top - b.top - 6, '#f5a524', '#ffc766', 'arr-out');
      } else {
        box.querySelectorAll('.l .nd').forEach((n, idx) => {
          const q = n.getBoundingClientRect();
          o += curve(q.right - b.left, q.top - b.top + q.height / 2, cx - r - 3, cy + (idx - 1) * 10, '#d2be9c', '#d2be9c', 'arr-in');
        });
        box.querySelectorAll('.r .nd').forEach((n, idx) => {
          const q = n.getBoundingClientRect();
          o += curve(cx + r + 2, cy + (idx - 1) * 10, q.left - b.left - 3, q.top - b.top + q.height / 2, '#f5a524', '#ffc766', 'arr-out');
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
        'Навести порядок в инфраструктуре, связать системы (1С, CRM, БД) и снизить затраты',
        'Внедрить прикладной ИИ для работы с документами и заявками с учётом 152-ФЗ',
        'Задачи застряли между бизнесом и ИТ — нужен аудит и понятный план',
        'Разработать нестандартный веб-сервис, платформу или инструмент для клиентов',
        'Есть несколько проблем — нужен объективный взгляд архитектора со стороны'
      ],
      n: 'Начинаем с участка, где компания уже сегодня теряет время сотрудников, заявки или переплачивает за инфраструктуру.',
      l: 'Смотреть проекты',
      h: '#cases'
    },
    {
      q: 'На каком этапе эта задача находится сейчас?',
      o: [
        'Свои специалисты или подрядчики есть, но проект буксует без ТЗ и архитектуры',
        'Пробовали решить через интегратора, готовый софт или пилот — результата нет',
        'Пока только идея на будущее, оцениваем варианты',
        'Процесс работает вручную и держится на постоянном контроле руководителей'
      ],
      n: 'Когда штатные специалисты загружены текущей работой, участие внешнего архитектора позволяет сдвинуть проект за несколько недель.',
      l: 'Сравнение подходов',
      h: '#economics'
    },
    {
      q: 'Как устроена ваша ИТ-инфраструктура?',
      o: [
        'Единый контур (свои серверы или облако), доступ к данным есть',
        'Несколько систем (1С, CRM, базы, облака), данные между ними расходятся',
        'Закрытый внутренний контур со строгими требованиями безопасности и 152-ФЗ',
        'Инфраструктура только формируется, основная работа идёт в таблицах и чатах'
      ],
      n: 'Работа с закрытым контуром, локальными серверами и несколькими учётными системами — привычная задача: все данные остаются под вашим контролем.',
      l: 'Форматы работы',
      h: '#scenarios'
    },
    {
      q: 'Оценивали ли уже потери времени или переплату в деньгах?',
      o: [
        'Да, понимаем объём лишних расходов или потерь в рублях',
        'Проблему видим, но точный расчёт ещё не делали',
        'Нет, нужно посчитать вместе на этапе обследования'
      ],
      n: 'Если точного расчёта пока нет — проведём его вместе с вашими специалистами до начала разработки.',
      l: 'Порядок работы',
      h: '#how'
    },
    {
      q: 'Кто со стороны компании будет участвовать в обсуждении?',
      o: [
        'Я сам (собственник / генеральный директор) или ИТ-директор с командой',
        'Операционный директор или руководитель направления',
        'Штатные инженеры или подрядчики, которым нужна архитектура и помощь в разработке',
        'Ответственного внутри компании пока не назначили'
      ],
      n: 'Прямой диалог с руководителем направления и вашими инженерами экономит недели согласований.',
      l: 'Об авторе практики',
      h: '/about/'
    },
    {
      q: 'В какие сроки нужен первый ощутимый результат?',
      o: [
        'В ближайшие 2–4 недели',
        'В этом квартале',
        'В течение полугода',
        'Пока просто изучаю возможности'
      ],
      n: 'Обследование с планом оптимизации или рабочий прототип ключевого узла занимают недели, а не полгода.',
      l: 'Четыре формата работы',
      h: '#scenarios'
    }
  ];

  const formatsByGoal = [
    'Формат Б · Связка систем и порядок в инфраструктуре',
    'Формат В · Закрытый ИИ-инструмент для сотрудников (152-ФЗ)',
    'Формат А · Аудит процессов и ИТ-инфраструктуры',
    'Формат Г · Собственный веб-сервис или платформа под ключ',
    'Формат А · Аудит процессов и ИТ-инфраструктуры (старт без ТЗ)'
  ];

  const A = Array(Q.length).fill(null);
  let step = 0;
  const qb = document.getElementById('qbox');

  if (qb) {
    const prog = k => `<div class="prog" aria-hidden="true">${Q.map((_, i) => `<i class="${i < k ? 'is-done' : i === k ? 'is-active' : ''}"></i>`).join('')}</div>`;

    function show(focusIdx = null) {
      const it = Q[step], a = A[step], activeIdx = a !== null ? a : 0;
      qb.innerHTML =
        `<div class="q-meta"><span class="qn">Вопрос ${step + 1} из ${Q.length}</span><span class="q-badge">Без контактов · 152-ФЗ</span></div>` +
        prog(step) +
        `<h3 id="q-step-h">${it.q}</h3>` +
        `<div class="opts" role="radiogroup" aria-labelledby="q-step-h">${it.o.map((t, i) => `<button type="button" role="radio" aria-checked="${a === i}" tabindex="${i === activeIdx ? '0' : '-1'}" class="opt${a === i ? ' sel' : ''}" data-i="${i}"><kbd>${'АБВГД'[i]}</kbd><span>${t}</span><span class="opt-radio" aria-hidden="true">✓</span></button>`).join('')}</div>` +
        (a !== null ? `<div class="note" role="status">${it.n} <a href="${it.h}">${it.l}</a></div>` : '') +
        `<div class="qnav"><button type="button" class="btn s sm" id="back" ${step ? '' : 'hidden'}>Назад</button><button type="button" class="btn p" id="next" ${a === null ? 'disabled' : ''}>${step === Q.length - 1 ? 'Показать рекомендацию' : 'Дальше'}</button></div>`;
      if (focusIdx !== null) {
        qb.querySelector(`.opt[data-i="${focusIdx}"]`)?.focus();
      }
    }

    function result() {
      const s = [[3, 3, 0, 1][A[1]] ?? 0, [3, 2, 2, 0][A[2]], [3, 1, 0][A[3]], [3, 1, 2, 0][A[4]]];
      const v = Math.round(s.reduce((x, y) => x + y, 0) / 12 * 100);
      const lvl = v >= 67 ? 'Высокая готовность к старту проекта' : v >= 40 ? 'Хорошая основа: начнём с короткого аудита' : 'Рекомендую начать с предварительного обследования';
      const recFormat = formatsByGoal[A[0]] || formatsByGoal[4];
      const adv = [`<strong>Рекомендуемый формат:</strong> ${recFormat}.`];

      if (A[3] !== 0) adv.push('На старте оценим текущие затраты на участок (серверы, лицензии, рабочее время сотрудников и потери на стыках), чтобы опираться на точные цифры.');
      if (A[2] === 1) adv.push('Изучим текущие системы (1С, CRM, базы данных, серверы и облака), определим узкие места и настроим прямой обмен данными с контролем сбоев.');
      else if (A[2] === 2) adv.push('Спроектируем решение под ваш закрытый контур и требования 152-ФЗ — без передачи конфиденциальных данных во внешние сервисы.');
      if (A[1] === 0) adv.push('Обсудим задачу вместе с вашими специалистами: помогу сформулировать архитектуру, разработаю сложную часть и передам систему на штатную поддержку.');
      else if (A[4] === 3) adv.push('До начала работ определим ответственного со стороны бизнеса и контактного специалиста в ИТ-отделе.');
      if (adv.length < 3) adv.push('Работаем поэтапно: сначала обследование и проверка решения на реальных данных, затем запуск и передача документации вашим инженерам.');

      qb.innerHTML =
        prog(Q.length) +
        `<div class="lvl"><div class="ring" style="--v:${v}"><span>${v}</span></div><div><p class="qn">Индекс готовности задачи</p><h3 style="margin:4px 0 0">${lvl}</h3></div></div>` +
        `<ol class="adv">${adv.slice(0, 3).map(t => `<li>${t}</li>`).join('')}</ol>` +
        `<div class="qnav" style="justify-content:flex-start"><a class="btn p" id="talk" target="_blank" rel="noopener noreferrer">Обсудить с Павлом в Telegram</a><button type="button" class="btn s sm" id="redo">Пройти заново</button></div>` +
        `<p class="qn" style="margin-top:14px">Кнопка откроет личный чат @didaktik с уже собранным текстом ваших ответов — вы сами решаете, отправлять его или дополнить.</p>`;

      const text = [
        'Здравствуйте, Павел! Прошёл диагностику задачи на fdecraft.ru.',
        `Ориентир: ${recFormat} (готовность ${v}/100)`,
        ...Q.map((q, i) => `• ${q.q} ${q.o[A[i]]}`),
        'Хочу коротко обсудить задачу.'
      ].join('\n');

      document.getElementById('talk').href = qb.dataset.contact + '?text=' + encodeURIComponent(text);
      document.getElementById('redo').onclick = () => { A.fill(null); step = 0; show(0); };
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
        if (step < Q.length - 1) { step++; show(A[step] ?? 0); } else result();
      }
      if (e.target.id === 'back' && step > 0) { step--; show(A[step] ?? 0); }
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
