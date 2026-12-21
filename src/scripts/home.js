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
      q: 'Какая задача сейчас актуальнее всего?',
      o: [
        'Связать 1С, CRM и таблицы без ручного переноса',
        'Убрать рутину сотрудников (прикладной ИИ / автоматизация)',
        'Срезать переплаты за серверы, лицензии и CRM-виджеты',
        'Запустить кастомный веб-продукт, карту или клиентский сервис',
        'Пока не знаю — нужен «слепок бизнеса» и взгляд со стороны'
      ],
      n: 'Начинаем с конкретной операции, где бизнес теряет деньги или скорость уже сегодня.',
      l: 'Смотреть реальные кейсы',
      h: '#cases'
    },
    {
      q: 'Что сейчас происходит на этом участке?',
      o: [
        'Процесс идёт, но тормозит рост и съедает бюджет',
        'Пробовали интеграторов, плагины или ИИ-пилот — не взлетело',
        'Пока только идея на будущее',
        'Всё держится на ручном контроле, хочу навести порядок'
      ],
      n: 'Неудачный пилот или кривая интеграция — самый частый повод позвать инженера прямого внедрения.',
      l: 'Почему буксуют интеграторы',
      h: '#economics'
    },
    {
      q: 'В каких системах живёт основная работа?',
      o: [
        'В одной основной системе, доступ к данным есть',
        'Зоопарк: 1С, Битрикс24 / amoCRM, таблицы и мессенджеры',
        'Закрытый внутренний контур (строгие правила ИБ и 152-ФЗ)',
        'Пока разрозненные файлы и переписки'
      ],
      n: 'Закрытый контур и зоопарк из 1С и CRM — штатная среда работы: решение строится под ваш сервер без слива базы.',
      l: 'Форматы работы',
      h: '#scenarios'
    },
    {
      q: 'Понимаете ли текущий масштаб потерь в цифрах?',
      o: [
        'Да, знаем потери времени, заявок или переплату в рублях',
        'Видим боль, но точный замер ещё не делали',
        'Нет, нужно посчитать вместе на старте'
      ],
      n: 'Если замера ещё нет — снимаем его на первом шаге. Иногда уже замер показывает, что хватит простого скрипта.',
      l: 'Как устроены 5 шагов работы',
      h: '#how'
    },
    {
      q: 'Кто со стороны компании покажет живой процесс?',
      o: [
        'Я сам (собственник / CEO) или наш CTO со своей командой',
        'Операционный директор или руководитель отдела',
        'Внешний подрядчик, которому нужен аудит и порядок',
        'Пока не определили владельца задачи'
      ],
      n: 'Прямой контакт с владельцем процесса экономит недели согласований и сразу бьёт в суть задачи.',
      l: 'Об авторе практики',
      h: '/about/'
    },
    {
      q: 'В каком горизонте нужен ощутимый результат?',
      o: [
        'В ближайшие 2–4 недели',
        'В этом квартале',
        'В течение полугода',
        'Просто изучаю возможности'
      ],
      n: 'Первый рабочий срез или «слепок» с картой экономии собирается за недели, а не за полугодовой проект.',
      l: '4 формата входа',
      h: '#scenarios'
    }
  ];

  const formatsByGoal = [
    'Формат Б · «Соединить несоединяемое» (единый контур без абонентки за виджеты)',
    'Формат В · Прикладной ИИ-инструмент внутри процессов (152-ФЗ)',
    'Формат А · «Слепок бизнеса» и FinOps-ревизия переплат за ИТ',
    'Формат Г · Кастомный веб-сервис или платформа под ключ',
    'Формат А · «Слепок бизнеса» и карта узких мест (быстрый старт без ТЗ)'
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
      const lvl = v >= 67 ? 'Высокая готовность к быстрому запуску' : v >= 40 ? 'Хорошая база: начнём с короткого слепка' : 'Рекомендую начать с экспресс-ревизии процесса';
      const recFormat = formatsByGoal[A[0]] || formatsByGoal[4];
      const adv = [`<strong>Рекомендуемый старт:</strong> ${recFormat}.`];

      if (A[3] !== 0) adv.push('На первом созвоне замерим текущую стоимость операции (время людей, переплаты за подписки и ошибки), чтобы опираться на твёрдые цифры.');
      if (A[2] === 1) adv.push('Составим схему ваших текущих стыков (1С, CRM, таблицы), уберём ручной перенос и поставим мониторинг сбоев.');
      else if (A[2] === 2) adv.push('Сразу заложим архитектуру под ваш закрытый контур и требования 152-ФЗ — без передачи чувствительных данных вовне.');
      if (A[4] === 3) adv.push('До старта определим одного человека внутри компании, кто знает живой процесс со всеми исключениями.');
      if (adv.length < 3) adv.push('Двигаемся короткими этапами: сначала проверка на реальных данных со встроенным стоп-краном, затем запуск в работу команды.');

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
