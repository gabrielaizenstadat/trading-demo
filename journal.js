let trades = [];
try { const t = JSON.parse(localStorage.getItem('journal')); if (Array.isArray(t)) trades = t; } catch (e) {}
const JR = { side: 'long', feel: 'calm', closing: null, endFeel: 'calm', rule: null, ask: null, note: '', draft: {} };
const FEELS = { calm: '😌 רגוע', sure: '😎 בטוח', fomo: '🏃 פחד לפספס', fear: '😨 פחד', revenge: '😡 להחזיר הפסד', bored: '🥱 שעמום' };
const saveTrades = () => { try { localStorage.setItem('journal', JSON.stringify(trades)); return true; } catch (e) { return false; } };

const money = (x, plus) => `<span dir="ltr">${x < 0 ? '-' : plus && x > 0 ? '+' : ''}$${Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>`;
const tone = x => x > 0 ? 'up' : x < 0 ? 'down' : 'muted';
const riskOf = t => Math.abs(t.entry - t.stop) * t.qty;
const profit = (t, price, fees = 0) => (price - t.entry) * (t.side === 'long' ? 1 : -1) * t.qty - fees;
const result = t => profit(t, t.exit, t.fees);
const priceOf = s => DATA.stocks.find(x => x.sym === s)?.price;
const today = () => new Date().toDateString();
const isDone = t => t.exit != null;
const lostToday = () => -trades.filter(t => isDone(t) && new Date(t.end).toDateString() === today()).reduce((a, t) => a + result(t), 0);

const jField = (id, label, type = 'number', extra = '') => `<label style="flex:1;min-width:0;font-size:13px">${label}
  <input id="${id}" type="${type}" ${type === 'number' ? 'inputmode="decimal" min="0" step="any" dir="ltr"' : ''} ${extra} value="${esc(JR.draft[id] ?? '')}" style="display:block;width:100%;height:42px;margin-top:3px;padding:0 10px;border-radius:12px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"></label>`;
const jRow = (...x) => `<div style="display:flex;gap:8px;margin-top:8px">${x.join('')}</div>`;
const jBtn = (attrs, label, on) => `<button ${attrs} aria-pressed="${!!on}" style="min-height:40px;padding:6px 12px;border-radius:99px;border:1px solid ${on ? '#6d7cff' : '#ffffff22'};background:${on ? '#6d7cff55' : '#ffffff10'};color:inherit;font-size:14px;white-space:nowrap">${label}</button>`;
const feels = (attr, now) => `<div style="display:flex;gap:6px;overflow-x:auto;margin-top:8px;padding-bottom:4px">${Object.entries(FEELS).map(([k, t]) => jBtn(`${attr}="${k}"`, t, now === k)).join('')}</div>`;
const jNote = () => `<p id="jNote" class="down" role="alert" style="min-height:18px;font-size:13px;margin:4px 0">${esc(JR.note)}</p>`;

function newForm() {
  const stopDay = lostToday() >= prefs.cap * 0.02;
  return `<div class="card" data-form>
    ${stopDay ? `<p class="down" style="margin-bottom:8px;font-size:14px"><b>הפסדת היום ${money(lostToday())}, שהם 2% מהתיק או יותר.</b> עדיף לעצור עד מחר.</p>` : ''}
    <div style="display:flex;gap:8px;align-items:end">${jField('jSym', 'סימול', 'text', 'list="jList" maxlength="24" dir="ltr" autocapitalize="characters"')}
      <datalist id="jList">${Object.keys(NAMES).map(s => `<option value="${s}">`).join('')}</datalist>
      ${jBtn('data-jside="long"', '📈 לונג', JR.side === 'long')}${jBtn('data-jside="short"', '📉 שורט', JR.side === 'short')}</div>
    ${jRow(jField('jEntry', 'מחיר כניסה'), jField('jStop', 'סטופ'))}
    ${jRow(jField('jTarget', 'יעד, לא חובה'), jField('jQty', 'כמות'))}
    <p id="jMath" class="muted" style="font-size:13px;margin-top:8px;min-height:36px"></p>
    ${jBtn('data-jcalc', `🧮 חשב כמות לפי סיכון של ${RISKS[prefs.risk][1]}%`)}
    <input id="jWhy" maxlength="300" aria-label="למה נכנסת" placeholder="למה נכנסת? משפט אחד" value="${esc(JR.draft.jWhy ?? '')}" style="width:100%;height:42px;margin-top:8px;padding:0 10px;border-radius:12px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px">
    ${feels('data-jfeel', JR.feel)}${jNote()}
    <button class="pill" data-jopen style="width:100%">📓 רשום עסקה</button></div>`;
}

function closeForm(t) {
  return `<div class="card" data-form><b>סוגרים: ${esc(t.sym)}</b> <span class="muted">${t.side === 'long' ? 'לונג' : 'שורט'}, ${t.qty} יחידות, כניסה <span dir="ltr">$${t.entry}</span></span>
    ${jRow(jField('jExit', 'מחיר יציאה'), jField('jFees', 'עמלות בדולרים'))}
    <p id="jEnd" style="margin-top:8px;min-height:22px"></p>
    <p style="margin-top:6px;font-size:14px">פעלת לפי הכלל שלך?</p>
    <div style="display:flex;gap:8px;margin-top:6px">${jBtn('data-jrule="1"', '✅ כן', JR.rule === true)}${jBtn('data-jrule="0"', '❌ לא', JR.rule === false)}</div>
    <p style="margin-top:8px;font-size:14px">איך הרגשת ביציאה?</p>${feels('data-jend', JR.endFeel)}
    <input id="jLesson" maxlength="300" aria-label="מה למדת" placeholder="מה למדת? משפט אחד" value="${esc(JR.draft.jLesson ?? '')}" style="width:100%;height:42px;margin-top:8px;padding:0 10px;border-radius:12px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px">
    ${jNote()}<div style="display:flex;gap:8px"><button class="pill" data-jclose style="flex:1">סגור עסקה</button>${jBtn('data-jback', 'ביטול')}</div></div>`;
}

const delBtn = t => JR.ask === t.id ? jBtn(`data-jdel="${t.id}"`, 'כן, למחוק') + jBtn('data-jask=""', 'ביטול') : jBtn(`data-jask="${t.id}" aria-label="מחיקה"`, '🗑️');
function openCard(t) {
  const p = priceOf(t.sym), now = p ? profit(t, p) : null;
  const hit = p && (t.side === 'long' ? p <= t.stop : p >= t.stop);
  return `<div class="card"><b>${esc(t.sym)}</b> ${t.side === 'long' ? '📈 לונג' : '📉 שורט'} <span class="muted">${new Date(t.start).toLocaleDateString('he-IL')}</span>
    <div style="margin:4px 0">${now == null ? '<span class="muted">אין מחיר עדכני לסימול הזה</span>' : `<b class="${tone(now)}">${money(now, true)}</b> <span class="muted">לפי מחיר אחרון <span dir="ltr">$${p}</span></span>`}</div>
    ${hit ? '<p class="down" style="font-size:14px">המחיר עבר את הסטופ שקבעת.</p>' : ''}
    <div class="muted" style="font-size:13px">${t.qty} יח', כניסה <span dir="ltr">$${t.entry}</span>, סטופ <span dir="ltr">$${t.stop}</span>${t.target ? `, יעד <span dir="ltr">$${t.target}</span>` : ''}${t.why ? '<br>' + esc(t.why) : ''}</div>
    <div style="display:flex;gap:8px;margin-top:8px">${jBtn(`data-jend-open="${t.id}"`, 'סגור עסקה')}${delBtn(t)}</div></div>`;
}
function doneCard(t) {
  const r = result(t);
  return `<div class="card"><b>${esc(t.sym)}</b> ${t.side === 'long' ? 'לונג' : 'שורט'} · <b class="${tone(r)}">${money(r, true)}</b> <span class="muted"><span dir="ltr">${(r / riskOf(t)).toFixed(1)}R</span> · ${new Date(t.end).toLocaleDateString('he-IL')}</span>
    <div class="muted" style="font-size:13px;margin-top:4px">${t.rule ? '✅ לפי הכלל' : '❌ לא לפי הכלל'} · כניסה: ${FEELS[t.feel]} · יציאה: ${FEELS[t.endFeel]}${t.why ? '<br>סיבה: ' + esc(t.why) : ''}${t.lesson ? '<br>לקח: ' + esc(t.lesson) : ''}</div>
    <div style="display:flex;gap:8px;margin-top:8px">${delBtn(t)}</div></div>`;
}

const sum = l => l.reduce((a, t) => a + result(t), 0);
const winRate = l => Math.round(l.filter(t => result(t) > 0).length / l.length * 100);
function statCards(done) {
  if (!done.length) return empty('אחרי שתסגור עסקה ראשונה תראה כאן את התמונה המלאה.');
  const list = [...done].sort((a, b) => a.end - b.end), rs = list.map(t => result(t) / riskOf(t));
  let bal = prefs.cap, peak = bal, fall = 0;
  const curve = [bal, ...list.map(t => { bal += result(t); peak = Math.max(peak, bal); fall = Math.max(fall, peak > 0 ? (peak - bal) / peak * 100 : 0); return bal; })];
  const lo = Math.min(...curve), hi = Math.max(...curve), y = v => 38 - (v - lo) / (hi - lo || 1) * 34;
  const path = curve.map((v, i) => `${i ? 'L' : 'M'}${(i / (curve.length - 1) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join('');
  const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
  return `<div class="card"><div style="display:flex;justify-content:space-around;text-align:center">
      ${[[money(sum(list), true), 'רווח כולל', tone(sum(list))], [winRate(list) + '%', 'הצלחות', ''], [`<span dir="ltr">${avg > 0 ? '+' : ''}${avg.toFixed(2)}R</span>`, 'ממוצע לעסקה', tone(avg)]].map(([v, l, c]) => `<div><div class="${c}" style="font-size:22px;font-weight:800">${v}</div><div class="muted" style="font-size:13px">${l}</div></div>`).join('')}</div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" width="100%" height="110" role="img" aria-label="שווי התיק לאורך העסקאות" style="margin-top:12px;direction:ltr"><path d="M0 ${y(prefs.cap)}H100" stroke="#ffffff44" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><path d="${path}" fill="none" stroke="#6d7cff" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
      <div dir="ltr" class="muted" style="display:flex;justify-content:space-between;font-size:13px"><span>$${Math.round(prefs.cap).toLocaleString('en-US')}</span><span>$${Math.round(bal).toLocaleString('en-US')}</span></div>
      <p class="muted" style="font-size:13px;margin-top:6px">הירידה הגדולה ביותר משיא: ${fall.toFixed(1)}%. R הוא הסכום שסיכנת בעסקה. ${list.length < 30 ? `יש רק ${list.length} עסקאות, ועד 30 לפחות זה יכול להיות מזל.` : ''}</p></div>`;
}
function insight(done) {
  if (done.length < 5) return done.length ? `<div class="card muted">עוד ${5 - done.length} עסקאות סגורות, ותראה כאן מה עובד אצלך ומה לא.</div>` : '';
  const table = (title, key, name) => {
    const g = {};
    done.forEach(t => { (g[key(t)] ||= []).push(t); });
    return `<b>${title}</b>${Object.entries(g).sort((a, b) => sum(b[1]) - sum(a[1])).map(([k, l]) => `<div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px"><span>${name(k)}</span><span>${l.length} עסקאות · ${winRate(l)}% · <span class="${tone(sum(l))}">${money(sum(l), true)}</span></span></div>`).join('')}<br>`;
  };
  const off = done.filter(t => !t.rule), worst = Object.keys(FEELS).map(f => [f, done.filter(t => t.feel === f)]).filter(([, l]) => l.length >= 2 && sum(l) < 0).sort((a, b) => sum(a[1]) - sum(b[1]))[0];
  const tips = [off.length && sum(off) < 0 && `עסקאות שלא לפי הכלל עלו לך ${money(-sum(off))}.`, worst && `ההרגשה הכי יקרה בכניסה: ${FEELS[worst[0]]}, ${money(sum(worst[1]))}.`].filter(Boolean);
  return `${tips.length ? `<div class="card" style="border-color:#b66dff"><b>🔎 שים לב</b><p style="margin-top:6px">${tips.join('<br>')}</p></div>` : ''}
    ${fold('📊 פירוט מלא', table('לפי הכלל?', t => t.rule, k => k === 'true' ? '✅ כן' : '❌ לא') + table('הרגשה בכניסה', t => t.feel, k => FEELS[k]) + table('כיוון', t => t.side, k => k === 'long' ? '📈 לונג' : '📉 שורט') + table('סימול', t => t.sym, esc))}`;
}

VIEWS.journal = () => {
  const open = trades.filter(t => !isDone(t)), done = trades.filter(isDone), c = open.find(t => t.id === JR.closing);
  return `<h1>יומן מסחר</h1><section data-sec="עסקה">${c ? closeForm(c) : newForm()}</section>
    <section data-sec="פתוחות">${open.map(openCard).reverse().join('') || empty('אין עסקאות פתוחות.')}</section>
    <section data-sec="סיכום">${statCards(done)}${insight(done)}</section>
    <section data-sec="עבר">${[...done].sort((a, b) => b.end - a.end).map(doneCard).join('') || empty('עוד אין עסקאות סגורות.')}
      ${fold('💾 גיבוי וייצוא', `היומן נשמר רק במכשיר הזה. כדאי לגבות פעם בשבוע.<br><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">${jBtn('data-jbackup', 'העתק גיבוי')}${jBtn('data-jcsv', 'הורד קובץ לאקסל')}</div>
        <textarea id="jRestore" aria-label="גיבוי לשחזור" placeholder="להדבקת גיבוי" style="width:100%;height:70px;border-radius:14px;padding:10px;background:#ffffff14;color:inherit"></textarea>${jBtn('data-jrestore', 'שחזר')} <span id="jMsg" role="status"></span>`)}</section>`;
};
MOODS.journal = 'mood-learn';

const num = id => { const v = parseFloat(document.getElementById(id)?.value); return Number.isFinite(v) ? v : null; };
function checkTrade() {
  const entry = num('jEntry'), stop = num('jStop'), target = num('jTarget'), qty = num('jQty'), up = JR.side === 'long';
  if (!(entry > 0) || !(stop > 0)) return { bad: 'צריך מחיר כניסה וסטופ. בלי סטופ אין עסקה.' };
  if (up ? stop >= entry : stop <= entry) return { bad: up ? 'בלונג הסטופ צריך להיות מתחת לכניסה.' : 'בשורט הסטופ צריך להיות מעל הכניסה.' };
  if (target != null && (target <= 0 || (up ? target <= entry : target >= entry))) return { bad: up ? 'בלונג היעד צריך להיות מעל הכניסה.' : 'בשורט היעד צריך להיות מתחת לכניסה.' };
  return { entry, stop, target, qty, gap: Math.abs(entry - stop), bad: qty > 0 ? '' : 'צריך כמות. אפשר ללחוץ על חישוב.' };
}
function jMath() {
  const m = document.getElementById('jMath'), e = document.getElementById('jEnd');
  if (m) {
    const t = checkTrade();
    if (!t.gap) m.textContent = num('jEntry') && num('jStop') ? t.bad : 'מלא כניסה וסטופ, ותראה כמה אתה מסכן.';
    else {
      const risk = t.gap * (t.qty || 0), share = risk / prefs.cap * 100;
      m.innerHTML = `${t.qty > 0 ? `<span class="${share > RISKS[prefs.risk][1] * 1.01 ? 'down' : ''}">בסיכון: ${money(risk)}, ${share.toFixed(1)}% מהתיק${share > RISKS[prefs.risk][1] * 1.01 ? '. יותר ממה שקבעת בהגדרות' : ''}</span>. ` : ''}${t.target ? `יחס סיכוי-סיכון: ${(Math.abs(t.target - t.entry) / t.gap).toFixed(1)} ל-1. ` : ''}${t.qty * t.entry > prefs.cap ? 'השווי גדול מהתיק, כלומר דורש מינוף.' : ''}`;
    }
  }
  if (e) {
    const t = trades.find(x => x.id === JR.closing), x = num('jExit');
    e.innerHTML = t && x > 0 ? `תוצאה: <b class="${tone(profit(t, x, num('jFees') || 0))}">${money(profit(t, x, num('jFees') || 0), true)}</b>` : '';
  }
}
const jIds = ['jSym', 'jEntry', 'jStop', 'jTarget', 'jQty', 'jWhy', 'jExit', 'jFees', 'jLesson'];
const keepDraft = () => jIds.forEach(id => { const i = document.getElementById(id); if (i) JR.draft[id] = i.value; });
const showJournal = () => { show('journal'); jMath(); };

const goodTrade = t => t && Number.isFinite(t.id) && /^[A-Z0-9.:!_-]{1,24}$/.test(t.sym) && ['long', 'short'].includes(t.side) && [t.entry, t.stop, t.qty].every(v => Number.isFinite(v) && v > 0) && t.entry !== t.stop
  && (t.target == null || t.target > 0) && FEELS[t.feel] && Number.isFinite(t.start) && (t.exit == null || (t.exit > 0 && Number.isFinite(t.fees) && Number.isFinite(t.end) && FEELS[t.endFeel]));
trades = trades.filter(goodTrade);

const jBox = document.getElementById('screen');
jBox.addEventListener('input', e => { if (jIds.includes(e.target.id)) jMath(); });
jBox.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b || current !== 'journal') return;
  const d = b.dataset, msg = t => { document.getElementById('jMsg').textContent = t; };
  if ('jcalc' in d) {
    const t = checkTrade();
    if (!t.gap) { document.getElementById('jNote').textContent = t.bad; return; }
    const q = Math.floor(prefs.cap * RISKS[prefs.risk][1] / 100 / t.gap + 1e-9);
    document.getElementById('jQty').value = q;
    document.getElementById('jNote').textContent = q ? '' : 'הסטופ רחוק מדי לתיק הזה. גם יחידה אחת מסכנת יותר ממה שקבעת.';
    return jMath();
  }
  if ('jbackup' in d) { try { await navigator.clipboard.writeText(JSON.stringify(trades)); msg('הועתק. שמור בהערות.'); } catch (x) { msg('ההעתקה נכשלה.'); } return; }
  if ('jcsv' in d) {
    const cell = v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const rows = [['תאריך כניסה', 'סימול', 'כיוון', 'כניסה', 'סטופ', 'יעד', 'כמות', 'יציאה', 'תאריך יציאה', 'עמלות', 'תוצאה', 'R', 'לפי הכלל', 'הרגשה בכניסה', 'הרגשה ביציאה', 'סיבה', 'לקח'],
      ...trades.map(t => [new Date(t.start).toISOString().slice(0, 10), t.sym, t.side, t.entry, t.stop, t.target, t.qty, t.exit, t.end && new Date(t.end).toISOString().slice(0, 10), t.fees, isDone(t) ? +result(t).toFixed(2) : '', isDone(t) ? +(result(t) / riskOf(t)).toFixed(2) : '', isDone(t) ? (t.rule ? 'כן' : 'לא') : '', FEELS[t.feel], FEELS[t.endFeel], t.why, t.lesson])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = 'journal.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  if ('jrestore' in d) {
    try {
      const l = JSON.parse(document.getElementById('jRestore').value);
      if (!Array.isArray(l) || !l.every(goodTrade)) throw 0;
      const have = new Set(trades.map(t => t.id));
      trades = [...trades, ...l.filter(t => !have.has(t.id))].sort((a, z) => a.id - z.id);
      saveTrades();
      return showJournal();
    } catch (x) { return msg('זה לא גיבוי תקין.'); }
  }
  keepDraft();
  JR.note = '';
  if (d.jside) JR.side = d.jside;
  else if (d.jfeel) JR.feel = d.jfeel;
  else if (d.jend) JR.endFeel = d.jend;
  else if (d.jrule) JR.rule = d.jrule === '1';
  else if ('jask' in d) JR.ask = d.jask ? +d.jask : null;
  else if (d.jdel) { trades = trades.filter(t => t.id !== +d.jdel); JR.ask = null; if (JR.closing === +d.jdel) JR.closing = null; saveTrades(); }
  else if (d.jendOpen) {
    const t = trades.find(x => x.id === +d.jendOpen);
    Object.assign(JR, { closing: t.id, rule: null, endFeel: 'calm' });
    Object.assign(JR.draft, { jExit: priceOf(t.sym) ?? '', jFees: '0', jLesson: '' });
    uiPick.journal = 'עסקה';
  } else if ('jback' in d) JR.closing = null;
  else if ('jopen' in d) {
    const t = checkTrade(), sym = (JR.draft.jSym || '').trim().toUpperCase();
    if (!/^[A-Z0-9]+([.:!_-][A-Z0-9.!_-]+)?$/.test(sym)) JR.note = 'כתוב סימול באנגלית, למשל TSLA.';
    else if (t.bad) JR.note = t.bad;
    else if (!(JR.draft.jWhy || '').trim()) JR.note = 'כתוב סיבה במשפט אחד. אם קשה, אולי אין סיבה טובה.';
    else {
      trades.push({ id: Date.now(), sym, side: JR.side, entry: t.entry, stop: t.stop, target: t.target, qty: t.qty, why: JR.draft.jWhy.trim(), feel: JR.feel, start: Date.now() });
      if (saveTrades()) { JR.draft = {}; JR.feel = 'calm'; uiPick.journal = 'פתוחות'; }
      else { trades.pop(); JR.note = 'הדפדפן חוסם שמירה, ולכן העסקה לא נרשמה.'; }
    }
  } else if ('jclose' in d) {
    const t = trades.find(x => x.id === JR.closing), exit = num('jExit'), fees = num('jFees') ?? 0;
    if (!(exit > 0) || fees < 0) JR.note = 'צריך מחיר יציאה תקין.';
    else if (JR.rule === null) JR.note = 'סמן אם פעלת לפי הכלל.';
    else {
      Object.assign(t, { exit, fees, rule: JR.rule, endFeel: JR.endFeel, lesson: (JR.draft.jLesson || '').trim(), end: Date.now() });
      saveTrades();
      JR.closing = null; JR.draft = {};
      uiPick.journal = 'סיכום';
    }
  } else return;
  showJournal();
});

const jTab = document.createElement('button');
jTab.dataset.tab = 'journal';
jTab.innerHTML = `<svg viewBox="0 0 48 48" class="ico"><defs><linearGradient id="g9" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#27d9c0"/><stop offset="1" stop-color="#4c7dff"/></linearGradient></defs>
  <rect x="9" y="6" width="30" height="36" rx="9" fill="url(#g9)"/><rect x="9" y="6" width="8" height="36" rx="4" fill="#fff" opacity=".35"/><path d="M21 30 L26 24 L30 27 L35 18" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><label>יומן</label>`;
jTab.addEventListener('click', () => { JR.note = ''; JR.ask = null; showJournal(); });
const oldReports = document.querySelector('.tabs [data-tab=reports]');
oldReports.after(jTab);
oldReports.remove();
document.addEventListener('DOMContentLoaded', () => {
  const news = VIEWS.news;
  VIEWS.news = () => {
    const box = document.createElement('div');
    box.innerHTML = VIEWS.reports();
    box.querySelector('h1').remove();
    return `${news()}<section data-sec="דוחות">${box.innerHTML}</section>`;
  };
});
