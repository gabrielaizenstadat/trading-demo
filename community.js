const SOC = { me: null, posts: null, thread: null, queue: null, note: '', ask: '', more: true, loading: false };
let session = null;
try { session = JSON.parse(localStorage.getItem('session')); } catch (e) {}
const socReady = () => typeof BACKEND !== 'undefined';
const keepSession = s => {
  session = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires: Date.now() + (s.expires_in - 60) * 1000 } : null;
  try { session ? localStorage.setItem('session', JSON.stringify(session)) : localStorage.removeItem('session'); } catch (e) {}
};

const SOC_ERR = {
  E_LOGIN: 'צריך להתחבר מחדש.', E_BANNED: 'החשבון הושעה מפרסום.', E_LENGTH: 'הטקסט ריק או ארוך מדי.',
  E_LINK: 'אי אפשר לפרסם קישורים. זה מגן על כולם מהונאות.', E_SLOW: 'לאט לאט. נסה שוב בעוד כמה דקות.',
  E_GONE: 'הפוסט כבר לא זמין.', E_ADMIN: 'אין לך הרשאה לזה.',
};
function socError(status, d) {
  const code = d.error_code || '', m = `${d.message || ''} ${d.msg || ''} ${d.error_description || ''}`;
  const known = Object.keys(SOC_ERR).find(k => m.includes(k));
  if (known) return SOC_ERR[known];
  if (code === 'invalid_credentials') return 'המייל או הסיסמה לא נכונים.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'כבר יש חשבון עם המייל הזה.';
  if (code === 'weak_password') return 'הסיסמה חלשה מדי. בחר ארוכה יותר.';
  if (code === 'captcha_failed') return 'הבדיקה שאתה לא רובוט נכשלה. נסה שוב.';
  if (code === 'signup_disabled') return 'ההרשמה סגורה כרגע.';
  if (code === 'email_not_confirmed') return 'צריך לאשר את המייל לפני הכניסה.';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'כתובת המייל לא תקינה.';
  if (status === 429) return 'יותר מדי ניסיונות. חכה קצת.';
  return 'משהו לא עבד. נסה שוב.';
}

async function socFetch(path, body, token, method = 'POST') {
  let r;
  try {
    r = await fetch(BACKEND.url + path, { method, headers: { apikey: BACKEND.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  } catch (e) { throw Object.assign(new Error('אין חיבור לקהילה כרגע.'), { status: 0 }); }
  const t = await r.text();
  let d = null;
  try { d = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) throw Object.assign(new Error(socError(r.status, d || {})), { status: r.status });
  return d;
}

let renewing = null;
async function token() {
  if (!session) throw new Error(SOC_ERR.E_LOGIN);
  if (Date.now() < session.expires) return session.access_token;
  renewing ||= socFetch('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token })
    .then(keepSession, e => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { keepSession(null); SOC.me = null; } throw e; })
    .finally(() => { renewing = null; });
  await renewing;
  return session.access_token;
}
const rpc = async (name, args = {}) => socFetch('/rest/v1/rpc/' + name, args, await token());

const ago = t => {
  const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000));
  return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דק'` : m < 1440 ? `לפני ${Math.floor(m / 60)} שע'` : new Date(t).toLocaleDateString('he-IL');
};
const field = (id, label, type, extra = '') => `<label style="display:block;margin-top:10px;font-size:14px">${label}
  <input id="${id}" type="${type}" ${extra} style="display:block;width:100%;height:44px;margin-top:4px;padding:0 12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"></label>`;
const small = (attrs, label, on) => `<button ${attrs} style="min-height:40px;padding:6px 12px;border:0;border-radius:99px;background:${on ? '#ff5d7340' : '#ffffff17'};color:inherit;font-size:14px">${label}</button>`;
const noteLine = () => `<p id="socNote" class="down" role="alert" style="min-height:20px;font-size:14px;margin:6px 0">${esc(SOC.note)}</p>`;

const RULES = () => fold('📜 כללים ופרטיות', `<b>הכללים</b><br>
  מפרסמים דעות וחוויות, לא הבטחות לרווח. אסור להריץ מניות, למכור קורסים או אותות, לבקש כסף או פרטים, להתחזות, לפגוע באנשים או לפרסם מידע פרטי עליהם. מי שיש לו עניין אישי במניה שהוא כותב עליה, אומר את זה. תוכן שמפר את הכללים יכול להימחק, והחשבון להיחסם.<br><br>
  מה שמשתמשים כותבים הוא דעתם בלבד ולא ייעוץ השקעות.<br><br>
  <b>פרטיות</b><br>
  נשמרים: כתובת המייל, שם המשתמש, מועד אישור הכללים, והפוסטים, התגובות, הלייקים, הדיווחים והחסימות שלך. הסיסמה נשמרת בצורה מוצפנת ואיש לא רואה אותה. המידע נשמר בשירות Supabase. כשהבדיקה נגד רובוטים פעילה, Cloudflare מקבלת נתונים טכניים כמו כתובת ה-IP.<br><br>
  חברי הקהילה רואים את שם המשתמש ואת מה שפרסמת, לא את המייל. מנהל האתר יכול לראות את המייל. אפשר למחוק את החשבון ואת כל התוכן שלו בלשונית "אני".<br><br>
  פניות ומחיקות: <span dir="ltr">${esc(BACKEND.contact)}</span>`);

const itemMenu = (kind, i) => {
  const key = `${kind}:${i.id}`, a = `data-kind="${kind}" data-id="${i.id}"`;
  if (SOC.ask === key) return `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${i.mine
    ? small(`data-soc="del" ${a}`, 'כן, למחוק')
    : [['scam', 'הונאה'], ['abuse', 'פגיעה'], ['private', 'מידע פרטי'], ['other', 'אחר']].map(([r, t]) => small(`data-soc="report" data-reason="${r}" ${a}`, 'דווח: ' + t)).join('') + small(`data-soc="block" ${a}`, '🚫 חסום משתמש')}
    ${small('data-soc="ask" data-key=""', 'ביטול')}</div>`;
  return '';
};
const postCard = (p, open) => `<div class="card"><b>${esc(p.by)}</b> <span class="muted" style="font-size:13px">${ago(p.at)}${p.sym ? ` · ${esc(p.sym)}` : ''}${p.hidden ? ' · מוסתר עד לבדיקה' : ''}</span>
  <div dir="auto" style="margin:6px 0 10px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-line">${esc(p.body)}</div>
  <div style="display:flex;gap:8px">${small(`data-soc="like" data-id="${p.id}" aria-pressed="${p.liked}" aria-label="לייק"`, `${p.liked ? '❤️' : '🤍'} ${p.likes}`, p.liked)}
  ${open ? '' : small(`data-soc="open" data-id="${p.id}" aria-label="תגובות"`, `💬 ${p.comments}`)}
  ${small(`data-soc="ask" data-key="post:${p.id}" aria-label="עוד פעולות"`, p.mine ? '🗑️' : '⋯')}</div>${itemMenu('post', p)}</div>`;

function socGuest() {
  const robot = BACKEND.captcha ? '<div class="robot" style="min-height:65px;margin-top:10px"></div>' : '';
  return `<section data-sec="כניסה"><div class="card" data-form>${field('inMail', 'מייל', 'email', 'autocomplete="email" dir="ltr"')}
      ${field('inPass', 'סיסמה', 'password', 'autocomplete="current-password" dir="ltr"')}${robot}${noteLine()}
      <button class="pill" data-soc="login" style="width:100%">כניסה</button>
      <p class="muted" style="font-size:13px;margin-top:8px">שכחת סיסמה? כתוב ל-<span dir="ltr">${esc(BACKEND.contact)}</span></p></div></section>
    <section data-sec="הרשמה"><div class="card" data-form>${field('upName', 'שם משתמש, גלוי לכולם', 'text', 'maxlength="20" autocomplete="username"')}
      ${field('upMail', 'מייל, לא גלוי לחברים', 'email', 'autocomplete="email" dir="ltr"')}
      ${field('upPass', 'סיסמה, לפחות 10 תווים', 'password', 'autocomplete="new-password" minlength="10" dir="ltr"')}
      <label style="display:flex;gap:10px;align-items:center;margin-top:10px;font-size:14px;min-height:44px"><input id="upOk" type="checkbox" style="width:24px;height:24px;flex:none">אני מעל גיל 18 ומסכים לכללים ולפרטיות</label>
      ${robot}${noteLine()}<button class="pill" data-soc="signup" style="width:100%">הרשמה</button></div></section>
    <section data-sec="כללים">${RULES()}</section>`;
}

function socMember() {
  const t = SOC.thread;
  const feed = t ? `<div style="margin-bottom:10px">${small('data-soc="back"', '→ חזרה לפיד')}</div>${postCard(t.post, true)}
      ${t.comments.map(c => `<div class="card"><b>${esc(c.by)}</b> <span class="muted" style="font-size:13px">${ago(c.at)}</span>
        <div dir="auto" style="margin:4px 0 8px;overflow-wrap:anywhere;white-space:pre-line">${esc(c.body)}</div>${small(`data-soc="ask" data-key="comment:${c.id}" aria-label="עוד פעולות"`, c.mine ? '🗑️' : '⋯')}${itemMenu('comment', c)}</div>`).join('')}
      <div style="grid-column:1/-1;display:flex;gap:8px;margin-bottom:8px"><input id="reply" maxlength="300" aria-label="תגובה" placeholder="כתוב תגובה" style="flex:1;min-width:0;height:44px;padding:0 12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"><button class="pill" data-soc="comment" style="padding:8px 18px">שלח</button></div>`
    : !SOC.posts ? empty('טוען...') : SOC.posts.map(p => postCard(p)).join('') + (SOC.posts.length && SOC.more ? `<div class="card" style="text-align:center">${small('data-soc="more"', 'פוסטים ישנים יותר')}</div>` : '') || empty('עוד אין פוסטים. תהיה הראשון.');
  const last = guesses.at(-1);
  return `<section data-sec="פיד">${feed}</section>
    <section data-sec="לכתוב"><div class="card" data-form><textarea id="body" maxlength="500" aria-label="פוסט חדש" placeholder="מה אתה חושב? דעה, שאלה או משהו שלמדת" style="width:100%;height:130px;padding:12px;border-radius:16px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px;font-family:inherit;resize:none"></textarea>
      <select id="postSym" aria-label="מניה" style="width:100%;height:44px;margin-top:8px;padding:0 12px;border-radius:14px;border:1px solid #ffffff33;background:#1a2040;color:#fff;font-size:15px"><option value="">בלי מניה</option>${Object.keys(NAMES).map(s => `<option>${s}</option>`).join('')}</select>
      ${last ? `<div style="margin-top:8px">${small('data-soc="guess"', '🔮 הוסף את הניחוש האחרון שלי')}</div>` : ''}
      ${noteLine()}<button class="pill" data-soc="post" style="width:100%">פרסם</button>
      <p class="muted" style="font-size:13px;margin-top:8px">בלי קישורים ובלי הבטחות לרווח. הפוסט הוא דעה שלך, לא ייעוץ.</p></div></section>
    <section data-sec="אני"><div class="card"><b>${esc(SOC.me.username)}</b><p class="muted">${SOC.me.posts} פוסטים${SOC.me.banned ? ' · החשבון הושעה מפרסום' : ''}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${small('data-soc="logout"', 'התנתקות')}${SOC.ask === 'account' ? small('data-soc="erase"', 'כן, למחוק הכול לצמיתות', true) + small('data-soc="ask" data-key=""', 'ביטול') : small('data-soc="ask" data-key="account"', 'מחיקת החשבון')}</div></div>
      ${fold('🔑 החלפת סיסמה', `${field('newPass', 'סיסמה חדשה, לפחות 10 תווים', 'password', 'autocomplete="new-password" dir="ltr"')}<button class="pill" data-soc="passwd" style="margin-top:12px">שמור</button>`)}
      ${SOC.me.blocked.length ? fold('🚫 משתמשים שחסמתי', SOC.me.blocked.map(n => `<p style="margin-bottom:8px">${esc(n)} ${small(`data-soc="unblock" data-name="${esc(n)}"`, 'בטל חסימה')}</p>`).join('')) : ''}${RULES()}</section>
    ${SOC.me.admin ? `<section data-sec="ניהול">${!SOC.queue ? empty('טוען...') : SOC.queue.map(q => `<div class="card"><b>${esc(q.by)}</b> <span class="muted">${q.n} דיווחים · ${q.reasons.map(r => ({ scam: 'הונאה', abuse: 'פגיעה', private: 'מידע פרטי', other: 'אחר' }[r])).join(', ')}${q.hidden ? ' · מוסתר' : ''}</span>
      <div dir="auto" style="margin:6px 0 10px;overflow-wrap:anywhere">${esc(q.body)}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${[['keep', '✅ תקין'], ['remove', '🗑️ מחק'], ['ban', '⛔ חסום ומחק הכול']].map(([w, l]) => small(`data-soc="mod" data-what="${w}" data-kind="${esc(q.kind)}" data-id="${q.id}"`, l)).join('')}</div></div>`).join('') || empty('אין דיווחים פתוחים.')}</section>` : ''}`;
}

VIEWS.community = () => {
  if (!socReady()) return '<h1>קהילה</h1>' + empty('הקהילה עוד לא חוברה.');
  if (session && !SOC.me) return `<h1>קהילה</h1>${SOC.note ? `<div class="card">${esc(SOC.note)}<br><br>${small('data-soc="retry"', 'נסה שוב')}</div>` : empty('מתחבר...')}`;
  const guest = !session;
  return `<h1>קהילה</h1>${!guest && SOC.note ? `<p class="down" role="alert" style="margin-bottom:8px;font-size:14px">${esc(SOC.note)}</p>` : ''}${guest ? socGuest() : socMember()}`;
};
MOODS.community = 'mood-recs';

let robotToken = '';
function drawRobot() {
  const box = [...document.querySelectorAll('.robot')].find(b => b.offsetParent);
  if (!box || box.dataset.on) return;
  if (!window.turnstile) {
    if (!document.getElementById('robotJs')) {
      const s = document.createElement('script');
      s.id = 'robotJs';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.onload = drawRobot;
      document.head.append(s);
    }
    return;
  }
  document.querySelectorAll('.robot').forEach(b => { b.replaceChildren(); delete b.dataset.on; });
  box.dataset.on = 1;
  robotToken = '';
  turnstile.render(box, { sitekey: BACKEND.captcha, theme: 'dark', size: 'flexible', callback: t => { robotToken = t; }, 'expired-callback': () => { robotToken = ''; } });
}
const robot = () => {
  if (!BACKEND.captcha) return {};
  if (!robotToken) throw new Error('חכה לסיום הבדיקה שאתה לא רובוט.');
  const t = robotToken;
  robotToken = '';
  return { gotrue_meta_security: { captcha_token: t } };
};

const redraw = () => { if (current === 'community') show('community'); };
async function socLoad() {
  if (!socReady() || !session || SOC.loading) return;
  SOC.loading = true;
  try {
    SOC.me = await rpc('me');
    if (!SOC.me) { keepSession(null); throw new Error(SOC_ERR.E_LOGIN); }
    SOC.posts = await rpc('feed');
    SOC.more = SOC.posts.length === 30;
    if (SOC.me.admin) SOC.queue = await rpc('admin_queue');
    SOC.note = '';
  } catch (e) { SOC.note = e.message; }
  SOC.loading = false;
  redraw();
}
const reopen = async id => { SOC.thread = await rpc('thread', { post: id }); };
const val = id => document.getElementById(id)?.value ?? '';

const SOC_DO = {
  async login() {
    keepSession(await socFetch('/auth/v1/token?grant_type=password', { email: val('inMail').trim(), password: val('inPass'), ...robot() }));
    await socLoad();
  },
  async signup() {
    const username = val('upName').trim(), password = val('upPass');
    if (!/^[A-Za-z0-9_א-ת]{3,20}$/.test(username)) throw new Error('שם משתמש: 3 עד 20 אותיות, מספרים או קו תחתון, בלי רווחים.');
    if (password.length < 10) throw new Error('הסיסמה צריכה לפחות 10 תווים.');
    if (!document.getElementById('upOk').checked) throw new Error('צריך לאשר את הכללים והגיל.');
    if (!await socFetch('/rest/v1/rpc/username_free', { n: username })) throw new Error('השם תפוס או לא מותר.');
    const r = await socFetch('/auth/v1/signup', { email: val('upMail').trim(), password, data: { username, terms: true }, ...robot() });
    if (!r?.access_token) throw new Error('כמעט סיימת. אם זה חשבון חדש, אשר את המייל ואז היכנס.');
    keepSession(r);
    await socLoad();
  },
  async logout() {
    try { await socFetch('/auth/v1/logout?scope=local', {}, await token()); } catch (e) {}
    keepSession(null);
    Object.assign(SOC, { me: null, posts: null, thread: null, queue: null });
  },
  async retry() { SOC.note = ''; await socLoad(); },
  async post() {
    await rpc('post_add', { body: val('body'), sym: val('postSym') || null });
    SOC.thread = null;
    uiPick.community = 'פיד';
    uiPage['communityפיד'] = 0;
    await socLoad();
  },
  async comment() { const id = SOC.thread.post.id; await rpc('comment_add', { post: id, body: val('reply') }); await reopen(id); },
  async like(d) {
    const id = +d.id;
    await rpc('like_toggle', { post: id });
    const p = [SOC.thread?.post, ...SOC.posts].filter(x => x?.id === id);
    new Set(p).forEach(x => { x.liked = !x.liked; x.likes += x.liked ? 1 : -1; });
  },
  async open(d) { uiPage['communityפיד'] = 0; await reopen(+d.id); },
  async back() { SOC.thread = null; uiPage['communityפיד'] = 0; SOC.posts = await rpc('feed'); SOC.more = SOC.posts.length === 30; },
  async more() { const old = await rpc('feed', { before: SOC.posts.at(-1).id }); SOC.posts.push(...old); SOC.more = old.length === 30; },
  async ask(d) { SOC.ask = SOC.ask === d.key ? '' : d.key; return 'keep'; },
  async del(d) { await rpc('item_delete', { kind: d.kind, item: +d.id }); await this.after(d); },
  async report(d) { await rpc('item_report', { kind: d.kind, item: +d.id, reason: d.reason }); SOC.note = 'תודה, הדיווח נשלח למנהל.'; return 'note'; },
  async block(d) { await rpc('block_author', { kind: d.kind, item: +d.id }); SOC.me = await rpc('me'); await this.after(d); },
  async after(d) { if (d.kind === 'comment' && SOC.thread) await reopen(SOC.thread.post.id); else { SOC.thread = null; SOC.posts = await rpc('feed'); } },
  async unblock(d) { await rpc('unblock', { n: d.name }); await socLoad(); },
  async mod(d) { await rpc('admin_act', { kind: d.kind, item: +d.id, what: d.what }); await socLoad(); },
  async erase() { await rpc('account_delete'); keepSession(null); Object.assign(SOC, { me: null, posts: null, thread: null, queue: null, note: 'החשבון נמחק.' }); return 'note'; },
  async passwd() {
    if (val('newPass').length < 10) throw new Error('הסיסמה צריכה לפחות 10 תווים.');
    await socFetch('/auth/v1/user', { password: val('newPass') }, await token(), 'PUT');
    SOC.note = 'הסיסמה הוחלפה.';
    return 'note';
  },
};

const socBox = document.getElementById('screen');
socBox.addEventListener('click', async e => {
  if (e.target.closest('.subtabs')) setTimeout(drawRobot);
  const b = e.target.closest('[data-soc]');
  if (!b || b.disabled) return;
  const d = { ...b.dataset };
  if (d.soc === 'guess') {
    const g = guesses.at(-1), t = document.getElementById('body');
    t.value = `${t.value} ניחשתי ש-${g.sym} ${g.up ? 'תעלה' : 'תרד'} (${SPANS[g.n]}, ביטחון ${g.conf}%). ${g.why || ''}`.trim().slice(0, 500);
    if (NAMES[g.sym]) document.getElementById('postSym').value = g.sym;
    return;
  }
  const keep = Object.fromEntries([...socBox.querySelectorAll('input[id],textarea[id],select[id]')].map(i => [i.id, i.type === 'checkbox' ? i.checked : i.value]));
  b.disabled = true;
  let failed = false, res;
  SOC.note = '';
  try { res = await SOC_DO[d.soc](d); } catch (err) { failed = true; SOC.note = err.message; }
  if (res !== 'keep' && !failed) SOC.ask = '';
  redraw();
  if (failed || res === 'keep') Object.entries(keep).forEach(([id, v]) => {
    const i = document.getElementById(id);
    if (i) i.type === 'checkbox' ? i.checked = v : i.value = v;
  });
});

const socTab = document.createElement('button');
socTab.dataset.tab = 'community';
socTab.innerHTML = `<svg viewBox="0 0 48 48" class="ico"><defs><linearGradient id="g8" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a4a"/><stop offset="1" stop-color="#ff5dc8"/></linearGradient></defs>
  <circle cx="17" cy="17" r="8" fill="url(#g8)"/><circle cx="33" cy="20" r="6.5" fill="url(#g8)" opacity=".7"/><path d="M4 40 Q5 27 17 27 Q29 27 30 40 Z" fill="url(#g8)"/><path d="M32 40 Q32 33 29 29 Q44 26 45 40 Z" fill="url(#g8)" opacity=".7"/></svg><label>קהילה</label>`;
socTab.addEventListener('click', () => { SOC.note = ''; SOC.ask = ''; show('community'); socLoad(); });
document.querySelector('.tabs').insertBefore(socTab, document.querySelector('.tabs [data-tab=settings]'));
const socStyle = document.createElement('style');
socStyle.textContent = '@media(max-width:899px){.tabs button{font-size:9.5px!important}.tabs .ico{width:28px!important;height:28px!important}}';
document.head.append(socStyle);
new MutationObserver(() => { if (current === 'community' && socReady() && BACKEND.captcha && !session) drawRobot(); }).observe(socBox, { childList: true });
