const GUESS = { history: {}, forecast: null, log: [], sym: '', dir: '', n: 5, last: null };
const SPANS = { 1: 'יום מסחר אחד', 5: 'שבוע מסחר', 20: 'חודש מסחר' };
const SPAN_KEYS = { 1: 'd1', 5: 'd5', 20: 'd20' };
let guesses = [];
try { guesses = JSON.parse(localStorage.getItem('guesses')) || []; } catch (e) {}
const saveGuesses = () => {
  try { localStorage.setItem('guesses', JSON.stringify(guesses)); return true; } catch (e) { return false; }
};

function outcome(sym, day, base, n) {
  const days = Object.keys(GUESS.history).filter(d => d > day && GUESS.history[d][sym]).sort();
  if (days.length < n) return { left: n - days.length };
  const close = GUESS.history[days[n - 1]][sym];
  const chg = (close / base - 1) * 100;
  return { done: true, day: days[n - 1], close, chg, void: close === base || Math.abs(chg) > 45, up: close > base };
}

const points = (conf, hit) => Math.round(100 * (1 - 4 * (hit ? 1 - conf / 100 : conf / 100) ** 2));
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const signed = (x, d = 0) => `<span dir="ltr">${x > 0 ? '+' : ''}${x.toFixed(d)}</span>`;
const arrow = up => up ? '<span class="up">▲ עלייה</span>' : '<span class="down">▼ ירידה</span>';

function settled() {
  return guesses.map(g => ({ g, r: outcome(g.sym, g.day, g.base, g.n) }))
    .filter(x => x.r.done && !x.r.void)
    .map(x => ({ ...x, hit: x.g.up === x.r.up, pts: points(x.g.conf, x.g.up === x.r.up) }));
}

function usualRange(sym, price, n) {
  const p = Object.keys(GUESS.history).sort().map(d => GUESS.history[d][sym]).filter(Boolean);
  if (p.length < 16) return '';
  const r = p.slice(1).map((v, i) => Math.log(v / p[i]));
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1)) * Math.sqrt(n);
  return `<p class="muted" style="margin-top:10px">טווח רגיל לפי ${r.length} ימים:
    <span dir="ltr">$${(price * Math.exp(-sd)).toFixed(2)} – $${(price * Math.exp(sd)).toFixed(2)}</span>, ובכשליש מהמקרים יוצאים ממנו.</p>`;
}

const chip = (attr, value, label, on) =>
  `<button class="pill" ${attr}="${esc(value)}" aria-pressed="${on}" style="flex:none;padding:9px 16px;font-size:14px;opacity:${on ? 1 : 0.45}">${label}</button>`;

function formCard() {
  const stocks = DATA.stocks.filter(s => s.day);
  if (!stocks.length) return empty('הניחושים עובדים באפליקציה מ-GitHub, אחרי העדכון הראשון של המחירים.');
  if (!stocks.some(s => s.sym === GUESS.sym)) GUESS.sym = stocks[0].sym;
  const s = stocks.find(x => x.sym === GUESS.sym);
  const open = guesses.some(g => g.sym === s.sym && g.n === GUESS.n && !outcome(g.sym, g.day, g.base, g.n).done);
  return `<div class="card" data-form>
    <div dir="ltr" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:10px">${stocks.map(x => chip('data-gsym', x.sym, esc(x.sym), x.sym === s.sym)).join('')}</div>
    <p>${NAMES[s.sym] || esc(s.sym)}, מחיר התחלה <b dir="ltr">$${s.price}</b></p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${Object.entries(SPANS).map(([n, t]) => chip('data-gspan', n, t, Number(n) === GUESS.n)).join('')}</div>
    ${usualRange(s.sym, s.price, GUESS.n)}
    ${open ? '<p style="margin-top:14px">כבר יש לך ניחוש פתוח על המניה והטווח האלה. אי אפשר לשנות אותו, וככה התוצאות נשארות אמיתיות.</p>' : `
    <div style="display:flex;gap:10px;margin-top:14px">
      ${[['up', '🚀 תעלה', '#27d980'], ['down', '🪂 תרד', '#ff5d73']].map(([d, t, c]) => `<button data-gdir="${d}" aria-pressed="${GUESS.dir === d}" style="flex:1;padding:13px;font-size:18px;font-weight:700;border-radius:20px;color:inherit;border:2px solid ${c};background:${GUESS.dir === d ? c + '55' : 'transparent'}">${t}</button>`).join('')}
    </div>
    <label style="display:block;margin-top:16px">כמה אתה בטוח? <b id="confOut">60%</b>
      <input id="conf" type="range" min="50" max="95" step="5" value="60" style="width:100%;margin-top:8px"></label>
    <p id="stake" class="muted"></p>
    <input id="why" aria-label="למה? משפט אחד" placeholder="למה? משפט אחד" maxlength="140" style="width:100%;margin-top:10px;padding:12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px">
    <button class="pill" data-glock style="width:100%;margin-top:12px">🔒 נעל ניחוש וגלה מה ה-AI חושב</button>
    <p id="gmsg" class="down" role="alert" style="margin-top:8px"></p>`}
  </div>`;
}

function revealCard() {
  const g = GUESS.last;
  if (!g) return '';
  const c = GUESS.forecast?.calls?.[g.sym];
  return `<div class="card" style="border-color:#b66dff"><b>🔮 ננעל: ${esc(g.sym)}, ${SPANS[g.n]}</b>
    <p style="margin-top:8px">אתה: ${arrow(g.up)}, ביטחון ${g.conf}%</p>
    ${g.ai == null ? '<p class="muted">עוד אין תחזית AI למניה הזאת.</p>' : `
    <p>ה-AI: ${g.ai === 50 ? 'חצי חצי, אין לו דעה' : `${arrow(g.ai > 50)}, ביטחון ${Math.max(g.ai, 100 - g.ai)}%`}</p>
    <p style="margin-top:8px"><b>השיקול שלו:</b> ${text(c.why)}</p>
    <p><b>מה נגד:</b> ${text(c.against)}</p>
    <p class="muted" style="margin-top:8px">גם הוא מנחש. כמה הוא צודק באמת? תראה בזירה.</p>`}
    <button class="pill" data-gnew style="margin-top:14px">ניחוש נוסף</button></div>`;
}

function scoreCard(done) {
  if (!done.length) return `<div class="card"><b>🏆 הזירה</b><p style="margin-top:8px">אחרי שהניחוש הראשון ייסגר תראה כאן אם אתה מנצח את ה-AI, את המטבע ואת מי שתמיד אומר "תעלה".</p></div>`;
  const n = done.length, hits = done.filter(x => x.hit).length;
  const total = done.reduce((a, x) => a + x.pts, 0);
  let streak = 0;
  for (const x of [...done].sort((a, b) => b.r.day.localeCompare(a.r.day) || b.g.id - a.g.id)) { if (!x.hit) break; streak++; }
  const level = [[100, '🦉 ותיק'], [30, '🔬 אנליסט'], [10, '🧭 חוקר'], [0, '🐣 טירון']].find(([k]) => n >= k)[1];
  const ai = done.filter(x => x.g.ai != null && x.g.ai !== 50);
  const rows = [['🧠 אתה', hits, n],
    ['🤖 AI', ai.filter(x => (x.g.ai > 50) === x.r.up).length, ai.length],
    ['📈 תמיד "תעלה"', done.filter(x => x.r.up).length, n],
    ['🌊 ממשיך את היום', done.filter(x => x.g.trend === x.r.up).length, n],
    ['🪙 מטבע', done.filter(x => x.g.coin === x.r.up).length, n]]
    .filter(r => r[2]).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
  return `<div class="card"><b>🏆 הזירה</b> <span class="muted">${level}</span>
    <div style="display:flex;justify-content:space-around;text-align:center;margin:14px 0">
      ${[[pct(hits, n) + '%', 'צדקת'], [signed(total), 'נקודות'], [streak, 'רצף נוכחי']].map(([v, t]) => `<div><div style="font-size:28px;font-weight:800">${v}</div><div class="muted">${t}</div></div>`).join('')}</div>
    ${rows.map(([t, a, b]) => `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between"><span>${t}</span><span>${pct(a, b)}% · ${a} מתוך ${b}</span></div>
      <div style="height:8px;border-radius:9px;background:#ffffff1f;overflow:hidden;margin-top:4px"><div style="height:100%;width:${pct(a, b)}%;background:linear-gradient(90deg,#6d7cff,#b66dff)"></div></div></div>`).join('')}
    <p class="muted" style="margin-top:12px">${n < 30 ? `יש רק ${n} תוצאות. עד 30 לפחות, זה יכול להיות סתם מזל.` : 'גם עכשיו, הפרש קטן מהמטבע יכול להיות מזל.'}</p></div>`;
}

function insightCard(done) {
  if (done.length < 5) return '';
  const groups = [[50, 59], [60, 69], [70, 79], [80, 95]].map(([a, b]) => [a, b, done.filter(x => x.g.conf >= a && x.g.conf <= b)]).filter(x => x[2].length);
  const avg = done.reduce((s, x) => s + x.g.conf, 0) / done.length, rate = pct(done.filter(x => x.hit).length, done.length);
  const tip = avg - rate >= 10 ? 'אתה בטוח יותר ממה שאתה צודק. נסה להוריד את אחוז הביטחון.'
    : rate - avg >= 10 ? 'אתה צודק יותר ממה שאתה מאמין.' : 'הביטחון שלך די תואם לתוצאות.';
  const by = {};
  done.forEach(x => { (by[x.g.sym] ||= []).push(x.hit); });
  const syms = Object.entries(by).filter(([, h]) => h.length >= 5).map(([s, h]) => [s, pct(h.filter(Boolean).length, h.length), h.length]).sort((a, b) => b[1] - a[1]);
  return fold('🔎 מה למדנו עליך', `${tip}<br><br>${groups.map(([a, b, l]) =>
    `כשהיית בטוח ${a}% עד ${b}%: צדקת ב-${pct(l.filter(x => x.hit).length, l.length)}% (${l.length} ניחושים)`).join('<br>')}
    ${syms.length ? '<br><br>' + syms.map(([s, p, c]) => `${esc(s)}: ${p}% מתוך ${c}`).join('<br>') : ''}`);
}

function aiCard() {
  const row = n => {
    const l = GUESS.log.filter(x => x.n === n && x.p !== 50).map(x => ({ x, r: outcome(x.sym, x.day, x.base, n) })).filter(y => y.r.done && !y.r.void);
    if (!l.length) return `${SPANS[n]}: עוד אין תוצאות`;
    const hits = l.filter(y => (y.x.p > 50) === y.r.up).length, ups = l.filter(y => y.r.up).length;
    return `${SPANS[n]}: צדק ב-${pct(hits, l.length)}% מתוך ${l.length}. מי שתמיד אומר "תעלה" צדק ב-${pct(ups, l.length)}%`;
  };
  return fold('🤖 כמה ה-AI באמת צודק', `${[1, 5, 20].map(row).join('<br>')}<br><br>נמדד על כל המניות, בכל יום מסחר, גם כשלא ניחשת. מניות נוטות לזוז יחד, לכן צריך הרבה ימים כדי לדעת משהו.`);
}

function listCard() {
  if (!guesses.length) return empty('עוד לא ניחשת. זה הזמן.');
  return [...guesses].reverse().slice(0, 60).map(g => {
    const r = outcome(g.sym, g.day, g.base, g.n);
    const hit = r.done && g.up === r.up;
    const state = !r.done ? `⏳ עוד ${r.left} ימי מסחר` : r.void ? '⚪ בוטל: בלי שינוי, או שינוי חריג כמו פיצול מניה'
      : `${hit ? '🎯 צדקת' : '❌ טעית'} · ${signed(r.chg, 1)}% · ${signed(points(g.conf, hit))} נקודות`;
    return `<div class="card"><b>${esc(g.sym)}</b> ${arrow(g.up)} <span class="muted">${SPANS[g.n]}, ביטחון ${g.conf}%</span>
      <div style="margin-top:6px">${state}</div>
      <div class="muted">מ-<span dir="ltr">$${g.base}</span>${r.done ? ` ל-<span dir="ltr">$${r.close}</span>` : ''}${g.why ? ' · ' + esc(g.why) : ''}</div></div>`;
  }).join('');
}

VIEWS.predict = () => {
  const done = settled();
  return `<h1>ניחושים</h1>
    <section data-sec="ניחוש">${revealCard() || formCard()}</section>
    <section data-sec="הזירה">${scoreCard(done)}</section>
    <section data-sec="שלי">${listCard()}</section>
    <section data-sec="עוד">${insightCard(done)}${aiCard()}` +
    fold('💡 איך זה עובד', `בוחרים מניה, כיוון, טווח וביטחון, ונועלים. התוצאה נקבעת לפי מחיר הסגירה של יום המסחר המתאים, והיא מתעדכנת לבד.<br><br>
      ביטחון של 50% שווה אפס נקודות. בביטחון של 90%, אם צדקת מקבלים 96, ואם טעית מפסידים 224. ככה משתלם להגיד כמה אתה באמת בטוח.<br><br>
      אף אחד לא יודע לחזות את השוק, גם לא AI. זה כלי ללמוד על עצמך, לא סימן לפתוח עסקה.`) +
    fold('💾 גיבוי', `הניחושים נשמרים רק במכשיר הזה.<br><button class="pill" data-gbackup style="margin:12px 0;padding:9px 18px;font-size:14px">העתק גיבוי</button>
      <textarea id="restore" aria-label="גיבוי לשחזור" placeholder="להדבקת גיבוי" style="width:100%;height:70px;border-radius:14px;padding:10px;background:#ffffff14;color:inherit"></textarea>
      <button class="pill" data-grestore style="margin-top:8px;padding:9px 18px;font-size:14px">שחזר</button> <span id="bmsg"></span>`) + '</section>';
};
MOODS.predict = 'mood-learn';

function party() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 24; i++) {
    const s = document.createElement('span');
    s.textContent = ['🎯', '✨', '🎉', '💜'][i % 4];
    s.style.cssText = `position:fixed;top:-40px;left:${Math.random() * 95}%;font-size:24px;z-index:99;pointer-events:none`;
    document.body.append(s);
    s.animate([{ transform: 'none' }, { transform: `translateY(110vh) rotate(${Math.random() * 720}deg)` }],
      { duration: 1800 + Math.random() * 1500, easing: 'ease-in' }).onfinish = () => s.remove();
  }
}

function showStake() {
  const c = document.getElementById('conf');
  if (!c) return;
  document.getElementById('confOut').textContent = c.value + '%';
  document.getElementById('stake').innerHTML = `צדקת: ${signed(points(+c.value, true))} נקודות. טעית: ${signed(points(+c.value, false))}.`;
}

function openPredict(keep) {
  const box = document.getElementById('screen'), y = box.scrollTop, conf = document.getElementById('conf')?.value, why = document.getElementById('why')?.value;
  show('predict');
  if (keep) {
    if (conf && document.getElementById('conf')) document.getElementById('conf').value = conf;
    if (why && document.getElementById('why')) document.getElementById('why').value = why;
    box.scrollTop = y;
  } else {
    const fresh = settled().filter(x => !x.g.seen);
    if (fresh.some(x => x.hit)) party();
    fresh.forEach(x => { x.g.seen = true; });
    if (fresh.length) saveGuesses();
  }
  showStake();
}

function lockGuess() {
  const s = DATA.stocks.find(x => x.sym === GUESS.sym);
  if (!GUESS.dir) { document.getElementById('gmsg').textContent = 'קודם בחר: תעלה או תרד.'; return; }
  const call = GUESS.forecast?.calls?.[s.sym]?.[SPAN_KEYS[GUESS.n]];
  const g = { id: Date.now(), sym: s.sym, up: GUESS.dir === 'up', n: GUESS.n, conf: +document.getElementById('conf').value,
    why: document.getElementById('why').value.trim(), day: s.day, base: s.price, ai: call ?? null,
    trend: s.chg >= 0, coin: Math.random() < 0.5 };
  guesses.push(g);
  if (!saveGuesses()) {
    guesses.pop();
    document.getElementById('gmsg').textContent = 'הדפדפן חוסם שמירה, ולכן הניחוש לא ננעל.';
    return;
  }
  GUESS.last = g; GUESS.dir = '';
  openPredict();
}

document.getElementById('screen').addEventListener('input', e => { if (e.target.id === 'conf') showStake(); });
document.getElementById('screen').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.gsym) { GUESS.sym = d.gsym; GUESS.last = null; openPredict(true); }
  else if (d.gspan) { GUESS.n = Number(d.gspan); GUESS.last = null; openPredict(true); }
  else if (d.gdir) { GUESS.dir = d.gdir; openPredict(true); }
  else if ('glock' in d) lockGuess();
  else if ('gnew' in d) { GUESS.last = null; openPredict(); }
  else if ('gbackup' in d) {
    let ok = true;
    try { await navigator.clipboard.writeText(JSON.stringify(guesses)); } catch (err) { ok = false; }
    document.getElementById('bmsg').textContent = ok ? 'הועתק. שמור בהערות.' : 'ההעתקה נכשלה.';
  } else if ('grestore' in d) {
    try {
      const list = JSON.parse(document.getElementById('restore').value);
      const good = x => x && /^[A-Z.]{1,8}$/.test(x.sym) && SPANS[x.n] && x.conf >= 50 && x.conf <= 95 && x.base > 0 && /^\d{4}-\d\d-\d\d$/.test(x.day);
      if (!Array.isArray(list) || !list.every(good)) throw 0;
      const have = new Set(guesses.map(g => g.id));
      guesses = [...guesses, ...list.filter(g => !have.has(g.id)).map(g => ({ ...g, base: Number(g.base), conf: Number(g.conf), n: Number(g.n) }))].sort((a, z) => a.id - z.id);
      saveGuesses(); openPredict();
    } catch (err) { document.getElementById('bmsg').textContent = 'זה לא גיבוי תקין.'; }
  }
});

const guessTab = document.createElement('button');
guessTab.dataset.tab = 'predict';
guessTab.innerHTML = `<svg viewBox="0 0 48 48" class="ico"><defs><radialGradient id="g7" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#d9a6ff"/><stop offset="1" stop-color="#6d3bff"/></radialGradient></defs>
  <path d="M13 41 Q24 32 35 41 Z" fill="#ffb02e"/><circle cx="24" cy="21" r="15" fill="url(#g7)"/><path d="M27 14 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" fill="#fff"/></svg><label>ניחושים</label>`;
guessTab.addEventListener('click', () => openPredict());
document.querySelector('.tabs').insertBefore(guessTab, document.querySelector('.tabs [data-tab=learn]'));
Promise.all([get('history.json', {}), get('forecast.json', null), get('ai_log.json', [])]).then(([h, f, l]) => {
  Object.assign(GUESS, { history: h, forecast: f, log: l });
  if (current === 'predict') openPredict(true);
});
