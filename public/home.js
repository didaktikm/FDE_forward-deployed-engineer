// Главная: схема, фон и квиз. Классический скрипт без зависимостей.
{
for(const c of document.querySelectorAll('.stack td')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}
const svg=document.getElementById('sv'),box=document.getElementById('sys');
const draw=()=>{
  const W=box.clientWidth,H=box.clientHeight,b=box.getBoundingClientRect(),core=box.querySelector('.core').getBoundingClientRect();
  const cx=core.left-b.left+core.width/2,cy=core.top-b.top+core.height/2,r=core.width/2;
  const vert=getComputedStyle(box.querySelector('.dg')).gridTemplateColumns.split(' ').length<3;
  let o=`<defs><radialGradient id="gl"><stop offset="0" stop-color="#f5a524" stop-opacity=".32"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="${r*2}" fill="url(#gl)"/>`;
  const curve=(x1,y1,x2,y2,c,c2)=>{const d=vert?`M${x1} ${y1} L${x2} ${y2}`:`M${x1} ${y1} C ${(x1+x2)/2} ${y1}, ${(x1+x2)/2} ${y2}, ${x2} ${y2}`;return `<path d="${d}" stroke="${c}" stroke-opacity=".5" stroke-width="1.5" fill="none"/><path class="flow" d="${d}" stroke="${c2}" stroke-width="2" fill="none" stroke-dasharray="4 36"/>`};
  if(vert){
    const l=[...box.querySelectorAll('.l .nd')].pop().getBoundingClientRect(),rr=box.querySelector('.r .nd').getBoundingClientRect();
    o+=curve(cx,l.bottom-b.top,cx,cy-r,'#cdb894','#cdb894')+curve(cx,cy+r,cx,rr.top-b.top,'#f5a524','#ffc766');
  }else{
    box.querySelectorAll('.l .nd').forEach(n=>{const q=n.getBoundingClientRect();o+=curve(q.right-b.left,q.top-b.top+q.height/2,cx-r,cy,'#cdb894','#cdb894')});
    box.querySelectorAll('.r .nd').forEach(n=>{const q=n.getBoundingClientRect();o+=curve(cx+r,cy,q.left-b.left,q.top-b.top+q.height/2,'#f5a524','#ffc766')});
  }
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=o;
};
const ro=new ResizeObserver(draw);ro.observe(box);
const hero=document.querySelector('.hero'),bg=document.getElementById('bgfx');
const drawBg=()=>{const W=hero.clientWidth,H=hero.clientHeight;const fy=box.offsetTop+box.clientHeight/2,fx=W/2;let o='<defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#cdb894"/><stop offset=".5" stop-color="#f5a524"/><stop offset="1" stop-color="#d9822b"/></linearGradient></defs>';
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const N=W<700?18:36;
  for(let i=0;i<N;i++){const t=i/(N-1),y0=H*(-.1+t*1.2),y1=H*(-.05+rnd()*1.1),sp=(t-.5)*(W<700?40:90);
    o+=`<path d="M-20 ${y0} C ${W*.28} ${y0}, ${fx-W*.18} ${fy+sp}, ${fx} ${fy+sp*.15} S ${W*.78} ${y1}, ${W+20} ${y1}" fill="none" stroke="url(#lg)" stroke-width="${.6+rnd()*.9}" stroke-opacity="${.05+rnd()*.12}"/>`;}
  for(let i=0;i<30;i++){const x=rnd()*W,y=rnd()*H*.7;o+=`<circle cx="${x}" cy="${y}" r="${rnd()*1.4+.4}" fill="${rnd()>.6?'#f5a524':'#cdb894'}" opacity="${.25+rnd()*.4}"/>`}
  bg.setAttribute('viewBox',`0 0 ${W} ${H}`);bg.innerHTML=o;};
const ro2=new ResizeObserver(drawBg);ro2.observe(hero);
const fxDraw=el=>{const W=el.clientWidth,H=el.clientHeight;let o='';el.setAttribute('viewBox',`0 0 ${W} ${H}`);
  if(el.dataset.fx==='contour'){for(let k=0;k<14;k++){let d='';for(let x=0;x<=W+40;x+=40){const y=H*.15+k*H*.06+Math.sin(x/170+k*.5)*22+Math.cos(x/90+k)*8;d+=(x?' L':'M')+x+' '+y.toFixed(1)}o+=`<path d="${d}" fill="none" stroke="#cdb894" stroke-opacity="${.04+k*.006}" stroke-width="1"/>`}}
  else{const cx=W*.72,cy=H*.5;for(let k=1;k<=9;k++)o+=`<circle cx="${cx}" cy="${cy}" r="${k*70}" fill="none" stroke="#f5a524" stroke-opacity="${.14-k*.012}" ${k%3?'stroke-dasharray="2 8"':''}/>`;}
  el.innerHTML=o;};
const ro3=new ResizeObserver(es=>es.forEach(e=>fxDraw(e.target)));document.querySelectorAll('.secfx').forEach(e=>ro3.observe(e));

const Q=[
 {q:'Что хотите внедрить?',o:['Ассистент для сотрудников','Автоматизация процесса','Поиск по документам','ИИ в продукте для клиентов','Пока не знаем'],n:'FDE начинает не с модели, а с одной операции: кто её делает и где теряется время.',l:'Кто такой FDE',h:'/library/role/'},
 {q:'На какой вы стадии?',o:['В работе, нужно масштабировать','Пилот есть, но не идёт в работу','Только идея','Затрудняюсь ответить'],n:'Застрявший пилот самый частый повод звать FDE: демо есть, а в процессах его нет.',l:'От пилота до эксплуатации',h:'/library/practice/'},
 {q:'Где данные для задачи?',o:['В одном месте и доступны','Разбросаны по системам','В закрытом контуре','Не знаем'],n:'В Baidu AI Cloud FDE проводят 50–60% времени у заказчика, чтобы проверить контур данных и безопасность на месте.',l:'Рынок и зарплаты',h:'/library/market/'},
 {q:'Как поймёте, что сработало?',o:['Есть метрика и замер текущего процесса','Есть ожидания без цифр','Пока не думали'],n:'Без замера «до» нельзя доказать пользу. Иногда замер показывает, что хватит скрипта.',l:'Бланк приёмки пилота',h:'/library/practice/'},
 {q:'Кто будет внедрять?',o:['Своя команда с опытом ML/LLM','Разработчики без такого опыта','Подрядчик','Пока некому'],n:'Итог работы FDE в том, что ваша команда сама поддерживает систему после его ухода.',l:'Границы роли FDE',h:'/library/role/'},
 {q:'Когда нужен результат?',o:['В течение месяца','В этом квартале','В этом году','Просто изучаем'],n:'Вакансий FDE в США за январь–июль 2026 года в 26 раз больше, чем за весь 2024-й.',l:'Рынок и зарплаты',h:'/library/market/'}
];
const A=Array(Q.length).fill(null);let step=0,lastScore=0;const qb=document.getElementById('qbox');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prog=k=>`<div class="prog" aria-hidden="true">${Q.map((_,i)=>`<i class="${i<=k?'on':''}"></i>`).join('')}</div>`;
function show(){
  const it=Q[step],a=A[step];
  qb.innerHTML=prog(step)+`<p class="qn">Вопрос ${step+1} из ${Q.length}</p><h3>${it.q}</h3><div class="opts" role="radiogroup" aria-label="${it.q}">${it.o.map((t,i)=>`<button type="button" role="radio" aria-checked="${a===i}" class="opt${a===i?' sel':''}" data-i="${i}"><kbd>${'АБВГД'[i]}</kbd>${t}</button>`).join('')}</div>`+(a!==null?`<p class="note">${it.n} <a href="${it.h}">${it.l} →</a></p>`:'')+`<div class="qnav"><button type="button" class="btn s sm" id="back" ${step?'':'hidden'}>← Назад</button><button type="button" class="btn p" id="next" ${a===null?'disabled style="opacity:.45;cursor:default"':''}>${step===Q.length-1?'Узнать результат':'Дальше →'}</button></div>`;
}
function result(){
  const s=[[3,3,0,1][A[1]]??0,[3,2,2,0][A[2]],[3,1,0][A[3]],[3,1,2,0][A[4]]];
  const v=Math.round(s.reduce((x,y)=>x+y,0)/12*100);lastScore=v;
  const lvl=v>=67?'Проект готов к внедрению':v>=40?'Основа есть, нужно закрыть пробелы':'Начните с подготовки';
  const adv=[];
  if(A[3]!==0)adv.push('Замерьте, сколько стоит задача сейчас: время, ошибки, деньги. Без этого пользу ИИ не доказать.');
  if(A[2]>=1)adv.push(A[2]===2?'Закрытый контур не помеха, но модель и инфраструктуру нужно выбирать под него с первого дня.':'Составьте карту, где лежат нужные данные и кто даёт к ним доступ.');
  if(A[4]>=1)adv.push('Решите заранее, кто будет поддерживать систему после запуска, и включите этих людей в работу.');
  if(A[1]===1)adv.push('Пилот застрял: проверьте, есть ли владелец процесса и критерий, при котором пилот принимают или закрывают.');
  if(adv.length<2)adv.push('Начните с одной операции, а не со всей компании: так эффект видно через недели, а не месяцы.');
  qb.innerHTML=prog(Q.length)+`<div class="lvl"><div class="ring" style="--v:${v}"><span>${v}</span></div><div><p class="qn">Готовность к внедрению</p><h3 style="margin:4px 0 0">${lvl}</h3></div></div><ol class="adv">${adv.slice(0,3).map(t=>`<li>${t}</li>`).join('')}</ol>
  <form id="lead" novalidate><p style="font-weight:600">Хотите обсудить задачу? Оставьте контакт, отвечу в Telegram или на почту.</p>
  <div class="two"><div class="fld"><label for="tg">Telegram</label><input id="tg" name="tg" placeholder="@username" autocomplete="off"></div><div class="fld"><label for="em">или почта</label><input id="em" name="em" type="email" placeholder="name@company.ru" autocomplete="email"></div></div>
  <div class="two"><div class="fld"><label for="nm">Имя, по желанию</label><input id="nm" name="nm" autocomplete="name"></div><div class="fld"><label for="ts">Задача одной фразой, по желанию</label><input id="ts" name="ts" maxlength="200"></div></div>
  <div class="hp" aria-hidden="true"><label for="website">Не заполняйте</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
  <label class="chk"><input type="checkbox" id="ok"> <span>Согласен на обработку персональных данных по <a href="/privacy/" target="_blank" rel="noopener">политике</a></span></label>
  <p class="err" id="er" role="alert"></p>
  <div class="qnav"><button type="button" class="btn s sm" id="redo">Пройти заново</button><button class="btn p" type="submit">Отправить</button></div></form>`;
  document.getElementById('redo').onclick=()=>{A.fill(null);step=0;show()};
  document.getElementById('lead').onsubmit=async e=>{e.preventDefault();const f=e.target,tg=f.tg.value.trim(),em=f.em.value.trim(),er=document.getElementById('er');
    if(!tg&&!em){er.textContent='Укажите Telegram или почту.';return}
    if(tg&&!/^@?[A-Za-z0-9_]{5,32}$/.test(tg)){er.textContent='Telegram: имя пользователя из латинских букв, цифр и _, от 5 символов.';return}
    if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){er.textContent='Проверьте адрес почты.';return}
    if(!document.getElementById('ok').checked){er.textContent='Нужно согласие на обработку персональных данных.';return}
    const btn=f.querySelector('[type=submit]');btn.disabled=true;er.textContent='Отправляю…';
    const payload={answers:A,telegram:tg,email:em,name:f.nm.value.trim(),task:f.ts.value.trim(),score:lastScore,website:f.website.value};
    let ok=false;
    try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),10000);const r=await fetch(qb.dataset.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:ctl.signal});clearTimeout(t);ok=r.ok}catch{}
    if(ok){qb.innerHTML=prog(Q.length)+`<h3>Спасибо, заявка отправлена</h3><p style="color:var(--mute);margin-top:12px">Отвечу на ${esc(tg||em)}. Пока можно почитать <a href="/library/">справочник</a>.</p><div class="qnav"><button type="button" class="btn s sm" id="redo2">Пройти заново</button></div>`;
      document.getElementById('redo2').onclick=()=>{A.fill(null);step=0;show()};return}
    btn.disabled=false;
    const text=['FDE Craft — квиз',...Q.map((q,i)=>`${q.q} ${q.o[A[i]]}`),tg&&`Telegram: ${tg}`,em&&`Почта: ${em}`,f.nm.value.trim()&&`Имя: ${f.nm.value.trim()}`,f.ts.value.trim()&&`Задача: ${f.ts.value.trim()}`].filter(Boolean).join('\n');
    const url=new URL(qb.dataset.contact);url.searchParams.set('text',text);
    er.innerHTML=`Не получилось отправить автоматически. <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Отправить ответы в Telegram</a> — откроется чат с готовым текстом.`;};
}
qb.addEventListener('click',e=>{const o=e.target.closest('.opt');if(o){A[step]=+o.dataset.i;show();qb.querySelector('#next')?.focus();return}
  if(e.target.id==='next'&&A[step]!==null){if(step<Q.length-1){step++;show()}else result()}
  if(e.target.id==='back'&&step>0){step--;show()}});
show();
}
