const EXAMS = {
  basic: ['רגיל', { goal: 8, day: 5, max: 10, trail: false }, 'תקרת הפסד קבועה'],
  hard: ['קשוח', { goal: 6, day: 2, max: 4, trail: true }, 'תקרה שעולה עם הרווח'],
};
const EXAM_DAYS = 5;
let exam = null, examLog = [], habit = { days: [], badges: [], daily: '' }, examAsk = false, examKind = 'basic', examSize = 50000;
const readJson = (k, ok, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return ok(v) ? v : d; } catch (e) { return d; } };
const putJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
exam = readJson('exam', v => v && EXAMS[v.kind] && v.size > 0 && Array.isArray(v.ids), null);
examLog = readJson('examLog', Array.isArray, []);
habit = readJson('habit', v => v && Array.isArray(v.days) && Array.isArray(v.badges), habit);

const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNum = k => Math.round(Date.parse(k + 'T00:00Z') / 864e5);

/* risk meter */
function meter() {
  const open = trades.filter(t => !isDone(t));
  if (!open.length) return '';
  const risk = open.reduce((a, t) => a + riskOf(t), 0), p = risk / prefs.cap * 100, value = open.reduce((a, t) => a + t.entry * t.qty, 0) / prefs.cap * 100;
  const [name, color] = p <= 2 ? ['נמוך', '#27d980'] : p <= 5 ? ['בינוני', '#ffb02e'] : ['גבוה', '#ff5d73'];
  const a = Math.PI * (1 - Math.min(p, 10) / 10), x = 60 + 38 * Math.cos(a), y = 58 - 38 * Math.sin(a);
  const same = open.length > 1 && open.every(t => t.side === open[0].side);
  return `<div class="card"><div style="display:flex;gap:14px;align-items:center"><svg viewBox="0 0 120 66" width="130" role="img" aria-label="רמת הסיכון בתיק: ${name}" style="flex:none;direction:ltr">
      ${[['#27d980', 0, 0.2], ['#ffb02e', 0.2, 0.5], ['#ff5d73', 0.5, 1]].map(([c, f, t]) => { const q = v => `${(60 - 50 * Math.cos(Math.PI * v)).toFixed(2)} ${(58 - 50 * Math.sin(Math.PI * v)).toFixed(2)}`; return `<path d="M${q(f)}A50 50 0 0 1 ${q(t)}" fill="none" stroke="${c}" stroke-width="10"/>`; }).join('')}
      <path d="M60 58L${x.toFixed(1)} ${y.toFixed(1)}" stroke="#eef2ff" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="58" r="5" fill="#eef2ff"/></svg>
    <div><div class="muted" style="font-size:13px">סיכון בתיק עכשיו</div><b style="font-size:22px;color:${color}">${name}, ${p.toFixed(1)}%</b><div style="font-size:14px">אם כל הסטופים ייפגעו: ${money(-risk)}</div></div></div>
    <p class="muted" style="font-size:13px;margin-top:8px">שווי העסקאות: ${value.toFixed(0)}% מהתיק.${value > 100 ? ' זה דורש מינוף.' : ''}${same ? ' כולן באותו כיוון, אז תנועה אחת של השוק יכולה לפגוע בכולן יחד.' : ''} בפער מחיר ההפסד יכול להיות גדול יותר.</p></div>`;
}

/* practice exam */
function examState(x) {
  const r = EXAMS[x.kind][1], size = x.size, mine = trades.filter(t => t.start >= x.start && t.start <= (x.end || Infinity));
  const missing = x.ids.some(id => !trades.some(t => t.id === id));
  const done = mine.filter(isDone).sort((a, b) => a.end - b.end);
  let bal = size, peak = size, day = '', dayPl = 0, days = new Set(), fail = '', pass = false, low = size - size * r.max / 100;
  for (const t of done) {
    const k = dayKey(t.end);
    if (k !== day) { day = k; dayPl = 0; }
    const pl = result(t);
    bal += pl; dayPl += pl; days.add(k);
    if (dayPl <= -size * r.day / 100) { fail = `עברת את תקרת ההפסד היומית, ${r.day}%`; break; }
    if (bal <= low) { fail = 'עברת את תקרת ההפסד הכוללת'; break; }
    peak = Math.max(peak, bal);
    if (r.trail) low = Math.min(size, peak - size * r.max / 100);
    if (bal >= size * (1 + r.goal / 100) && days.size >= EXAM_DAYS) { pass = true; break; }
  }
  const lossNow = day === dayKey(Date.now()) ? Math.max(0, -dayPl) : 0;
  const float = mine.filter(t => !isDone(t)).reduce((a, t) => { const p = priceOf(t.sym); return a + (p ? profit(t, p) : 0); }, 0);
  return { r, bal, low, days: days.size, fail, pass, missing, count: done.length, lossNow, float };
}
const bar = (label, a, b, color, text) => `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;font-size:14px;gap:8px"><span>${label}</span><span>${text}</span></div>
  <div style="height:9px;border-radius:9px;background:#ffffff1f;overflow:hidden;margin-top:4px"><div style="height:100%;width:${Math.max(0, Math.min(100, b ? a / b * 100 : 0))}%;background:${color}"></div></div></div>`;

function examView() {
  if (exam) {
    const s = examState(exam), size = exam.size, goal = size * s.r.goal / 100, over = s.fail || s.pass || s.missing;
    return `<div class="card"><b>🎓 מבחן ${EXAMS[exam.kind][0]}</b> <span class="muted">חשבון תרגול של ${money(size)}</span>
      ${s.missing ? '<p class="down" style="margin-top:8px"><b>המבחן נפסל.</b> נמחקה ממנו עסקה, ולכן התוצאה כבר לא אמינה.</p>' : s.fail ? `<p class="down" style="margin-top:8px"><b>לא עברת הפעם.</b> ${s.fail}. עכשיו אתה יודע את זה בלי ששילמת על מבחן.</p>` : s.pass ? '<p class="up" style="margin-top:8px"><b>עברת! 🎉</b> הצלחה אחת יכולה להיות מזל. נסה לעבור שוב לפני שאתה חושב על מבחן בתשלום.</p>' : ''}
      ${bar('יעד רווח', s.bal - size, goal, '#27d980', `${money(s.bal - size, true)} מתוך ${money(goal)}`)}
      ${bar('הפסד היום', s.lossNow, size * s.r.day / 100, '#ffb02e', `${money(s.lossNow)} מתוך ${money(size * s.r.day / 100)}`)}
      ${bar('מרחק מהפסילה', s.bal - s.low, size * s.r.max / 100, '#6d7cff', `נשארו ${money(Math.max(0, s.bal - s.low))}`)}
      ${bar('ימי מסחר', s.days, EXAM_DAYS, '#b66dff', `${Math.min(s.days, EXAM_DAYS)} מתוך ${EXAM_DAYS}`)}
      ${s.float ? `<p class="muted" style="font-size:13px;margin-top:10px">עסקאות פתוחות כרגע: ${money(s.float, true)}. כאן נספרות רק עסקאות סגורות, אבל בהרבה חברות גם הפסד פתוח נספר.</p>` : ''}
      <div style="display:flex;gap:8px;margin-top:12px">${over ? jBtn('data-exend', 'סיום ומבחן חדש') : examAsk ? jBtn('data-exend', 'כן, לפרוש') + jBtn('data-exask', 'ביטול') : jBtn('data-exask', 'פרישה מהמבחן')}</div></div>`;
  }
  const [, r] = EXAMS[examKind], left = examSize * r.max / 100;
  return `<div class="card"><b>🎓 מבחן תרגול, בחינם</b>
    <p class="muted" style="font-size:14px;margin:6px 0 10px">כמו המבחנים של חברות המימון, על עסקאות הדמו שתרשום ביומן מעכשיו.</p>
    <div style="display:flex;gap:8px">${Object.entries(EXAMS).map(([k, [n, , d]]) => `<button data-exkind="${k}" aria-pressed="${k === examKind}" style="flex:1;min-height:58px;border-radius:16px;border:2px solid ${k === examKind ? '#6d7cff' : '#ffffff22'};background:${k === examKind ? '#6d7cff33' : '#ffffff0f'};color:inherit;font-size:13px"><b style="font-size:16px">${n}</b><br>${d}</button>`).join('')}</div>
    <div style="display:flex;gap:6px;margin-top:10px">${[10000, 25000, 50000, 100000].map(s => jBtn(`data-exsize="${s}"`, `<span dir="ltr">$${s / 1000}K</span>`, s === examSize)).join('')}</div>
    <p style="margin-top:10px;font-size:14px;line-height:1.7">יעד: ${money(examSize * r.goal / 100)} · הפסד ביום: עד ${money(examSize * r.day / 100)} · הפסד כולל: עד ${money(left)} · לפחות ${EXAM_DAYS} ימי מסחר</p>
    <p class="muted" style="font-size:13px">בפועל יש לך ${money(left)} לעבוד איתם, לא ${money(examSize)}. סיכון של 1% מהחשבון בעסקה ייגמר אחרי ${Math.ceil(r.max)} הפסדים ברצף.</p>
    <button class="pill" data-exstart style="width:100%;margin-top:10px">התחל מבחן</button></div>
    ${examLog.length ? fold(`📜 מבחנים קודמים: ${examLog.filter(x => x.res === 'pass').length} עברתי מתוך ${examLog.length}`, [...examLog].reverse().slice(0, 30).map(x => `${new Date(x.at).toLocaleDateString('he-IL')} · ${EXAMS[x.kind]?.[0] || ''} · ${{ pass: '✅ עברתי', fail: '❌ לא עברתי', quit: '↩️ פרשתי', void: '⚪ נפסל' }[x.res] || ''}`).join('<br>')) : ''}
    <p class="muted" style="font-size:12px">הכללים כאן הם דוגמה. בכל חברה הם שונים, וקוראים את התנאים לפני שמשלמים.</p>`;
}

/* habits and badges */
function streak() {
  const d = [...new Set(habit.days)].map(dayNum).sort((a, b) => b - a), now = dayNum(dayKey(Date.now()));
  if (!d.length || now - d[0] > 2) return 0;
  let n = 1;
  while (n < d.length && d[n - 1] - d[n] <= 2) n++;
  return n;
}
const settledCount = () => settled().length;
function ruleRun() {
  let best = 0, now = 0;
  trades.filter(isDone).sort((a, b) => a.end - b.end).forEach(t => { now = t.rule ? now + 1 : 0; best = Math.max(best, now); });
  return best;
}
const BADGES = [
  ['first', '🌱', 'צעד ראשון', 'השלמת שיעור אחד', () => learned.length >= 1],
  ...COURSE.map((s, i) => ['stage' + i, ['🧱', '🕯️', '🛡️', '🧭', '🎯'][i], ['יסודות', 'קורא גרפים', 'שומר על התיק', 'מכיר דרכים', 'מוכן לתרגול'][i], `השלמת את ${s.stage}`, () => s.lessons.every(l => learned.includes(l.id))]),
  ['all', '🎓', 'בוגר הקורס', 'כל השיעורים הושלמו', () => ALL_LESSONS.every(l => learned.includes(l.id))],
  ['s3', '🔥', 'שלושה ימים', 'רצף למידה של 3', () => streak() >= 3],
  ['s7', '⚡', 'שבעה ימים', 'רצף למידה של 7', () => streak() >= 7],
  ['s30', '💎', 'שלושים ימים', 'רצף למידה של 30', () => streak() >= 30],
  ['log', '📓', 'היומן נפתח', 'סגרת עסקה אחת ביומן', () => trades.some(isDone)],
  ['rule', '🧘', 'משמעת', '10 עסקאות ברצף לפי הכלל, גם אם הפסידו', () => ruleRun() >= 10],
  ['guess', '🔮', 'בודק את עצמו', '30 ניחושים נסגרו', () => settledCount() >= 30],
  ['exam', '🏅', 'עבר מבחן תרגול', 'בלי לעבור את תקרות ההפסד', () => examLog.some(x => x.res === 'pass') || (exam && (s => s.pass && !s.missing)(examState(exam)))],
];
function checkBadges(loud) {
  const fresh = BADGES.filter(b => !habit.badges.includes(b[0]) && b[4]());
  if (!fresh.length) return;
  habit.badges.push(...fresh.map(b => b[0]));
  putJson('habit', habit);
  if (!loud) return;
  party();
  const t = document.createElement('div');
  t.setAttribute('role', 'status');
  t.textContent = `${fresh[0][1]} הישג חדש: ${fresh[0][2]}`;
  t.style.cssText = 'position:fixed;top:14px;left:14px;right:14px;z-index:55;max-width:460px;margin:auto;padding:16px;border-radius:22px;background:linear-gradient(135deg,#6d7cff,#b66dff);color:#fff;font-weight:700;text-align:center';
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}
function learnedToday() {
  const k = dayKey(Date.now());
  if (!habit.days.includes(k)) { habit.days = [...habit.days, k].slice(-400); putJson('habit', habit); }
}
const dailyLesson = () => ALL_LESSONS[(dayNum(dayKey(Date.now())) * 7) % ALL_LESSONS.length];
const dailyFold = () => {
  const l = dailyLesson(), did = habit.daily === dayKey(Date.now());
  return fold('❓ שאלת היום', `${l.q}<br>${l.a.map((x, i) => `<button data-dayq="${i}" ${did ? 'disabled' : ''} style="display:block;width:100%;margin-top:8px;padding:12px;text-align:right;border-radius:16px;border:1px solid ${did && i === l.ok ? '#27d980' : '#ffffff33'};background:#ffffff14;color:inherit;font-size:15px">${x}</button>`).join('')}<span id="dayRes" role="status" style="display:block;margin-top:10px">${did ? 'ענית היום. נתראה מחר.' : ''}</span>`).replace('<details ', '<details id="dayQ" ');
};
const badgeFold = () => fold(`🏆 הישגים: ${habit.badges.length} מתוך ${BADGES.length}`, `<span style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">${BADGES.map(([k, i, n, d]) => { const has = habit.badges.includes(k); return `<span style="padding:12px;border-radius:18px;background:#ffffff${has ? '1f' : '0a'};text-align:center;line-height:1.4"><span style="font-size:32px;filter:${has ? 'none' : 'grayscale(1) opacity(.35)'}">${i}</span><br><b>${n}</b><br><span class="muted" style="font-size:12px">${has ? '✓ ' : ''}${d}</span></span>`; }).join('')}</span>`);

/* company cards */
const COMPANY = {
  TSLA: ['מייצרת מכוניות חשמליות וסוללות לאגירת חשמל.', 'בעיקר ממכירת מכוניות, וגם מסוללות ומשירותים.', 'מספר המכוניות שנמסרו, מלחמות מחירים, הבטחות על נהיגה אוטונומית, ואילון מאסק.'],
  NVDA: ['מתכננת שבבים חזקים לבינה מלאכותית ולמשחקים.', 'רוב הכסף מגיע ממרכזי נתונים של חברות ענק.', 'כמה חברות הענק משקיעות ב-AI, הגבלות על מכירה לסין, מתחרים, והמנכ"ל.'],
  META: ['מפעילה את פייסבוק, אינסטגרם ווטסאפ.', 'כמעט הכול מפרסומות.', 'מצב שוק הפרסום, ההוצאות על AI, חוקים על פרטיות, ומארק צוקרברג ששולט בהצבעות.'],
  AMZN: ['חנות ענק ברשת, וגם שירותי ענן לעסקים.', 'רוב ההכנסות ממסחר, אבל חלק גדול מהרווח מגיע מהענן.', 'הצמיחה בענן, קניות של צרכנים, ועלויות משלוח והשקעה.'],
  MSFT: ['מפתחת את Windows, את Office ואת הענן Azure.', 'ממנויים ומשירותי ענן לעסקים.', 'קצב הצמיחה של הענן, וההוצאות וההכנסות מ-AI.'],
  AAPL: ['מוכרת אייפונים, מחשבים, שעונים ושירותים.', 'האייפון הוא החלק הגדול, והשירותים חשובים לרווח.', 'מכירות האייפון, הביקוש בסין, מכסים, וחוקים על חנות האפליקציות.'],
  GOOGL: ['מפעילה את החיפוש של גוגל, יוטיוב, אנדרואיד וענן.', 'בעיקר מפרסומות, ויותר ויותר מהענן.', 'תחרות מצ\'אטים של AI, משפטי הגבלים עסקיים, ושוק הפרסום.'],
  PLTR: ['בונה תוכנה שמנתחת כמויות גדולות של מידע.', 'מחוזים עם ממשלות וצבאות, ומחברות עסקיות.', 'חוזים חדשים, ובעיקר ציפיות גבוהות מאוד. כשהציפיות גבוהות, גם אכזבה קטנה כואבת.'],
  AMD: ['מתכננת מעבדים ושבבים למחשבים, לשרתים ולקונסולות.', 'ממכירת שבבים, עם חלק גדול ממרכזי נתונים.', 'כמה היא מצליחה מול אנבידיה ואינטל, והביקוש למחשבים ול-AI.'],
  COIN: ['בורסה לקנייה ומכירה של מטבעות קריפטו.', 'מעמלות מסחר, וגם משירותים כמו מטבעות יציבים.', 'מחיר הביטקוין, כמה אנשים סוחרים, וחוקים על קריפטו. לכן היא תנודתית מאוד.'],
};
function addCompany() {
  const box = document.getElementById('explain'), c = COMPANY[chartSym];
  if (!box || !c || box.querySelector('[data-company]')) return;
  const html = fold(`🏢 מה ${esc(NAMES[chartSym])} עושה`, `<b>מה היא עושה:</b> ${c[0]}<br><br><b>ממה היא מרוויחה:</b> ${c[1]}<br><br><b>מה מזיז את המניה:</b> ${c[2]}<br><br><span class="muted">מידע כללי שנכתב בסוף 2026 ויכול להשתנות. לנתונים מעודכנים קוראים את הדוח של החברה.</span>`).replace('<details ', '<details data-company ');
  const at = box.querySelector('.card');
  at ? at.insertAdjacentHTML('afterend', html) : box.insertAdjacentHTML('beforeend', html);
}

document.addEventListener('DOMContentLoaded', () => {
  const journal = VIEWS.journal, learn = VIEWS.learn, stocks = VIEWS.stocks;
  VIEWS.journal = () => {
    if (exam) {
      const ids = trades.filter(t => t.start >= exam.start).map(t => t.id);
      if (ids.some(i => !exam.ids.includes(i))) { exam.ids = [...new Set([...exam.ids, ...ids])]; putJson('exam', exam); }
    }
    return journal().replace('<section data-sec="פתוחות">', m => m + meter()) + `<section data-sec="מבחן">${examView()}</section>`;
  };
  STAGE_NAMES[5] = 'עוד';
  VIEWS.learn = () => {
    const n = streak();
    return learn().replace('</h1>', `</h1><button data-streak style="display:flex;justify-content:space-between;align-items:center;width:100%;min-height:44px;margin-bottom:10px;padding:0 16px;border:0;border-radius:99px;background:#ffb02e26;color:inherit;font-size:14px"><span>🔥 ${n === 1 ? 'יום אחד' : n + ' ימים'} ברצף</span><span>${habit.daily === dayKey(Date.now()) ? '✓ ענית היום' : 'שאלת היום ←'}</span></button>`)
      .replace(/(<h2[^>]*>מילון מושגים<\/h2>)/, m => m + dailyFold() + badgeFold());
  };
  if (typeof explainSec === 'function') {
    VIEWS.stocks = () => stocks();
    const draw = drawChart;
    drawChart = () => { addCompany(); draw(); };
  }
  checkBadges(false);
});

document.getElementById('screen').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.sym || d.exsym) setTimeout(() => { addCompany(); if (current === 'stocks') uiPaginate('stocks'); }, 10);
  if ('streak' in d) {
    uiPick.learn = 'עוד';
    show('learn');
    const q = document.getElementById('dayQ');
    if (q) q.open = true;
  }
  if (d.dayq) {
    const l = dailyLesson(), right = +d.dayq === l.ok, r = document.getElementById('dayRes');
    habit.daily = dayKey(Date.now());
    learnedToday();
    putJson('habit', habit);
    document.querySelectorAll('[data-dayq]').forEach(x => { x.disabled = true; if (+x.dataset.dayq === l.ok) x.style.borderColor = '#27d980'; });
    if (!right) b.style.borderColor = '#ff5d73';
    r.className = right ? 'up' : '';
    r.textContent = right ? 'נכון! היום נספר ברצף.' : `לא הפעם, אבל היום נספר ברצף. כדאי לחזור לשיעור "${l.t}".`;
    checkBadges(true);
  }
  if (d.answer) setTimeout(() => { learnedToday(); checkBadges(true); });
  if ('jclose' in d) setTimeout(() => checkBadges(true), 400);
  if (d.exkind) examKind = d.exkind;
  else if (d.exsize) examSize = +d.exsize;
  else if ('exask' in d) examAsk = !examAsk;
  else if ('exstart' in d) { exam = { kind: examKind, size: examSize, start: Date.now(), ids: [] }; putJson('exam', exam); }
  else if ('exend' in d) {
    const s = examState(exam);
    examLog.push({ at: Date.now(), kind: exam.kind, res: s.missing ? 'void' : s.pass ? 'pass' : s.fail ? 'fail' : 'quit' });
    putJson('examLog', examLog);
    exam = null; examAsk = false;
    putJson('exam', null);
    checkBadges(true);
  } else return;
  showJournal();
});
