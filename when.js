const WHEN = { macro: [], earn: [] };
const KINDS = {
  fed: ['🏦', 'החלטת ריבית בארצות הברית', '14:00', 'הבנק המרכזי קובע כמה עולה ללוות כסף. ריבית גבוהה בדרך כלל לוחצת על מניות. חצי שעה אחר כך יש מסיבת עיתונאים, ושם השוק לפעמים משנה כיוון.'],
  cpi: ['🛒', 'מדד המחירים', '08:30', 'כמה התייקרו מוצרים ושירותים. כשזה גבוה מהצפוי, השוק חושש שהריבית תישאר גבוהה.'],
  jobs: ['👷', 'דוח התעסוקה', '08:30', 'כמה משרות נוספו וכמה אנשים מחפשים עבודה. גם נתון טוב מדי יכול להוריד מניות, אם הוא מרחיק הורדת ריבית.'],
  closed: ['🚫', 'הבורסה סגורה', '', 'חג בארצות הברית. אין מסחר, וסטופ לא יופעל ביום הזה.'],
  early: ['⏰', 'הבורסה נסגרת מוקדם', '13:00', 'יום מסחר מקוצר. בדרך כלל יש פחות קונים ומוכרים.'],
  earn: ['📊', 'דוח כספי', '', 'החברה מספרת כמה הרוויחה ומה היא צופה. המניה יכולה לקפוץ חזק, גם מעבר לסטופ. התאריך עלול להשתנות.'],
};
/* New York wall time to the viewer's own clock. Handles the weeks when only one side moved the clock. */
function nyTime(day, hhmm) {
  const guess = new Date(`${day}T${hhmm}:00Z`);
  const ny = new Date(guess.toLocaleString('en-US', { timeZone: 'America/New_York' })), utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() + (utc - ny));
}
const nyToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
function whenList() {
  const now = nyToday(), far = new Date(Date.now() + 92 * 864e5).toISOString().slice(0, 10);
  return [...WHEN.macro, ...WHEN.earn].filter(e => KINDS[e.k] && e.d >= now && e.d <= far).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
}
const inDays = d => { const n = Math.round((new Date(d) - new Date(nyToday())) / 864e5); return n === 0 ? 'היום' : n === 1 ? 'מחר' : `בעוד ${n} ימים`; };
function whenCard(e) {
  const [icon, name, at, about] = KINDS[e.k], sym = e.sym ? NAMES[e.sym] || e.sym : '';
  const hour = at ? nyTime(e.d, at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }) + ' שעון ישראל' : { bmo: 'לפני פתיחת המסחר', amc: 'אחרי סגירת המסחר' }[e.hour] || '';
  const mine = e.sym && trades.some(t => t.sym === e.sym && !isDone(t));
  return fold(`${icon} ${esc(sym ? `${sym}: ${name}` : name)} <span class="muted" style="font-weight:400;font-size:13px">· ${inDays(e.d)}</span>`,
    `<b>${new Date(e.d + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}${hour ? ', ' + hour : ''}</b><br><br>${about}${mine ? '<br><br><b class="down">יש לך עסקה פתוחה במניה הזאת ביומן.</b>' : ''}`);
}
async function loadWhen() {
  const [m, e] = await Promise.all([get('macro.json', []), get('events.json', [])]);
  WHEN.macro = Array.isArray(m) ? m : [];
  WHEN.earn = Array.isArray(e) ? e.map(x => ({ ...x, k: 'earn' })) : [];
  if (current === 'news' && uiPick.news === 'לוח') show('news');
}
document.addEventListener('DOMContentLoaded', () => {
  const news = VIEWS.news;
  VIEWS.news = () => `${news()}<section data-sec="לוח">${whenList().map(whenCard).join('') || empty('אין אירועים להצגה כרגע.')}
    <p class="muted" style="font-size:12px;grid-column:1/-1">לפי הבנק המרכזי, לשכת הסטטיסטיקה והבורסה בניו יורק. תאריכים יכולים להשתנות.</p></section>`;
  loadWhen();
});
