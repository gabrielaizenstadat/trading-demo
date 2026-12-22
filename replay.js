const SIM = { bars: [], at: 0, pos: null, trades: [], stop: 4, timer: null, cash: 10000, done: false, stats: '' };
const SHOW = 60, STEPS = 100, STOPS = [2, 4, 8, 0];
const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += Math.random(); return s - 6; };

function makeMarket(n, flat) {
  const out = [];
  let p = 40 + Math.random() * 200, drift = 0, vol = 0.013, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { drift = flat ? 0 : [0.003, -0.003, 0, 0][Math.floor(Math.random() * 4)]; vol = 0.008 + Math.random() * 0.016; left = 12 + Math.random() * 30; }
    const open = p * Math.exp(Math.random() < 0.04 ? gauss() * 0.045 : gauss() * vol * 0.25);
    let c = open, h = open, l = open;
    for (let k = 0; k < 8; k++) { c *= Math.exp(drift / 8 + gauss() * vol / Math.sqrt(8)); h = Math.max(h, c); l = Math.min(l, c); }
    out.push({ o: open, h, l, c });
    p = c;
  }
  return out;
}
/* long: dir 1, short: dir -1. Exit at the stop, or at the open when price gaps past it. */
function runTrade(bars, start, dir, stopPct, end) {
  const entry = bars[start].c, stop = stopPct ? entry * (1 - dir * stopPct / 100) : null;
  for (let i = start + 1; i <= end; i++) {
    const b = bars[i];
    if (stop != null && dir * (b.o - stop) <= 0) return { exit: b.o, i, hit: true };
    if (stop != null && dir * ((dir > 0 ? b.l : b.h) - stop) <= 0) return { exit: stop, i, hit: true };
  }
  return { exit: bars[end].c, i: end, hit: false };
}
const simPct = (entry, exit, dir) => dir * (exit / entry - 1) * 100;

function newSim() {
  clearInterval(SIM.timer);
  Object.assign(SIM, { bars: makeMarket(SHOW + STEPS), at: SHOW - 1, pos: null, trades: [], timer: null, cash: 10000, done: false, stats: '' });
}
const nowBar = () => SIM.bars[SIM.at];
const openPl = () => SIM.pos ? SIM.pos.dir * (nowBar().c - SIM.pos.entry) * SIM.pos.qty : 0;
function closeSim(exit, why) {
  const t = SIM.pos, pl = t.dir * (exit - t.entry) * t.qty;
  SIM.cash += pl;
  SIM.trades.push({ ...t, exit, end: SIM.at, pl, why });
  SIM.pos = null;
}
function stepSim() {
  if (SIM.done) return;
  SIM.at++;
  const t = SIM.pos, b = nowBar();
  if (t?.stop != null) {
    if (t.dir * (b.o - t.stop) <= 0) closeSim(b.o, 'gap');
    else if (t.dir * ((t.dir > 0 ? b.l : b.h) - t.stop) <= 0) closeSim(t.stop, 'stop');
  }
  if (SIM.at >= SIM.bars.length - 1) {
    if (SIM.pos) closeSim(nowBar().c, 'end');
    SIM.done = true;
    clearInterval(SIM.timer); SIM.timer = null;
  }
}

function drawSim() {
  const c = document.getElementById('simCanvas');
  if (!c || !c.offsetWidth) return;
  const w = c.offsetWidth, h = c.offsetHeight, k = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d');
  c.width = w * k; c.height = h * k;
  g.scale(k, k);
  const from = Math.max(0, SIM.at - SHOW + 1), bars = SIM.bars.slice(from, SIM.at + 1);
  const marks = SIM.pos ? [SIM.pos.entry, SIM.pos.stop].filter(x => x != null) : [];
  const hi = Math.max(...bars.map(b => b.h), ...marks), lo = Math.min(...bars.map(b => b.l), ...marks), gap = (w - 52) / SHOW;
  const y = v => 10 + (hi - v) / (hi - lo || 1) * (h - 20), x = i => (i - from) * gap;
  g.font = '11px system-ui,sans-serif';
  g.fillStyle = '#98a2c3'; g.strokeStyle = '#ffffff1a';
  for (let i = 0; i <= 3; i++) { const v = lo + (hi - lo) * i / 3; g.beginPath(); g.moveTo(0, y(v)); g.lineTo(w - 50, y(v)); g.stroke(); g.fillText(v.toFixed(1), w - 44, y(v) + 4); }
  bars.forEach((b, n) => {
    const up = b.c >= b.o, cx = x(from + n) + gap / 2, top = y(Math.max(b.o, b.c));
    g.fillStyle = g.strokeStyle = up ? '#27d980' : '#ff5d73';
    g.beginPath(); g.moveTo(cx, y(b.h)); g.lineTo(cx, y(b.l)); g.stroke();
    g.fillRect(cx - gap * 0.35, top, gap * 0.7, Math.max(1.5, Math.abs(y(b.o) - y(b.c))));
  });
  const line = (v, col, t) => { g.setLineDash([5, 4]); g.strokeStyle = col; g.beginPath(); g.moveTo(0, y(v)); g.lineTo(w - 50, y(v)); g.stroke(); g.setLineDash([]); g.fillStyle = col; g.fillText(t, 4, y(v) - 4); };
  if (SIM.pos) { line(SIM.pos.entry, '#cfd6f5', 'כניסה'); if (SIM.pos.stop != null) line(SIM.pos.stop, '#ffb02e', 'סטופ'); }
}

const simName = s => s ? `<span dir="ltr">${s}%</span>` : 'בלי סטופ';
function whatIf(t) {
  const end = Math.min(t.start + 20, SIM.bars.length - 1);
  return `<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:14px"><tr class="muted"><td>סטופ</td><td>תוצאה</td><td>מה קרה</td></tr>${STOPS.map(s => {
    const r = runTrade(SIM.bars, t.start, t.dir, s, end), p = simPct(t.entry, r.exit, t.dir);
    return `<tr><td style="padding:6px 0">${simName(s)}</td><td class="${tone(p)}"><span dir="ltr">${p > 0 ? '+' : ''}${p.toFixed(1)}%</span></td><td>${r.hit ? `נעצרת אחרי ${r.i - t.start} נרות` : `החזקת ${r.i - t.start} נרות`}</td></tr>`;
  }).join('')}</table>`;
}
function manyMarkets() {
  const res = Object.fromEntries(STOPS.map(s => [s, []]));
  for (let i = 0; i < 3000; i++) {
    const m = makeMarket(41, true), dir = i % 2 ? 1 : -1;
    STOPS.forEach(s => { const r = runTrade(m, 20, dir, s, 40); res[s].push(simPct(m[20].c, r.exit, dir)); });
  }
  const f = x => `<span dir="ltr">${x > 0 ? '+' : ''}${x.toFixed(1)}%</span>`;
  SIM.stats = `<table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:14px"><tr class="muted"><td>סטופ</td><td>הצלחות</td><td>ממוצע</td><td>הכי גרוע</td></tr>${STOPS.map(s => { const l = res[s]; return `<tr><td style="padding:6px 0">${simName(s)}</td><td>${Math.round(l.filter(x => x > 0).length / 30)}%</td><td>${f(l.reduce((a, b) => a + b, 0) / l.length)}</td><td class="down">${f(Math.min(...l))}</td></tr>`; }).join('')}</table>
    <p class="muted" style="font-size:13px;margin-top:8px">3,000 כניסות אקראיות בשוק בלי כיוון, 20 נרות כל אחת. הממוצע נשאר קרוב לאפס: הסטופ לא הופך כניסה אקראית לרווחית. הוא מקטין את המכה הגדולה, ובתמורה נעצרים יותר פעמים.</p>`;
}

function simPanel() {
  const t = SIM.pos, pl = openPl(), eq = SIM.cash + pl;
  if (SIM.done) {
    const first = SIM.bars[SHOW - 1].c, hold = (nowBar().c / first - 1) * 100, mine = (SIM.cash / 10000 - 1) * 100;
    return `<div style="text-align:center"><b style="font-size:18px">נגמר! סיימת עם ${money(SIM.cash)}</b>
      <p style="margin:6px 0">אתה: <b class="${tone(mine)}" dir="ltr">${mine > 0 ? '+' : ''}${mine.toFixed(1)}%</b> · מי שרק קנה והחזיק עם כל הסכום: <b class="${tone(hold)}" dir="ltr">${hold > 0 ? '+' : ''}${hold.toFixed(1)}%</b></p>
      <button class="pill" data-sim="new" style="margin-top:4px">שוק חדש</button></div>
      ${SIM.trades.length ? fold(`🤔 מה אם? ${SIM.trades.length} עסקאות`, SIM.trades.map((x, i) => `<b>עסקה ${i + 1}, ${x.dir > 0 ? 'לונג' : 'שורט'}: ${money(x.pl, true)}</b> <span class="muted">${{ stop: 'נעצרת בסטופ', gap: 'קפיצת מחיר מעבר לסטופ', end: 'נגמר הזמן', me: 'סגרת בעצמך' }[x.why]}</span>${whatIf(x)}<br>`).join('') + '<span class="muted">אותה כניסה, החזקה של עד 20 נרות, וסטופ אחר. עסקה אחת לא מוכיחה איזה סטופ טוב יותר.</span>') : '<p class="muted" style="text-align:center;margin-top:8px">לא פתחת אף עסקה. גם לחכות זו החלטה.</p>'}`;
  }
  return `<div style="display:flex;justify-content:space-between;font-size:14px"><span>תיק: <b>${money(eq)}</b></span><span>${t ? `${t.dir > 0 ? 'לונג' : 'שורט'}: <b class="${tone(pl)}">${money(pl, true)}</b>` : 'אין עסקה פתוחה'}</span><span class="muted">${SIM.bars.length - 1 - SIM.at} נרות</span></div>
    <div style="display:flex;gap:8px;margin-top:8px">${t ? '<button class="pill" data-sim="close" style="flex:1">סגור עסקה</button>' : `<button data-sim="long" style="flex:1;min-height:46px;border-radius:18px;border:2px solid #27d980;background:#27d98022;color:inherit;font-size:16px;font-weight:700">📈 קנה</button><button data-sim="short" style="flex:1;min-height:46px;border-radius:18px;border:2px solid #ff5d73;background:#ff5d7322;color:inherit;font-size:16px;font-weight:700">📉 שורט</button>`}</div>
    <div style="display:flex;gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap"><span style="font-size:13px">סטופ:</span>${STOPS.map(s => jBtn(`data-simstop="${s}" ${t ? 'disabled' : ''}`, s ? `<span dir="ltr">${s}%</span>` : 'בלי', s === SIM.stop)).join('')}</div>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="pill" data-sim="step" style="flex:1;padding:10px">נר הבא ←</button>${jBtn('data-sim="play"', SIM.timer ? '⏸ עצור' : '▶ הרץ', SIM.timer)}${jBtn('data-sim="new"', 'חדש')}</div>`;
}
function simRefresh() {
  const p = document.getElementById('simPanel');
  if (!p) { clearInterval(SIM.timer); SIM.timer = null; return; }
  p.innerHTML = simPanel();
  drawSim();
}

document.addEventListener('DOMContentLoaded', () => {
  const stocks = VIEWS.stocks;
  newSim();
  VIEWS.stocks = () => `${stocks()}<section data-sec="סימולטור"><div data-set style="grid-column:1/-1;max-width:820px;width:100%">
    <canvas id="simCanvas" dir="ltr" role="img" aria-label="גרף נרות של שוק מדומה" style="display:block;width:100%;height:clamp(200px,36dvh,380px);border-radius:18px;background:#0b1020cc"></canvas>
    <div id="simPanel" style="margin-top:10px">${simPanel()}</div></div>
    ${fold('🎲 איך זה עובד', `זה שוק מדומה. המחשב ממציא גרף שמתנהג כמו מניה, ואתה מחליט בלי לדעת מה יבוא. אין כאן מניה אמיתית.<br><br>בכל עסקה מסכנים 1% מהתיק, עד לשווי התיק כולו. בלי סטופ, הכמות היא רבע מהתיק.<br><br>לפעמים המחיר קופץ מעבר לסטופ, כמו אחרי חדשה בלילה, וההפסד גדול ממה שתכננת. הצלחה כאן לא אומרת שתצליח בשוק אמיתי.<br><br><button class="pill" data-sim="many" style="padding:10px 18px;font-size:14px">הרץ 3,000 שווקים והשווה סטופים</button><span id="simStats" style="display:block"></span>`)}</section>`;
});
const simBox = document.getElementById('screen');
simBox.addEventListener('click', e => {
  if (e.target.closest('.subtabs')) setTimeout(() => { if (document.getElementById('simCanvas')?.offsetWidth) drawSim(); else if (SIM.timer) { clearInterval(SIM.timer); SIM.timer = null; simRefresh(); } });
  const b = e.target.closest('button');
  if (!b) return;
  const a = b.dataset.sim;
  if (b.dataset.simstop) { SIM.stop = +b.dataset.simstop; return simRefresh(); }
  if (!a) return;
  if (a === 'many') { manyMarkets(); document.getElementById('simStats').innerHTML = SIM.stats; return; }
  if (a === 'new') newSim();
  else if (a === 'step') stepSim();
  else if (a === 'play') {
    if (SIM.timer) { clearInterval(SIM.timer); SIM.timer = null; }
    else SIM.timer = setInterval(() => { if (!document.hidden) { stepSim(); simRefresh(); } }, 700);
  } else if (a === 'close' && SIM.pos) closeSim(nowBar().c, 'me');
  else if ((a === 'long' || a === 'short') && !SIM.pos && !SIM.done) {
    const entry = nowBar().c, dir = a === 'long' ? 1 : -1, stop = SIM.stop ? entry * (1 - dir * SIM.stop / 100) : null;
    const value = SIM.stop ? Math.min(SIM.cash, SIM.cash * 0.01 / (SIM.stop / 100)) : SIM.cash * 0.25;
    SIM.pos = { dir, entry, stop, qty: value / entry, start: SIM.at };
  }
  simRefresh();
  if (SIM.done) uiPaginate('stocks');
});
addEventListener('resize', () => setTimeout(drawSim, 250));
