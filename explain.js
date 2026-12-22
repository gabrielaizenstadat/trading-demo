const PARTS = {
  body: ['הגוף', 'החלק העבה. הוא הדרך מהמחיר שבו פרק הזמן התחיל למחיר שבו הוא נגמר. גוף ארוך: תנועה חזקה. גוף קצר: בסוף כמעט לא זזנו.'],
  up: ['הקו העליון', 'עד לאן המחיר טיפס לפני שחזר. קו עליון ארוך אומר שניסו לעלות, והמוכרים החזירו.'],
  low: ['הקו התחתון', 'עד לאן המחיר ירד לפני שחזר. קו תחתון ארוך אומר שהוא נפל, וקונים הרימו אותו.'],
  color: ['הצבע', 'ירוק: סיים גבוה מאיפה שהתחיל. אדום: סיים נמוך יותר. ירוק לא אומר לקנות, ואדום לא אומר למכור.'],
  vol: ['העמודות למטה', 'נפח: כמה מניות עברו מיד ליד. עמודה גבוהה מהרגיל אומרת שהרבה השתתפו בתנועה. היא לא אומרת מי ניצח.'],
  time: ['רוחב של נר', 'כל נר הוא פרק זמן שאתה בוחר למעלה. ב-15 דקות כל נר הוא רבע שעה. ביומי כל נר הוא יום שלם, ויש פחות רעש.'],
};
const pc = x => `<b class="${x > 0 ? 'up' : x < 0 ? 'down' : ''}" dir="ltr">${x > 0 ? '+' : ''}${x.toFixed(1)}%</b>`;
const usd = x => `<span dir="ltr">$${x.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>`;

function dayStory(s) {
  const [prev, open, last] = s.line, gap = (open / prev - 1) * 100, move = (last / open - 1) * 100, all = (last / prev - 1) * 100;
  const start = Math.abs(gap) < 0.3 ? 'התחילה את היום כמעט באותו מחיר שבו נסגרה קודם' : gap > 0 ? `התחילה גבוה מהסגירה הקודמת, ${pc(gap)}. כלומר, משהו השתנה לטובה עוד לפני שהמסחר נפתח` : `התחילה נמוך מהסגירה הקודמת, ${pc(gap)}. כלומר, האווירה הייתה פחות טובה עוד לפני הפתיחה`;
  const then = Math.abs(move) < 0.3 ? 'ומשם כמעט לא זזה' : move > 0 ? `ומשם הקונים דחפו אותה למעלה, ${pc(move)}` : `ומשם המוכרים לחצו אותה למטה, ${pc(move)}`;
  const flip = gap > 0.3 && move < -0.3 ? ' הפתיחה הייתה חזקה, אבל ההתלהבות נחלשה בהמשך.' : gap < -0.3 && move > 0.3 ? ' הפתיחה הייתה חלשה, אבל נכנסו קונים בהמשך.' : '';
  const peers = DATA.stocks.filter(x => x.sym !== s.sym), avg = peers.reduce((a, x) => a + x.chg, 0) / (peers.length || 1);
  const rel = peers.length < 3 ? '' : Math.abs(all - avg) < 0.7 ? `<br><br>שאר המניות במעקב זזו בממוצע ${pc(avg)}, בערך כמוה. אז ייתכן שזו תנועה של השוק ולא סיפור שלה.` : `<br><br>שאר המניות במעקב זזו בממוצע ${pc(avg)}. היא ${all > avg ? 'חזקה' : 'חלשה'} מהן, אז אולי יש סיבה שקשורה אליה.`;
  return `היא ${start}, ${then}.${flip}<br><br>בסך הכול: מ-${usd(prev)} ל-${usd(last)}, ${pc(all)}.${rel}`;
}

function longStory(sym) {
  const days = Object.keys(GUESS.history).sort().filter(d => GUESS.history[d][sym]), p = days.map(d => GUESS.history[d][sym]);
  if (p.length < 6) return `האפליקציה אוספת מחיר סגירה אחד בכל יום מסחר. כרגע יש ${p.length}, ומ-6 ימים אפשר להתחיל לתאר כיוון. בינתיים, העבר את הגרף לטווח יומי ותסתכל על כמה חודשים אחורה.`;
  const n = p.length, last = p[n - 1], hi = Math.max(...p), lo = Math.min(...p), half = Math.floor(n / 2);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, tilt = (mean(p.slice(-half)) / mean(p.slice(0, half)) - 1) * 100;
  const steps = p.slice(1).map((v, i) => (v / p[i] - 1) * 100), usual = mean(steps.map(Math.abs)), big = steps.reduce((a, v, i) => Math.abs(v) > Math.abs(steps[a]) ? i : a, 0);
  const place = hi === lo ? 50 : (last - lo) / (hi - lo) * 100;
  return `ב-${n} ימי המסחר שנאספו היא ${Math.abs(tilt) < Math.max(1, usual * 0.7) ? 'בעיקר זזה הצידה, בלי כיוון ברור' : tilt > 0 ? 'נטתה לעלות: המחירים בחצי השני גבוהים מהחצי הראשון' : 'נטתה לרדת: המחירים בחצי השני נמוכים מהחצי הראשון'}. מתחילת התקופה: ${pc((last / p[0] - 1) * 100)}.<br><br>
    הסגירה הגבוהה הייתה ${usd(hi)} והנמוכה ${usd(lo)}. הסגירה האחרונה ${place > 80 ? 'קרובה לחלק העליון' : place < 20 ? 'קרובה לחלק התחתון' : 'באמצע הטווח'}.<br><br>
    ביום רגיל היא זזה בערך ${usual.toFixed(1)}%. היום הכי חריג היה ${new Date(days[big + 1] + 'T12:00').toLocaleDateString('he-IL')}, עם ${pc(steps[big])}.`;
}

function newsStory(sym) {
  const l = [...(typeof flash === 'undefined' ? [] : flash.filter(i => i.sym === sym).map(i => i.he)), ...DATA.news.filter(i => i.sym === sym).map(i => i.title)];
  const two = [...new Set(l)].slice(0, 2);
  return two.length ? `${two.map(t => '• ' + esc(t)).join('<br>')}<br><br><span class="muted">זה פורסם באותה תקופה. זה לא מוכיח שזו הסיבה לתנועה.</span>` : 'אין כרגע כותרות על המניה הזאת.';
}

const candleMap = () => `<svg viewBox="0 0 300 170" width="100%" role="img" aria-label="שני נרות עם נפח מתחתם" style="direction:ltr">
  <g stroke-width="3" stroke-linecap="round"><path d="M95 14V34M95 92V112" stroke="#27d980"/><path d="M205 22V50M205 100V122" stroke="#ff5d73"/></g>
  <rect x="78" y="34" width="34" height="58" rx="4" fill="#27d980"/><rect x="188" y="50" width="34" height="50" rx="4" fill="#ff5d73"/>
  <rect x="78" y="140" width="34" height="24" rx="3" fill="#27d98088"/><rect x="188" y="150" width="34" height="14" rx="3" fill="#ff5d7388"/>
  <g fill="#cfd6f5" font-size="11" font-family="system-ui,sans-serif"><text x="118" y="38">סגירה</text><text x="118" y="92">פתיחה</text><text x="104" y="16">גבוה</text><text x="104" y="114">נמוך</text><text x="228" y="54">פתיחה</text><text x="228" y="100">סגירה</text><text x="40" y="158">נפח</text></g></svg>`;

const explainBody = () => {
  const s = DATA.stocks.find(x => x.sym === chartSym), name = esc(NAMES[chartSym] || chartSym);
  const open = (icon, title, html) => `<div class="card"><b>${icon} ${title}</b><p style="margin-top:8px;line-height:1.7">${html}</p></div>`;
  return `${s?.line?.length === 3 ? open('🗣️', `${name}: יום המסחר האחרון`, dayStory(s)) + open('📅', 'התמונה הרחבה', longStory(chartSym)) + open('📰', 'מה פורסם', newsStory(chartSym))
    : open('🗣️', name, 'לסימול הזה אין מחירים בענן, אז אין לי מה לתאר. החלק של "איך קוראים את הגרף" עובד לכל מניה.')}
    ${fold('🕯️ איך קוראים את הגרף', `${candleMap()}<span style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0">${Object.entries(PARTS).map(([k, [t]]) => `<button class="pill" data-part="${k}" style="padding:9px 14px;font-size:14px">${t}</button>`).join('')}</span><span id="partText" aria-live="polite">לחץ על חלק, ואסביר מה הוא אומר.</span>`)}
    ${fold('🧰 איך משתמשים בגרף', `<b>להחליף זמן:</b> למעלה, ליד שם המניה, בוחרים כמה זמן יש בכל נר. למתחילים כדאי יומי.<br><br><b>זום:</b> צובטים בשתי אצבעות. לזוז אחורה: גוררים הצידה.<br><br><b>מחיר מדויק:</b> לחיצה ארוכה על נר מראה פתיחה, גבוה, נמוך וסגירה.<br><br><b>לצייר:</b> בסרגל בצד בוחרים קו, ואז שתי נקודות בגרף.`)}
    ${fold('🚫 מה הגרף לא אומר', 'הוא לא אומר למה המחיר זז, ולא מה יקרה מחר. ההסבר כאן מתאר רק את מה שכבר קרה. הוא מחושב לפי מחירים שהתעדכנו בענן, ולכן יכול לפגר אחרי הגרף. זה כלי ללמידה, לא ייעוץ.')}`;
};
const explainSec = () => `<div dir="ltr" style="grid-column:1/-1;display:flex;gap:8px;overflow-x:auto;padding-bottom:10px">${chartList().map(s => `<button class="pill" data-exsym="${esc(s)}" aria-pressed="${s === chartSym}" style="flex:none;padding:8px 16px;font-size:14px;opacity:${s === chartSym ? 1 : 0.5}">${esc(s.split(':').pop())}</button>`).join('')}</div>${explainBody()}`;

document.addEventListener('DOMContentLoaded', () => {
  const plain = VIEWS.stocks;
  VIEWS.stocks = () => {
    const box = document.createElement('div'), chart = document.createElement('section'), prices = document.createElement('section');
    box.innerHTML = plain();
    [...box.children].forEach(k => { if (k.tagName !== 'H1') (k.classList.contains('card') ? prices : chart).append(k); });
    return `<h1>מניות</h1><section data-sec="גרף">${chart.innerHTML}</section><section data-sec="הסבר" id="explain">${explainSec()}</section><section data-sec="מחירים">${prices.innerHTML}</section>`;
  };
});
document.getElementById('screen').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.part) document.getElementById('partText').innerHTML = `<b>${PARTS[b.dataset.part][0]}:</b> ${PARTS[b.dataset.part][1]}`;
  else if (b.dataset.exsym) {
    pickSymbol(b.dataset.exsym);
    uiPage['stocksהסבר'] = 0;
    document.getElementById('explain').innerHTML = explainSec();
    uiPaginate('stocks');
  } else if (b.dataset.sym && current === 'stocks') {
    uiPage['stocksהסבר'] = 0;
    setTimeout(() => { document.getElementById('explain').innerHTML = explainSec(); });
  }
});
