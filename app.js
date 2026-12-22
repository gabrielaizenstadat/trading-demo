const DATA = { stocks: [], news: [], daily: null };
const NAMES = { TSLA: 'טסלה', NVDA: 'אנבידיה', META: 'מטא', AMZN: 'אמזון', MSFT: 'מיקרוסופט',
  AAPL: 'אפל', GOOGL: 'גוגל', PLTR: 'פלנטיר', AMD: 'AMD', COIN: 'קוינבייס' };

const CATS = [
  ['new_long', '🌱 השקעות חדשות, טווח ארוך'],
  ['new_short', '⚡ השקעות חדשות, טווח קצר'],
  ['improve', '🔧 ייעול השקעה קיימת'],
  ['exit', '🚪 יציאה מהשקעות'],
  ['new_strategy', '♟️ אסטרטגיות חדשות'],
  ['develop_strategy', '🧪 פיתוח אסטרטגיות קיימות'],
];

const LESSONS = [
  ['מה זו מניה', 'מניה היא חלק קטן בבעלות על חברה. המחיר נקבע לפי מה שקונים ומוכרים מוכנים לשלם, ולכן הוא זז לפי ציפיות ולא רק לפי תוצאות. חברה טובה יכולה לרדת אם ציפו ממנה ליותר.'],
  ['לונג ושורט', 'בלונג קונים ומרוויחים מעלייה. בלי מינוף, ההפסד מוגבל למה שהשקעת. בשורט שואלים מניה, מוכרים אותה ומקווים לקנות בזול. שם ההפסד לא מוגבל, כי מניה יכולה לעלות בלי תקרה.'],
  ['סטופ לוס', 'פקודה שסוגרת את העסקה כשהמחיר מגיע לנקודה שקבעת מראש. קובעים אותה לפני הכניסה. היא לא מבטיחה מחיר מדויק: אם המניה נפתחת בפער גדול, אפשר לצאת במחיר גרוע יותר.'],
  ['גודל עסקה', 'מחליטים קודם כמה מוכנים להפסיד, למשל 1% מהתיק. בתיק של 10,000 דולר זה סיכון של 100 דולר. אם הסטופ רחוק 5 דולר מהכניסה, מחלקים 100 ב-5 וקונים 20 מניות.'],
  ['קריאת גרף', 'כל נר מראה פתיחה, סגירה, גבוה ונמוך של פרק זמן. נפח הוא כמה מניות הוחלפו. תנועה בנפח גבוה משקפת יותר מסחר. גרף מתאר את מה שהיה, הוא לא יודע מה יהיה.'],
  ['טווח ארוך מול קצר', 'בטווח ארוך מחזיקים שנים, לרוב בפיזור רחב, עם מעט פעולות ועמלות. בטווח קצר יש יותר החלטות, עמלות ולחץ, ורוב הסוחרים היומיים מפסידים. אלה שני תחומים שונים.'],
  ['בדיקה ודמו', 'כותבים כלל ברור: מתי נכנסים, איפה הסטופ ומתי יוצאים. בודקים אותו על נתוני עבר ואז בדמו לאורך עשרות עסקאות. רושמים הכול ביומן, כולל עמלות. כמה הצלחות ברצף הן לא הוכחה.'],
  ['פסיכולוגיה', 'הטעויות היקרות: להזיז סטופ כדי לא להפסיד, להגדיל עסקה כדי להחזיר הפסד, ולהיכנס מפחד לפספס. קובעים מראש תקרת הפסד יומית, וכשמגיעים אליה מפסיקים לאותו יום.'],
];

const MOODS = { stocks: '', news: 'mood-news', reports: '', recs: 'mood-recs', learn: 'mood-learn', settings: '' };
let current = 'stocks';
let busy = false;
let problem = '';
let chartSym = 'TSLA';
try { chartSym = localStorage.getItem('chartSym') || 'TSLA'; } catch (e) {}

const esc = t => String(t ?? '').replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const text = t => esc(Array.isArray(t) ? t.join('\n') : t).replace(/\n/g, '<br>');
const empty = t => `<div class="card muted">${t}</div>`;
const fold = (title, body) =>
  `<details class="card"><summary><b>${title}</b></summary><p style="margin-top:12px;line-height:1.7">${body}</p></details>`;

function mood(report) {
  const up = report.indexOf('חיובי'), down = report.indexOf('שלילי');
  if (up < 0 && down < 0) return ['muted', '● לא ברור'];
  if (down < 0 || (up >= 0 && up < down)) return ['up', '▲ חיובי'];
  return ['down', '▼ שלילי'];
}

function spark(line) {
  const max = Math.max(...line), min = Math.min(...line);
  const pts = line.map((v, i) =>
    `${(i / (line.length - 1)) * 100},${38 - ((v - min) / (max - min || 1)) * 34}`).join(' ');
  return `<svg viewBox="0 0 100 40" width="100%" height="46">` +
    `<polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts}"/></svg>`;
}

const tvSymbol = s => (NAMES[s] ? 'NASDAQ:' : '') + s;

function chartBox() {
  const list = DATA.stocks.length ? DATA.stocks.map(s => s.sym) : Object.keys(NAMES);
  if (!list.includes(chartSym)) chartSym = list[0];
  const buttons = list.map(s => `<button class="pill" data-sym="${esc(s)}" style="flex:none;padding:8px 16px;font-size:14px;` +
    `opacity:${s === chartSym ? 1 : 0.5}">${esc(s)}</button>`).join('');
  return `<div id="syms" dir="ltr" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:12px">${buttons}</div>
    <div id="chart" dir="ltr" style="height:70vh;min-height:420px;border-radius:20px;overflow:hidden"></div>
    <p style="margin:10px 0 18px"><a id="full" target="_blank" rel="noopener" style="color:#9aa5ff">הגרף מאת TradingView · פתיחה במסך מלא</a></p>`;
}

function drawChart() {
  const box = document.getElementById('chart');
  box.innerHTML = '<div class="tradingview-widget-container" style="height:100%">' +
    '<div class="tradingview-widget-container__widget" style="height:100%"></div></div>';
  const script = document.createElement('script');
  script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  script.async = true;
  script.textContent = JSON.stringify({
    autosize: true, symbol: tvSymbol(chartSym), interval: '15', timezone: 'Asia/Jerusalem',
    theme: 'dark', style: '1', locale: 'he_IL', hide_side_toolbar: false,
    allow_symbol_change: true, withdateranges: true, save_image: true,
  });
  script.onerror = () => { box.innerHTML = empty('הגרף לא נטען. בדוק את החיבור לאינטרנט.'); };
  box.firstChild.appendChild(script);
  document.getElementById('full').href = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(tvSymbol(chartSym));
}

function pickSymbol(sym) {
  chartSym = sym;
  try { localStorage.setItem('chartSym', sym); } catch (e) {}
  document.querySelectorAll('#syms button').forEach(b => { b.style.opacity = b.dataset.sym === sym ? 1 : 0.5; });
  drawChart();
}

const VIEWS = {
  stocks: () => '<h1>מניות</h1>' + chartBox() + (DATA.stocks.map(s => `
    <div class="card ${s.chg >= 0 ? 'up' : 'down'}">
      <b>${NAMES[s.sym] || esc(s.sym)} (${esc(s.sym)})</b>
      <div dir="ltr" style="text-align:right">$${s.price} &nbsp; ${s.chg > 0 ? '+' : ''}${s.chg}%</div>
      ${spark(s.line)}
      <div class="muted">משמאל לימין: סגירה קודמת, פתיחה, מחיר אחרון</div>
    </div>`).join('') || empty('המחירים עוד נטענים. רענן בעוד דקה.')),

  news: () => '<h1>חדשות</h1>' + (DATA.news.map(n => {
    const [cls, label] = mood(n.report);
    return `<div class="card"><span class="${cls}">${label}</span> <b>${esc(n.sym)}</b>
      <div dir="auto">${esc(n.title)}</div><div class="muted">${esc(n.when)}</div></div>`;
  }).join('') || empty('אין עדיין חדשות. הפעל את הבוט.')),

  reports: () => '<h1>דוחות</h1>' + (DATA.news.map(n =>
    fold(`${esc(n.sym)} · ${esc(n.when)}`, `<span class="muted" dir="auto">${esc(n.title)}</span><br><br>${text(n.report)}`)
  ).join('') || empty('אין עדיין דוחות. הפעל את הבוט.')),

  recs: () => {
    const d = DATA.daily;
    const button = `<button class="pill" id="make" ${busy ? 'disabled' : ''}>${busy ? 'מכין דוח, עד שתי דקות...' : 'הכן דוח עכשיו'}</button>`;
    return `<h1>המלצות</h1><div style="margin-bottom:16px">${button}</div>` +
      (problem ? `<div class="card down">${esc(problem)}</div>` : '') +
      (d ? `<div class="card"><b>הדוח היומי</b> <span class="muted">${esc(d.when)}</span>
          <p style="margin-top:10px;line-height:1.7">${text(d.summary)}</p></div>` +
        fold('✅ מה לשקול', text(d.consider)) + fold('⚠️ ממה להיזהר', text(d.avoid)) +
        fold('👀 למה לשים לב', text(d.watch)) +
        CATS.map(([k, t]) => fold(t, text(d[k] || 'אין מספיק מידע היום.'))).join('')
        : empty('עוד אין דוח. לחץ על הכפתור.')) +
      '<p class="muted">נכתב על ידי AI ויכול לטעות. שיקולים לתרגול בדמו, לא ייעוץ השקעות.</p>';
  },

  learn: () => '<h1>לימודים</h1>' + LESSONS.map(([t, d], i) => fold(`פרק ${i + 1}: ${t}`, d)).join(''),

  settings: () => `<h1>הגדרות</h1>
    <div class="card">התראות: דרך ntfy, כשהבוט רץ</div>
    <div class="card">דוחות אוטומטיים: 09:00 ו-23:30</div>
    <div class="card muted">אימייל, ווטסאפ, טלגרם ורמת סיכון עוד לא מחוברים.</div>`,
};

function show(tab) {
  current = tab;
  const main = document.getElementById('screen');
  main.style.animation = 'none';
  main.innerHTML = VIEWS[tab]();
  void main.offsetWidth;
  main.style.animation = '';
  document.body.className = MOODS[tab];
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const make = document.getElementById('make');
  if (make) make.addEventListener('click', makeDaily);
  if (tab === 'stocks') {
    drawChart();
    document.querySelectorAll('#syms button').forEach(b => b.addEventListener('click', () => pickSymbol(b.dataset.sym)));
  }
}

async function makeDaily() {
  busy = true; problem = ''; show('recs');
  try {
    const r = await (await fetch('daily', { method: 'POST' })).json();
    if (r.error) problem = r.error; else DATA.daily = r;
  } catch (e) {
    problem = 'אין חיבור. בדוק ש-start.py רץ בטרמוקס.';
  }
  busy = false;
  if (current === 'recs') show('recs');
}

const get = (f, d) => fetch(f).then(r => r.ok ? r.json() : d).catch(() => d);

document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));

Promise.all([get('quotes.json', []), get('data.json', []), get('daily.json', null)])
  .then(([q, n, d]) => {
    const titles = new Set();
    DATA.stocks = q;
    DATA.news = n.filter(i => !i.report.startsWith('שגיאה') && !titles.has(i.title) && titles.add(i.title));
    DATA.daily = d;
    show('stocks');
  });
