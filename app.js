'use strict';
(() => {
const B = window.BANK, Q = B.qs, BY = Object.fromEntries(Q.map(q => [q.i, q]));
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LET = ['أ','ب','ج','د'], KEY = 'gpq1';
const blank = {seen:{}, mist:{}, hist:[], ses:null, set:{mode:'train', n:20, u:'', t:'', y:''}};
let S = load(), ses = null, tick = null;

function load(){ try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.ses?.items.some(x => !BY[x.i])) d.ses = null; return d ? {...blank, ...d, set:{...blank.set, ...d.set}} : structuredClone(blank); } catch { return structuredClone(blank); } }
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} $('#mistN').textContent = mistakes().length; }
const mistakes = () => Object.keys(S.mist).filter(i => BY[i]);
const say = t => { $('#live').textContent = t; };

/* ---------- اختيار الأسئلة ---------- */
function shuffle(a){ a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// توزيع متناسب على الموضوعات: كل موضوع يأخذ حصته من أي عدد
function spread(a){
  const g = {}; shuffle(a).forEach(q => (g[q.u] ??= []).push(q));
  return Object.values(g).flatMap(l => { const o = Math.random(); return l.map((q, k) => [(k + o) / l.length, q]); }).sort((x, y) => x[0] - y[0]).map(x => x[1]);
}
function pool(f){ return Q.filter(q => (f.u === '' || q.u === +f.u) && (!f.t || (f.t === 'M') === !!q.o) && (!f.y || q.y)); }
// الأقل ظهوراً أولاً (فلا يتكرر سؤال قبل انتهاء البنك)، ونحو 70% من المحدد في الملف
function choose(list, n){
  const lv = {}; list.forEach(q => (lv[S.seen[q.i] || 0] ??= []).push(q));
  const out = [];
  for (const k of Object.keys(lv).map(Number).sort((a, b) => a - b)){
    const need = n - out.length; if (need <= 0) break;
    const y = spread(lv[k].filter(q => q.y)), o = spread(lv[k].filter(q => !q.y));
    const take = Math.min(need, y.length + o.length);
    const ny = Math.min(y.length, Math.max(Math.round(take * .7), take - o.length));
    out.push(...y.slice(0, ny), ...o.slice(0, take - ny));
  }
  return shuffle(out);
}
function begin(list, mode, kind){
  if (!list.length) return;
  ses = {mode, kind, at:0, ans:{}, sec:0, items:list.map(q => ({i:q.i, o:q.o ? shuffle([0,1,2,3]) : [1,0]}))};
  if (kind === 'test') list.forEach(q => S.seen[q.i] = (S.seen[q.i] || 0) + 1);
  S.ses = ses; save(); history.pushState({v:'quiz'}, ''); quiz();
}
const startNew = () => begin(choose(pool(S.set), S.set.n), S.set.mode, 'test');
// الأسئلة نفسها بترتيب جديد
const again = () => begin(shuffle(ses.items.map(x => BY[x.i])), ses.mode, 'again');
const goM = () => begin(shuffle(mistakes().map(i => BY[i])), 'train', 'mist');
const startMist = () => S.ses ? ask('بدء اختبار الأخطاء يحذف الاختبار غير المكتمل.', 'ابدأ اختبار الأخطاء', goM) : goM();

/* ---------- الإجابة ---------- */
const correctOf = q => q.o ? 0 : q.v;
const isOk = (q, a) => a !== undefined && a === correctOf(q);
const text = (q, a) => q.o ? q.o[a] : (a ? 'صح' : 'خطأ');
function record(q, a){
  if (isOk(q, a)){ if (ses.kind === 'mist') delete S.mist[q.i]; }
  else S.mist[q.i] = a === undefined ? -1 : a;
}

/* ---------- أجزاء مشتركة ---------- */
const tags = q => `<div class="tags"><span>${esc(B.units[q.u].t)}</span>${q.y ? '<span class="y">محدد في الملف</span>' : ''}</div>`;
const src = q => `<p class="small mute">المصدر: صفحة ${q.p} في ملف PDF</p>`;
const stem = q => (q.o ? '' : '<span class="mute">صح أم خطأ: </span>') + esc(q.q);
function options(q, o, a, reveal){
  return `<div class="opts ${q.o ? '' : 'tf'}">` + o.map((x, k) => {
    let c = '', m = '';
    if (reveal){ if (x === correctOf(q)){ c = 'ok'; m = 'الصحيحة'; } else if (x === a){ c = 'no'; m = 'إجابتك'; } }
    else if (x === a) c = 'sel';
    return `<button type="button" class="opt ${c}" data-a="${x}" ${reveal ? 'disabled' : `aria-pressed="${x === a}"`}><span class="l" aria-hidden="true">${q.o ? LET[k] : (x ? '✓' : '✗')}</span><span>${esc(text(q, x))}</span>${m ? `<em>${m}</em>` : ''}</button>`;
  }).join('') + '</div>';
}
function explain(q, a){
  const ok = isOk(q, a);
  return `<div class="exp ${ok ? 'good' : 'bad'}"><b class="r">${ok ? 'إجابة صحيحة' : a === undefined || a < 0 ? 'لم تُجب عن السؤال' : 'إجابة خاطئة'}</b>${ok ? '' : `<p><b>الإجابة الصحيحة:</b> ${esc(text(q, correctOf(q)))}</p>`}<p><b>الشرح من الملف:</b> ${esc(q.e)}</p>${src(q)}</div>`;
}
function show(h){ clearInterval(tick); app.innerHTML = h; window.scrollTo(0, 0); app.focus({preventScroll:true}); }
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function ask(t, y, fn){ $('#dlgT').textContent = t; $('#dlgY').textContent = y; $('#dlgY').onclick = () => { $('#dlg').close(); fn(); }; $('#dlgN').onclick = () => $('#dlg').close(); $('#dlg').showModal(); }

/* ---------- الرئيسية ---------- */
// ورقة إجابة مظللة وقلم
function art(){
  const pick = [2, 0, 3, 1, 2, 0], bub = (r, c) => {
    const x = 330 - c * 62, y = 92 + r * 62, on = pick[r] === c && r < 5;
    return `<circle cx="${x}" cy="${y}" r="21" fill="${on ? '#4b1736' : '#fff'}" stroke="#c4697f" stroke-width="3"/>${on ? '' : `<text x="${x}" y="${y + 7}" text-anchor="middle" font-size="19" font-weight="600" fill="#a8506a">${LET[c]}</text>`}`;
  };
  return `<svg class="art" viewBox="0 0 480 430" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
  <g transform="rotate(-5 240 240)"><path d="M66 40h370v440H66z" fill="#33102a"/><path d="M52 24h370v450H52z" fill="#f8d3d8"/><path d="M52 24h370v8H52z" fill="#fff"/><path d="M52 24h26v450H52z" fill="#eebac3"/>
  ${[0,1,2,3,4,5].map(r => `<text x="396" y="${100 + r * 62}" text-anchor="middle" font-size="21" font-weight="700" fill="#4b1736">${r + 1}</text><path d="M58 ${84 + r * 62}h14v16H58z" fill="#4b1736"/>${[0,1,2,3].map(c => bub(r, c)).join('')}`).join('')}</g>
  <g transform="translate(318 372) rotate(-38)"><path d="M6 14l40-10h130v40H46z" fill="#33102a" opacity=".45"/><path d="M0 0l44-19v38z" fill="#f6dfc0"/><path d="M0 0l15-6.500v13z" fill="#2a0f1f"/><path d="M44-19h126v13H44z" fill="#ffd36b"/><path d="M44-6h126V7H44z" fill="#f3b62b"/><path d="M44 7h126v12H44z" fill="#c98a12"/></g></svg>`;
}
function home(){
  ses = null; const s = S.set, seen = Q.filter(q => S.seen[q.i]).length, m = mistakes().length, h = S.hist;
  const r = (name, v, body) => `<label class="pick"><input type="radio" name="${name}" value="${v}" ${String(s[name]) === String(v) ? 'checked' : ''}><span>${body}</span></label>`;
  const op = (v, t, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`;
  show(`${S.ses ? `<div class="resume"><div class="wrap"><p><b>لديك اختبار لم يكتمل.</b> أجبت عن ${Object.keys(S.ses.ans).length} من ${S.ses.items.length}.</p><div class="row"><button class="btn" id="resume" type="button">أكمل الاختبار</button><button class="btn ghost" id="drop" type="button">احذفه</button></div></div></div>` : ''}
  <div class="hero"><div class="wrap"><div class="say"><h1>اختبار علم النفس العام</h1>
  <p>${Q.length} سؤالاً من المقرر، مع التصحيح والشرح ورقم الصفحة.</p>
  <form class="start" id="cfg">
    <fieldset><legend>طريقة الاختبار</legend><div class="modes">${r('mode','train','تدريب<small>التصحيح بعد كل سؤال</small>')}${r('mode','exam','اختبار نهائي<small>التصحيح بعد الانتهاء</small>')}</div></fieldset>
    <fieldset><legend>عدد الأسئلة</legend><div class="counts">${[20,30,50,100].map(n => r('n', n, n)).join('')}</div></fieldset>
    <button class="btn wide" type="submit">ابدأ الاختبار</button>
    <details class="more" ${s.u !== '' || s.t || s.y ? 'open' : ''}><summary>تخصيص الأسئلة</summary><div class="grid3">
      <label class="f">الموضوع<select name="u">${op('','كل المقرر',s.u)}${B.units.map((u, k) => op(k, u.t, s.u)).join('')}</select></label>
      <label class="f">نوع السؤال<select name="t">${op('','الكل',s.t)}${op('M','اختيار من متعدد',s.t)}${op('B','صح وخطأ',s.t)}</select></label>
      <label class="f">المصدر<select name="y">${op('','كل الملف',s.y)}${op('1','المحدد في الملف',s.y)}</select></label>
    </div></details>
    <p class="small mute" id="note" role="status"></p>
  </form></div>${art()}</div></div>
  <div class="wrap page two">
  <section><h2>موضوعات المقرر</h2>${B.units.map((u, k) => { const l = Q.filter(q => q.u === k), d = l.filter(q => S.seen[q.i]).length; return `<div class="topic"><span>${esc(u.t)}</span><div class="bar" aria-hidden="true"><i style="width:${d / l.length * 100}%"></i></div><b>${d}/${l.length}</b></div>`; }).join('')}</section>
  <section style="margin-top:0"><h2>تقدمك</h2><dl class="stats"><div><dt>سؤالاً مرّ عليك من ${Q.length}</dt><dd>${seen}</dd></div><div><dt>اختبار مكتمل</dt><dd>${h.length}</dd></div>${h.length ? `<div><dt>أفضل نتيجة</dt><dd>${Math.max(...h.map(x => x.p))}%</dd></div>` : ''}</dl>
  ${h.length ? `<table><thead><tr><th>آخر الاختبارات</th><th>النتيجة</th></tr></thead><tbody>${h.slice(0, 5).map(x => `<tr><td>${x.d}، ${x.m === 'exam' ? 'اختبار نهائي' : 'تدريب'}</td><td>${x.c}/${x.n} (${x.p}%)</td></tr>`).join('')}</tbody></table>` : ''}
  ${m ? `<button class="btn ghost" id="goM" type="button" style="margin-block:16px">راجع أخطاءك (${m})</button>` : ''}
  <p class="small mute">يُحفظ تقدمك في هذا المتصفح فقط.</p></section></div>`);
  const f = $('#cfg'), note = () => {
    const k = pool(s).length; let t = '';
    if (k < s.n) t = `المتاح بهذا التخصيص ${k} سؤالاً، وسيشملها الاختبار كلها.`;
    $('#note').textContent = t;
  };
  f.onchange = () => { const d = new FormData(f); Object.assign(s, {mode:d.get('mode'), n:+d.get('n'), u:d.get('u'), t:d.get('t'), y:d.get('y')}); save(); note(); };
  f.onsubmit = e => { e.preventDefault(); S.ses ? ask('بدء اختبار جديد يحذف الاختبار غير المكتمل.', 'ابدأ اختباراً جديداً', startNew) : startNew(); };
  note();
  if (S.ses){ $('#resume').onclick = () => { ses = S.ses; history.pushState({v:'quiz'}, ''); quiz(); }; $('#drop').onclick = () => { S.ses = null; save(); home(); }; }
  if (m) $('#goM').onclick = goMist;
}

/* ---------- الاختبار ---------- */
function quiz(){
  const n = ses.items.length, it = ses.items[ses.at], q = BY[it.i], a = ses.ans[it.i], exam = ses.mode === 'exam', done = !exam && a !== undefined;
  const cnt = Object.keys(ses.ans).length, last = ses.at === n - 1;
  const seg = x => { const v = ses.ans[x.i]; return v === undefined ? '' : exam ? 'd' : isOk(BY[x.i], v) ? 'ok' : 'no'; };
  show(`<div class="wrap narrow page"><div class="row sp"><span class="num">السؤال ${ses.at + 1} من ${n}</span><span class="mute">${ses.kind === 'mist' ? 'مراجعة الأخطاء' : exam ? 'اختبار نهائي' : 'تدريب'}، <span id="clk">${time(ses.sec)}</span></span></div>
  <div class="segs" role="progressbar" aria-label="الأسئلة المجابة" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${cnt}">${ses.items.map((x, k) => `<i class="${seg(x)} ${k === ses.at ? 'cur' : ''}"></i>`).join('')}</div>
  <section class="ask">${tags(q)}<h1 class="q">${stem(q)}</h1>${options(q, it.o, a, done)}${done ? explain(q, a) : ''}
  <div class="row foot">${ses.at ? '<button class="btn ghost" id="prev" type="button">السابق</button>' : ''}
  ${last ? `<button class="btn fwd" id="fin" type="button">${exam ? 'أنهِ الاختبار وصحّحه' : 'اعرض النتيجة'}</button>` : `<button class="btn fwd ${a === undefined ? 'ghost' : ''}" id="next" type="button">${a === undefined ? 'تخطَّ' : 'التالي'}</button>`}</div></section>
  <details class="more"><summary>كل الأسئلة (أجبت عن ${cnt} من ${n})</summary><div class="map">${ses.items.map((x, k) => `<button type="button" data-k="${k}" class="${ses.ans[x.i] !== undefined ? 'd' : ''} ${k === ses.at ? 'cur' : ''}" aria-label="السؤال ${k + 1}${ses.ans[x.i] !== undefined ? '، تمت الإجابة' : ''}">${k + 1}</button>`).join('')}</div>
  ${last ? '' : '<button class="btn ghost" id="fin" type="button">أنهِ الاختبار الآن</button>'}</details></div>`);
  const go = k => { ses.at = k; save(); quiz(); };
  app.querySelectorAll('.opt:not(:disabled)').forEach(b => b.onclick = () => {
    const v = +b.dataset.a, y = window.scrollY; ses.ans[it.i] = v;
    if (!exam){ record(q, v); say(isOk(q, v) ? 'إجابة صحيحة' : 'إجابة خاطئة'); }
    save(); quiz(); window.scrollTo(0, y);
    if (!exam) $('.exp').scrollIntoView({block:'nearest'});
    const nx = $('#next') || $('#fin'); if (!exam) nx.focus({preventScroll:true});
  });
  app.querySelectorAll('.map button').forEach(b => b.onclick = () => go(+b.dataset.k));
  if ($('#prev')) $('#prev').onclick = () => go(ses.at - 1);
  if ($('#next')) $('#next').onclick = () => go(ses.at + 1);
  $('#fin').onclick = () => { const left = n - Object.keys(ses.ans).length; left ? ask(`بقي ${left} من الأسئلة بلا إجابة، وستُحسب خاطئة.`, 'أنهِ الاختبار', finish) : finish(); };
  tick = setInterval(() => { if (document.hidden) return; ses.sec++; $('#clk').textContent = time(ses.sec); if (ses.sec % 5 === 0) save(); }, 1000);
}
function finish(){
  const n = ses.items.length; let c = 0;
  ses.items.forEach(x => { const q = BY[x.i], a = ses.ans[x.i]; if (isOk(q, a)) c++; if (ses.mode === 'exam' || a === undefined) record(q, a); });
  ses.c = c; ses.p = Math.round(c / n * 100);
  if (ses.kind !== 'mist') S.hist = [{d:new Date().toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', {day:'numeric', month:'long'}), m:ses.mode, c, n, p:ses.p}, ...S.hist].slice(0, 50);
  S.ses = null; save(); history.replaceState({v:'result'}, ''); result('no');
}
/* ---------- النتيجة ---------- */
function result(f){
  const n = ses.items.length, {c, p} = ses, w = ses.items.filter(x => !isOk(BY[x.i], ses.ans[x.i])), un = {};
  if (!w.length) f = 'all';
  ses.items.forEach(x => { const q = BY[x.i], u = un[q.u] ??= [0, 0]; u[1]++; if (isOk(q, ses.ans[x.i])) u[0]++; });
  const list = f === 'all' ? ses.items : f === 'ok' ? ses.items.filter(x => !w.includes(x)) : w;
  show(`<div class="result"><div class="wrap narrow"><div class="in"><p class="score">${p}%</p><div><h1>${p >= 90 ? 'ممتاز، إتقان واضح' : p >= 75 ? 'نتيجة جيدة جداً' : p >= 60 ? 'نتيجة جيدة، راجع أخطاءك' : 'تحتاج إلى مراجعة أكثر'}</h1>
  <dl class="stats"><div><dt>الدرجة من ${n}</dt><dd>${c}</dd></div><div><dt>خاطئة</dt><dd>${w.filter(x => ses.ans[x.i] !== undefined).length}</dd></div><div><dt>بلا إجابة</dt><dd>${n - Object.keys(ses.ans).length}</dd></div><div><dt>الوقت</dt><dd>${time(ses.sec)}</dd></div></dl></div></div>
  <div class="row acts">${ses.kind === 'mist' ? '' : '<button class="btn" id="new" type="button">اختبار جديد بأسئلة أخرى</button><button class="btn ghost" id="again" type="button">أعد الاختبار نفسه</button>'}${mistakes().length ? '<button class="btn ghost" id="rm" type="button">اختبرني في أخطائي</button>' : ''}</div></div></div>
  <div class="wrap narrow page"><section><h2>نتيجتك حسب الموضوع</h2>${Object.keys(un).sort((a, b) => a - b).map(k => `<div class="topic"><span>${esc(B.units[k].t)}</span><div class="bar" aria-hidden="true"><i style="width:${un[k][0] / un[k][1] * 100}%"></i></div><b>${un[k][0]}/${un[k][1]}</b></div>`).join('')}</section>
  <section><h2>مراجعة الإجابات</h2><div class="chips"><button type="button" data-f="no" aria-pressed="${f === 'no'}" ${w.length ? '' : 'disabled'}>الخاطئة (${w.length})</button><button type="button" data-f="ok" aria-pressed="${f === 'ok'}" ${c ? '' : 'disabled'}>الصحيحة (${c})</button><button type="button" data-f="all" aria-pressed="${f === 'all'}">الكل (${n})</button></div>
  <ol class="rev">${list.map(x => { const q = BY[x.i], a = ses.ans[x.i]; return `<li class="ask">${tags(q)}<h3 class="q">${ses.items.indexOf(x) + 1}. ${stem(q)}</h3>${options(q, x.o, a, true)}${explain(q, a)}</li>`; }).join('')}</ol></section>
  <button class="btn ghost" id="hm" type="button" style="margin-top:24px">الرئيسية</button></div>`);
  if ($('#new')){ $('#new').onclick = startNew; $('#again').onclick = again; }
  if ($('#rm')) $('#rm').onclick = startMist;
  $('#hm').onclick = goHome;
  app.querySelectorAll('.chips button').forEach(b => b.onclick = () => { const y = scrollY; result(b.dataset.f); scrollTo(0, y); });
}
/* ---------- الأخطاء ---------- */
function mist(){
  const m = mistakes(); ses = null;
  show(`<div class="wrap narrow page"><h1>أخطائي المحفوظة</h1>${m.length ? `<p class="mute">عدد الأسئلة: ${m.length}. يُحذف السؤال من القائمة عندما تجيب عنه إجابة صحيحة في اختبار الأخطاء.</p><div class="row"><button class="btn" id="rm" type="button">اختبرني في أخطائي</button><button class="btn ghost" id="clr" type="button">امسح القائمة</button></div>
  <ul class="rev">${m.map(i => { const q = BY[i], a = S.mist[i]; return `<li class="ask">${tags(q)}<h2 class="q">${stem(q)}</h2>${options(q, q.o ? [0,1,2,3].sort((x, y) => q.o[x] < q.o[y] ? -1 : 1) : [1,0], a, true)}${explain(q, a)}</li>`; }).join('')}</ul>` : '<p>لا توجد أخطاء محفوظة. أي سؤال تخطئ فيه سيظهر هنا مع إجابته وشرحه.</p><button class="btn" id="hm" type="button">ابدأ اختباراً</button>'}</div>`);
  if (m.length){ $('#rm').onclick = startMist; $('#clr').onclick = () => ask('ستُمسح كل الأخطاء المحفوظة ولا يمكن استرجاعها.', 'امسح القائمة', () => { S.mist = {}; save(); mist(); }); }
  else $('#hm').onclick = goHome;
}
function goHome(){ history.pushState({v:'home'}, ''); home(); }
function goMist(){ history.pushState({v:'mist'}, ''); mist(); }
$('#brand').onclick = goHome; $('#navMist').onclick = goMist;
addEventListener('popstate', e => { if ($('#dlg').open) $('#dlg').close(); e.state?.v === 'mist' ? mist() : e.state?.v === 'quiz' && S.ses ? (ses = S.ses, quiz()) : home(); });
addEventListener('pagehide', save);
addEventListener('keydown', e => {
  if (!ses || !$('.foot') || $('.rev') || $('#dlg').open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = '1234'.indexOf(e.key); if (k >= 0) app.querySelectorAll('.opt:not(:disabled)')[k]?.click();
});
history.replaceState({v:'home'}, ''); save(); home();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
