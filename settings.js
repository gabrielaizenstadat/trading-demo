const MODES = {
  normal: ['🌌', 'רגיל', 'כמו עכשיו'],
  dark: ['🌑', 'חשוך', 'שחור, פשוט, בלי תנועה'],
  hyper: ['🚀', 'היפר', 'רקע חי, ניאון והרבה תנועה'],
  focus: ['🎯', 'ממוקד', 'רק גרפים, בלי הסחות'],
};
const RISKS = { low: ['נמוך', 0.5], mid: ['בינוני', 1], high: ['גבוה', 2] };
const prefs = { mode: 'normal', hidden: [], extra: [], toast: true, ticker: true, buzz: true, risk: 'mid', cap: 10000, two: false, sym2: '' };
try {
  const p = JSON.parse(localStorage.getItem('prefs')) || {};
  for (const k in prefs) if (k in p && typeof p[k] === typeof prefs[k]) prefs[k] = p[k];
} catch (e) {}
if (!MODES[prefs.mode]) prefs.mode = 'normal';
if (!RISKS[prefs.risk]) prefs.risk = 'mid';
const savePrefs = () => { try { localStorage.setItem('prefs', JSON.stringify(prefs)); } catch (e) {} };

const modeStyle = document.createElement('style');
modeStyle.textContent = `
#hyper,#leave{display:none}
.m-dark{--card:#0e0e0e;--text:#d6d6d6;--muted:#8a8a8a;--up:#6fae8c;--down:#c07a84}
.m-dark body,.m-dark .bg{background:#000}
.m-dark .blob{display:none}
.m-dark *{animation:none!important;transition:none!important}
.m-dark main .card,.m-dark .tabs{background:#0e0e0e;border-color:#222;backdrop-filter:none}
.m-dark .pill,.m-dark .subtabs button[aria-pressed=true],.m-dark #toast{background:#2a2a2a!important;box-shadow:none!important}
.m-dark .ico{filter:grayscale(1) brightness(.8)}
.m-dark main details.card[open],.m-dark main details.card[open]>summary{background:#000}
.m-dark svg polyline{stroke-dasharray:none;stroke-dashoffset:0}
.m-hyper #hyper{display:block;position:fixed;inset:0;width:100%;height:100%;z-index:-1}
.m-hyper .blob{display:none}
.m-hyper main .card,.m-hyper .tabs{background:rgba(12,14,38,.72);backdrop-filter:none}
.m-hyper main .card{border-color:#6d7cff88;animation:hyIn .6s cubic-bezier(.2,1.5,.4,1) both,hyGlow 3.5s ease-in-out .6s infinite alternate}
.m-hyper main details.card[open]{background:#0b0e24;animation:none}
.m-hyper .modes button,.m-hyper [data-live]>div{background:#0c0e26d9!important}
.m-hyper main h1{background:linear-gradient(90deg,#4cc9ff,#b66dff,#ff5dc8,#4cc9ff);background-size:300%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:hyFlow 5s linear infinite}
.m-hyper .pill,.m-hyper .subtabs button[aria-pressed=true]{background-image:linear-gradient(90deg,#6d7cff,#ff5dc8,#4cc9ff,#6d7cff);background-size:300%;animation:hyFlow 6s linear infinite}
.m-hyper .tabs button.on .ico{animation:hyJump 1s ease-in-out infinite alternate;filter:drop-shadow(0 0 10px #ff5dc8)}
@keyframes hyIn{from{opacity:0;transform:translateY(40px) rotate(-2deg) scale(.9)}to{opacity:1;transform:none}}
@keyframes hyGlow{to{box-shadow:0 0 22px #b66dff66;border-color:#ff5dc8aa}}
@keyframes hyFlow{to{background-position:300% 0}}
@keyframes hyJump{to{transform:translateY(-6px) scale(1.3)}}
.m-focus .tabs,.m-focus main h1,.m-focus .subtabs,.m-focus #full,.m-focus .blob{display:none}
.m-focus main #chart+p{display:none}
.m-focus main{padding:8px}
.m-focus .bg{background:#05070f}
.m-focus #leave{display:flex;gap:8px;flex:none;padding:4px 8px}
#leave button{flex:1;min-height:42px;border:0;border-radius:99px;background:#ffffff1f;color:var(--text);font-size:14px}
main #chart2{display:none}
.m-focus.two main #chart2{display:flex;flex-direction:column;flex:1;min-height:0;margin-top:8px}
#chart2 select{height:36px;border-radius:12px;border:0;background:#1a2040;color:#fff;padding:0 10px;font-size:14px}
#chart2 div.box{flex:1;min-height:0;border-radius:16px;overflow:hidden}
.opt{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;cursor:pointer}
.opt input{width:26px;height:26px;accent-color:#6d7cff;flex:none}
.modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.modes button{min-height:96px;border-radius:20px;border:2px solid #ffffff22;background:#ffffff0f;color:inherit;font-size:13px;padding:8px}
.modes button[aria-pressed=true]{border-color:#6d7cff;background:#6d7cff33}
.modes b{display:block;font-size:17px;margin:2px 0}
@media(min-width:900px){main>[data-sec]>[data-set]{grid-column:1/-1;max-width:640px;width:100%}.m-focus.two main>[data-sec="גרף"]{flex-direction:column}.m-focus #leave{position:fixed;bottom:16px;left:16px;z-index:9;width:340px;background:#05070fcc;border-radius:99px}.m-focus .disclaimer{display:none}}`;
document.head.append(modeStyle);

const hyper = document.createElement('canvas');
hyper.id = 'hyper';
hyper.setAttribute('aria-hidden', 'true');
document.body.prepend(hyper);
const leave = document.createElement('div');
leave.id = 'leave';
leave.innerHTML = '<button id="leaveBtn">✕ יציאה ממצב ממוקד</button><button id="twoBtn"></button>';
document.querySelector('.tabs').before(leave);

const hy = { candles: [], stars: [], price: 0.5, frame: 0, last: 0 };
function hyperCandle() {
  const open = hy.price;
  hy.price = Math.max(0.2, Math.min(0.8, open + (Math.random() - 0.48) * 0.13));
  return { o: open, c: hy.price, h: Math.max(open, hy.price) + Math.random() * 0.04, l: Math.min(open, hy.price) - Math.random() * 0.04 };
}
function hyperDraw(now) {
  hy.frame = 0;
  if (prefs.mode !== 'hyper') return;
  hy.frame = requestAnimationFrame(hyperDraw);
  if (document.hidden || now - hy.last < 33 || document.querySelector('main.reading')) return;
  hy.last = now;
  const w = hyper.width = innerWidth, h = hyper.height = innerHeight, g = hyper.getContext('2d');
  const gap = 34, need = Math.ceil(w / gap) + 3, t = now / 1000, x0 = (now / 28) % gap;
  if (!hy.stars.length) hy.stars = Array.from({ length: 50 }, () => [Math.random(), Math.random(), Math.random() + 0.3]);
  while (hy.candles.length < need) hy.candles.push(hyperCandle());
  const step = Math.floor(now / 28 / gap);
  if (hy.step !== undefined && step !== hy.step) { hy.candles.push(hyperCandle()); hy.candles.shift(); }
  hy.step = step;
  hy.candles.splice(0, hy.candles.length - need);
  const sky = g.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, `hsl(${235 + Math.sin(t / 4) * 25} 70% 12%)`);
  sky.addColorStop(1, `hsl(${290 + Math.cos(t / 5) * 30} 70% 11%)`);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#6d7cff40';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = -12; i <= 12; i++) { g.moveTo(w / 2 + i * 14, h * 0.62); g.lineTo(w / 2 + i * w * 0.16, h); }
  for (let i = 0; i < 9; i++) { const y = h * 0.62 + h * 0.38 * ((i + (t * 0.6) % 1) / 9) ** 2; g.moveTo(0, y); g.lineTo(w, y); }
  g.stroke();
  g.fillStyle = '#ffffff';
  hy.stars.forEach(([x, y, v]) => { g.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * v + x * 9)); g.fillRect(x * w, ((y - t * v * 0.03) % 1 + 1) % 1 * h, 2 * v + 1, 2 * v + 1); });
  g.globalAlpha = 0.55;
  const Y = v => h * (1 - v);
  hy.candles.forEach((c, i) => {
    const x = i * gap - x0 - gap;
    g.fillStyle = g.strokeStyle = c.c >= c.o ? '#27d980' : '#ff5d73';
    g.beginPath(); g.moveTo(x + 9, Y(c.h)); g.lineTo(x + 9, Y(c.l)); g.stroke();
    g.fillRect(x, Y(Math.max(c.o, c.c)), 18, Math.max(3, Math.abs(c.o - c.c) * h));
  });
  g.globalAlpha = 0.8;
  g.strokeStyle = '#4cc9ff';
  g.lineWidth = 3;
  g.beginPath();
  hy.candles.forEach((c, i) => g.lineTo(i * gap - x0 - gap + 9, Y((c.o + c.c) / 2 + 0.07)));
  g.stroke();
  g.globalAlpha = 1;
}

function applyMode() {
  const root = document.documentElement;
  Object.keys(MODES).forEach(m => root.classList.toggle('m-' + m, m === prefs.mode));
  root.classList.toggle('two', prefs.two);
  document.getElementById('twoBtn').textContent = prefs.two ? 'גרף אחד' : 'שני גרפים';
  if (prefs.mode === 'hyper' && !hy.frame) hy.frame = requestAnimationFrame(hyperDraw);
}

function setMode(m) {
  const was = prefs.mode;
  prefs.mode = m;
  savePrefs();
  applyMode();
  if (m === 'focus') { uiPick.stocks = 'גרף'; show('stocks'); } else show(was === 'focus' ? 'settings' : current);
}

const visible = s => !prefs.hidden.includes(s);
const chartList = () => [...(DATA.stocks.length ? DATA.stocks.map(s => s.sym) : Object.keys(NAMES)).filter(visible), ...prefs.extra];

chartBox = () => {
  const list = chartList();
  if (!list.includes(chartSym)) chartSym = list[0];
  return `<div id="syms" dir="ltr" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px">${list.map(s =>
    `<button class="pill" data-sym="${esc(s)}" style="flex:none;padding:8px 16px;font-size:14px;opacity:${s === chartSym ? 1 : 0.5}">${esc(s.split(':').pop())}</button>`).join('')}</div>
    <div id="chart" dir="ltr" style="height:70vh;min-height:420px;border-radius:20px;overflow:hidden"></div>
    <p style="margin:10px 0 18px"><a id="full" target="_blank" rel="noopener" style="color:#9aa5ff">הגרף מאת TradingView · פתיחה במסך מלא</a></p>
    <div id="chart2" dir="ltr"></div>`;
};

function drawSecond() {
  const wrap = document.getElementById('chart2');
  if (!wrap || prefs.mode !== 'focus' || !prefs.two) { wrap?.replaceChildren(); return; }
  const list = chartList();
  if (!list.includes(prefs.sym2)) prefs.sym2 = list.find(s => s !== chartSym) || list[0];
  wrap.innerHTML = `<select aria-label="מניה בגרף השני">${list.map(s => `<option ${s === prefs.sym2 ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select><div class="box"></div>`;
  wrap.querySelector('select').onchange = e => { prefs.sym2 = e.target.value; savePrefs(); drawSecond(); };
  const box = wrap.querySelector('.box');
  box.innerHTML = '<div class="tradingview-widget-container" style="height:100%"><div class="tradingview-widget-container__widget" style="height:100%"></div></div>';
  const s = document.createElement('script');
  s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  s.async = true;
  s.textContent = JSON.stringify({ autosize: true, symbol: tvSymbol(prefs.sym2), interval: '15', timezone: 'Asia/Jerusalem', theme: 'dark', style: '1', locale: 'he_IL', hide_side_toolbar: true, allow_symbol_change: false });
  s.onerror = () => { box.textContent = 'הגרף לא נטען.'; };
  box.firstChild.append(s);
}
const drawFirst = drawChart;
drawChart = () => { drawFirst(); drawSecond(); };

['stocks', 'news', 'reports', 'predict'].forEach(tab => {
  const view = VIEWS[tab];
  if (!view) return;
  VIEWS[tab] = () => {
    const { stocks, news } = DATA, all = typeof flash === 'undefined' ? null : flash;
    DATA.stocks = stocks.filter(s => visible(s.sym));
    DATA.news = news.filter(n => visible(n.sym));
    if (all) { flash = all.filter(i => !i.sym || visible(i.sym)); if (flashAt >= flash.length) flashAt = 0; }
    try { return view(); } finally { DATA.stocks = stocks; DATA.news = news; if (all) flash = all; }
  };
});

if (typeof toast === 'function') {
  const pop = toast;
  toast = i => {
    if (!prefs.toast || prefs.mode === 'focus' || (i.sym && !visible(i.sym))) return;
    pop(i);
    if (prefs.buzz) navigator.vibrate?.(60);
  };
}
const newsView = VIEWS.news;
VIEWS.news = () => {
  const html = newsView();
  if (prefs.ticker) return html;
  const box = document.createElement('div');
  box.innerHTML = html;
  box.querySelector('#ticker')?.parentElement.remove();
  return box.innerHTML;
};
const learnView = VIEWS.learn;
VIEWS.learn = () => learnView()
  .replace(/(data-calc="cap"[^>]*value=")[^"]*/, `$1${prefs.cap}`)
  .replace(/(data-calc="risk"[^>]*value=")[^"]*/, `$1${RISKS[prefs.risk][1]}`);

const check = (key, label) => `<label class="opt"><span>${label}</span><input type="checkbox" data-pref="${key}" ${prefs[key] ? 'checked' : ''}></label>`;
const riskLine = () => `בכל עסקה בתרגול מסכנים עד <b dir="ltr">$${(prefs.cap * RISKS[prefs.risk][1] / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}</b>.`;

VIEWS.settings = () => {
  const syms = DATA.stocks.length ? DATA.stocks.map(s => s.sym) : Object.keys(NAMES);
  return `<h1>הגדרות</h1>
  <section data-sec="תצוגה"><div data-set class="modes">${Object.entries(MODES).map(([k, [i, n, d]]) =>
    `<button data-mode="${k}" aria-pressed="${prefs.mode === k}"><span style="font-size:28px">${i}</span><b>${n}</b>${d}</button>`).join('')}
    <p class="muted" style="grid-column:1/-1">מצב היפר צורך יותר סוללה. ממצב ממוקד יוצאים בכפתור שלמטה.</p></div></section>
  <section data-sec="מניות"><div data-set class="card"><b>מה להציג</b>
    <div dir="ltr" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 16px">${syms.map(s =>
      `<button class="pill" data-hide="${esc(s)}" aria-pressed="${visible(s)}" style="padding:9px 14px;font-size:14px;opacity:${visible(s) ? 1 : 0.35}">${esc(s)}</button>`).join('')}</div>
    <b>להוסיף לגרף</b>
    <div style="display:flex;gap:8px;margin-top:8px"><input id="addSym" dir="ltr" maxlength="24" autocapitalize="characters" aria-label="סימול להוספה" placeholder="TEVA / BINANCE:BTCUSDT" style="flex:1;min-width:0;padding:10px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"><button class="pill" data-add style="padding:9px 16px;font-size:14px">הוסף</button></div>
    <p id="symMsg" class="down" role="alert" style="font-size:13px"></p>
    <div dir="ltr" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">${prefs.extra.map(s => `<button class="pill" data-drop="${esc(s)}" aria-label="הסר ${esc(s)}" style="padding:8px 12px;font-size:13px">${esc(s)} ✕</button>`).join('')}</div>
    <p class="muted" style="margin-top:8px;font-size:13px">מה שמוסיפים כאן מופיע בגרף בלבד. חדשות וניחושים עובדים על הרשימה שבענן.</p></div></section>
  <section data-sec="התראות"><div data-set class="card">${check('toast', 'מבזק קופץ כשהאפליקציה פתוחה')}${check('buzz', 'רטט קצר עם המבזק')}${check('ticker', 'פס כותרות רץ בחדשות')}
    <p class="muted" style="margin-top:8px;font-size:13px">ההתראה היומית מגיעה דרך ntfy. להשתקה: באפליקציית ntfy, לחיצה על הנושא ואז על הפעמון.</p></div></section>
  <section data-sec="תרגול"><div data-set class="card"><b>רמת סיכון לתרגול</b>
    <div style="display:flex;gap:8px;margin:10px 0">${Object.entries(RISKS).map(([k, [n, r]]) => `<button class="pill" data-risk="${k}" aria-pressed="${prefs.risk === k}" style="flex:1;padding:10px 4px;font-size:14px;opacity:${prefs.risk === k ? 1 : 0.4}">${n}<br>${r}%</button>`).join('')}</div>
    <label class="opt"><span>גודל תיק הדמו בדולרים</span><input id="cap" type="number" inputmode="decimal" min="1" value="${prefs.cap}" style="width:120px;height:44px;padding:8px;border-radius:12px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"></label>
    <p id="riskLine" style="margin-top:8px">${riskLine()}</p>
    <p class="muted" style="margin-top:8px;font-size:13px">המספרים נכנסים לבד למחשבון שבשיעור על גודל עסקה. לתרגול בלבד, לא ייעוץ.</p></div></section>`;
};

const setBox = document.getElementById('screen');
setBox.addEventListener('change', e => {
  const k = e.target.dataset.pref;
  if (k) { prefs[k] = e.target.checked; savePrefs(); }
});
setBox.addEventListener('input', e => {
  if (e.target.id !== 'cap') return;
  const v = parseFloat(e.target.value);
  if (v > 0) { prefs.cap = v; savePrefs(); document.getElementById('riskLine').innerHTML = riskLine(); }
});
setBox.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  const msg = t => { document.getElementById('symMsg').textContent = t; };
  if (d.mode) return setMode(d.mode);
  if (d.risk) prefs.risk = d.risk;
  else if (d.hide) {
    const all = [...setBox.querySelectorAll('[data-hide]')].map(x => x.dataset.hide);
    if (visible(d.hide) && all.filter(visible).length === 1) return msg('חייבת להישאר לפחות מניה אחת.');
    prefs.hidden = visible(d.hide) ? [...prefs.hidden, d.hide] : prefs.hidden.filter(s => s !== d.hide);
  } else if (d.drop) prefs.extra = prefs.extra.filter(s => s !== d.drop);
  else if ('add' in d) {
    const s = document.getElementById('addSym').value.trim().toUpperCase();
    if (!/^[A-Z0-9]+([.:!_-][A-Z0-9.!_-]+)?$/.test(s)) return msg('כתוב סימול באנגלית, למשל TEVA.');
    if (chartList().includes(s)) return msg('הסימול כבר ברשימה.');
    if (prefs.extra.length >= 8) return msg('אפשר להוסיף עד 8.');
    prefs.extra = [...prefs.extra, s];
  } else return;
  savePrefs();
  show('settings');
});
document.getElementById('leaveBtn').onclick = () => setMode('normal');
document.getElementById('twoBtn').onclick = () => { prefs.two = !prefs.two; savePrefs(); applyMode(); drawChart(); };
applyMode();
