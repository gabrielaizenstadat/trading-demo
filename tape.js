const TAPE = { sym: '', bars: [], pick: -1, vault: null, note: '', busy: false };
const deviceGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const devicePut = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); return true; } catch (e) { return false; } };
const pc1 = x => `<span dir="ltr">${x > 0 ? '+' : ''}${x.toFixed(1)}%</span>`;
const dol = x => `<span dir="ltr">$${x.toFixed(2)}</span>`;
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;

/* Uses only the candle and what came before it, so it never gives away the future. */
function candleStory(bars, i, real) {
  const b = bars[i], p = bars[i - 1], all = b.h - b.l, body = Math.abs(b.c - b.o), up = b.c >= b.o;
  const topW = b.h - Math.max(b.o, b.c), lowW = Math.min(b.o, b.c) - b.l, out = [];
  const move = (b.c / b.o - 1) * 100;
  out.push(body / b.o < 0.0005 ? `<b>כמעט בלי שינוי.</b> המחיר התחיל ב-${dol(b.o)} וסיים ב-${dol(b.c)}.`
    : `<b class="${up ? 'up' : 'down'}">${up ? 'נר ירוק: הקונים היו חזקים יותר.' : 'נר אדום: המוכרים היו חזקים יותר.'}</b> התחיל ב-${dol(b.o)} וסיים ב-${dol(b.c)}, ${pc1(move)}.`);
  if (p) {
    const day = (b.c / p.c - 1) * 100, gap = (b.o / p.c - 1) * 100;
    if (Math.abs(gap) >= 1) out.push(`<b>קפיצה:</b> הוא נפתח ${gap > 0 ? 'גבוה' : 'נמוך'} מהסגירה הקודמת, ${pc1(gap)}. משהו השתנה בזמן שלא היה מסחר.`);
    if (Math.abs(day) >= 0.1 && Math.abs(move) >= 0.1 && day > 0 !== up) out.push(`<b>שים לב:</b> הנר ${up ? 'ירוק' : 'אדום'}, אבל מול הסגירה הקודמת המחיר דווקא ${day > 0 ? 'עלה' : 'ירד'}, ${pc1(day)}. הצבע משווה רק לפתיחה.`);
  }
  if (all > 0) {
    if (body < all * 0.12) out.push('<b>הצורה:</b> גוף דק מאוד. קונים ומוכרים משכו לשני הצדדים, ובסוף אף אחד לא ניצח.');
    else if (lowW >= body * 2 && topW < all * 0.2) out.push('<b>הצורה:</b> קו תחתון ארוך. המחיר נפל, וקונים הרימו אותו לפני הסוף.');
    else if (topW >= body * 2 && lowW < all * 0.2) out.push('<b>הצורה:</b> קו עליון ארוך. המחיר ניסה לעלות, והמוכרים החזירו אותו.');
    else if (body > all * 0.8) out.push(`<b>הצורה:</b> כמעט כולו גוף. ${up ? 'הקונים' : 'המוכרים'} שלטו מההתחלה ועד הסוף.`);
    else out.push('<b>הצורה:</b> נר רגיל, עם תנועה לשני הצדדים.');
  }
  const back = bars.slice(Math.max(0, i - 14), i);
  if (back.length >= 5) {
    const usual = mean(back.map(x => (x.h - x.l) / x.c)), size = usual ? all / b.c / usual : 1;
    out.push(size >= 1.6 ? `<b>הגודל:</b> התנועה גדולה פי ${size.toFixed(1)} מהרגיל לאחרונה. זה יום חריג.` : size <= 0.6 ? '<b>הגודל:</b> קטן מהרגיל. שוק רגוע, או מחכה למשהו.' : '<b>הגודל:</b> בערך כמו הרגיל לאחרונה.');
    const five = (bars[i - 1].c / bars[Math.max(0, i - 6)].c - 1) * 100;
    if (Math.abs(five) >= 3) out.push(`<b>מה היה לפניו:</b> ${five > 0 ? 'עלייה' : 'ירידה'} של <span dir="ltr">${Math.abs(five).toFixed(1)}%</span> בכמה הנרות הקודמים. ${five > 0 === up ? 'הנר הזה המשיך באותו כיוון.' : 'הנר הזה הלך נגד הכיוון. נר אחד לא מספיק כדי לדבר על שינוי מגמה.'}`);
  }
  const far = bars.slice(Math.max(0, i - 20), i);
  if (far.length === 20) {
    if (b.c > Math.max(...far.map(x => x.h))) out.push('<b>איפה הוא:</b> סגר מעל כל 20 הנרות הקודמים. לפעמים זה ממשיך, ולפעמים זו פריצת שווא.');
    else if (b.c < Math.min(...far.map(x => x.l))) out.push('<b>איפה הוא:</b> סגר מתחת לכל 20 הנרות הקודמים. לפעמים זה ממשיך, ולפעמים הוא חוזר.');
  }
  const vols = far.map(x => x.v).filter(x => x > 0);
  if (b.v > 0 && vols.length >= 10) {
    const r = b.v / mean(vols);
    out.push(r >= 1.5 ? `<b>נפח:</b> פי ${r.toFixed(1)} מהרגיל. הרבה השתתפו בתנועה.` : r <= 0.6 ? '<b>נפח:</b> נמוך מהרגיל. מעט השתתפו, אז התנועה אומרת פחות.' : '<b>נפח:</b> בערך רגיל.');
  }
  if (real && b.d) {
    const [y, m, d] = b.d.split('-'), found = DATA.news.filter(n => n.sym === TAPE.sym && n.when.startsWith(`${d}/${m}`)).slice(0, 2);
    if (found.length && Date.now() - new Date(b.d) < 150 * 864e5) out.push(`<b>מה פורסם סביב היום הזה:</b><br>${found.map(n => '• ' + esc(n.title)).join('<br>')}<br><span class="muted">זה לא מוכיח שזו הסיבה.</span>`);
  }
  return out.map(x => `<p style="margin-bottom:8px;line-height:1.6">${x}</p>`).join('') + '<p class="muted" style="font-size:13px">נר מתאר מה כבר קרה. הוא לא אומר מה יקרה מחר.</p>';
}

function drawTape() {
  const c = document.getElementById('tapeCanvas');
  if (!c || !c.offsetWidth || !TAPE.bars.length) return;
  const w = c.offsetWidth, h = c.offsetHeight, k = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d');
  c.width = w * k; c.height = h * k;
  g.scale(k, k);
  const { bars, from } = tapeView(w), hi = Math.max(...bars.map(b => b.h)), lo = Math.min(...bars.map(b => b.l)), gap = (w - 52) / bars.length;
  const y = v => 10 + (hi - v) / (hi - lo || 1) * (h - 30);
  g.font = '11px system-ui,sans-serif'; g.strokeStyle = '#ffffff1a'; g.fillStyle = '#98a2c3';
  for (let i = 0; i <= 3; i++) { const v = lo + (hi - lo) * i / 3; g.beginPath(); g.moveTo(0, y(v)); g.lineTo(w - 50, y(v)); g.stroke(); g.fillText(v.toFixed(1), w - 46, y(v) + 4); }
  const day = s => s.slice(8) + '/' + s.slice(5, 7);
  g.fillText(day(bars[0].d), 2, h - 4);
  if (bars.length > 8) { g.textAlign = 'right'; g.fillText(day(bars.at(-1).d), w - 52, h - 4); g.textAlign = 'left'; }
  bars.forEach((b, n) => {
    const x = n * gap + gap / 2, bw = Math.min(gap * 0.7, 26);
    if (from + n === TAPE.pick) { g.fillStyle = '#6d7cff55'; g.fillRect(n * gap, 0, gap, h - 18); }
    g.fillStyle = g.strokeStyle = b.c >= b.o ? '#27d980' : '#ff5d73';
    g.beginPath(); g.moveTo(x, y(b.h)); g.lineTo(x, y(b.l)); g.stroke();
    g.fillRect(x - bw / 2, y(Math.max(b.o, b.c)), bw, Math.max(1.5, Math.abs(y(b.o) - y(b.c))));
  });
}
/* Fewer candles on a narrow screen, so a finger can hit one. */
function tapeView(w) {
  const n = w < 500 ? 40 : 90;
  if (TAPE.end == null || TAPE.end > TAPE.bars.length) TAPE.end = TAPE.bars.length;
  if (TAPE.pick >= TAPE.end) TAPE.end = Math.min(TAPE.bars.length, TAPE.pick + 1);
  if (TAPE.pick >= 0 && TAPE.pick < TAPE.end - n) TAPE.end = TAPE.pick + n;
  const from = Math.max(0, TAPE.end - n);
  return { from, bars: TAPE.bars.slice(from, TAPE.end) };
}

const cleanBars = l => l.filter(b => /^\d{4}-\d\d-\d\d$/.test(b.d) && [b.o, b.h, b.l, b.c].every(v => Number.isFinite(v) && v > 0)).sort((a, b) => a.d < b.d ? -1 : 1);
async function loadBars(sym) {
  const day = new Date().toISOString().slice(0, 10), key = deviceGet('avKey');
  TAPE.vault ??= await get('candles.json', {});
  let old = null, note = '';
  try { old = JSON.parse(deviceGet('bars:' + sym)); } catch (e) {}
  if (key && old?.day !== day) {
    try {
      const j = await (await fetch(`https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(sym)}&outputsize=compact&apikey=${encodeURIComponent(key)}`)).json();
      const t = j['Time Series (Daily)'];
      if (!t) throw 0;
      old = { day, bars: cleanBars(Object.entries(t).map(([d, x]) => ({ d, o: +x['1. open'], h: +x['2. high'], l: +x['3. low'], c: +x['4. close'], v: +x['5. volume'] }))) };
      devicePut('bars:' + sym, JSON.stringify(old));
    } catch (e) { note = 'Alpha Vantage לא החזיר נתונים. אולי המפתח שגוי, או שנגמרו 25 הבקשות של היום.'; }
  }
  const map = {};
  Object.entries(TAPE.vault).forEach(([d, v]) => { const x = v[sym]; if (x) map[d] = { d, o: x[0], h: x[1], l: x[2], c: x[3] }; });
  (old?.bars || []).forEach(b => { map[b.d] = b; });
  return { bars: cleanBars(Object.values(map)), note };
}
async function openTape(sym) {
  TAPE.sym = sym; TAPE.busy = true; TAPE.bars = []; TAPE.note = '';
  tapeRefresh();
  const r = await loadBars(sym);
  if (TAPE.sym !== sym) return;
  Object.assign(TAPE, r, { busy: false, pick: r.bars.length - 1, end: r.bars.length });
  tapeRefresh();
}
function tapeText() {
  if (TAPE.busy) return '<p class="muted">טוען נרות...</p>';
  const b = TAPE.bars[TAPE.pick];
  if (!b) return `<p>${TAPE.note || 'עוד אין נרות למניה הזאת.'}</p><p class="muted" style="margin-top:6px">הענן אוסף נר אחד ביום מסחר. כדי לראות מיד 100 ימים אחורה, צריך מפתח חינמי. ההסבר למטה, ב"100 ימים אחורה".</p>`;
  return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">${jBtn(`data-tapego="-1" aria-label="הנר הקודם" ${TAPE.pick ? '' : 'disabled'}`, '▶')}<b style="flex:1;text-align:center">${new Date(b.d + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}</b>${jBtn(`data-tapego="1" aria-label="הנר הבא" ${TAPE.pick < TAPE.bars.length - 1 ? '' : 'disabled'}`, '◀')}</div>
    ${candleStory(TAPE.bars, TAPE.pick, true)}${TAPE.note ? `<p class="muted">${TAPE.note}</p>` : ''}`;
}
function tapeRefresh() {
  const t = document.getElementById('tapeText');
  if (!t) return;
  t.innerHTML = tapeText();
  t.scrollTop = 0;
  document.querySelectorAll('[data-tapesym]').forEach(b => { b.style.background = b.dataset.tapesym === TAPE.sym ? '#6d7cff88' : '#ffffff10'; });
  drawTape();
}
const tapeKey = () => fold('📥 100 ימים אחורה', deviceGet('avKey')
  ? `המפתח שמור במכשיר הזה. כל מניה נטענת פעם אחת ביום.<br><br><button class="pill" data-avdrop style="padding:10px 18px;font-size:14px">מחק את המפתח</button>`
  : `1. נכנסים לאתר <a href="https://www.alphavantage.co/support/#api-key" target="_blank" rel="noopener" style="color:#9aa5ff">Alpha Vantage</a>, ממלאים את הטופס ומקבלים מפתח בחינם.<br>2. מדביקים אותו כאן.<br><br>
    <input id="avKey" dir="ltr" autocomplete="off" aria-label="מפתח Alpha Vantage" style="width:100%;height:46px;padding:0 12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px"><button class="pill" data-avsave style="width:100%;margin-top:10px">שמור</button>
    <br><br><span class="muted">עד 25 בקשות ביום, לשימוש אישי. המפתח והמחירים נשמרים רק במכשיר הזה.</span>`);

function candleSheet(html) {
  document.getElementById('sheet')?.remove();
  const s = document.createElement('div');
  s.id = 'sheet';
  s.setAttribute('role', 'dialog');
  s.setAttribute('aria-label', 'הסבר על הנר');
  s.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:#0008';
  s.innerHTML = `<div style="width:100%;max-width:640px;max-height:62dvh;overflow:auto;padding:18px;border-radius:26px 26px 0 0;background:#141b38;box-shadow:0 -10px 40px #000a"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:18px">🕯️ מה הנר הזה מספר</b><button class="pill" data-x style="padding:9px 16px;font-size:14px">סגור</button></div>${html}</div>`;
  s.onclick = e => { if (e.target === s || e.target.closest('[data-x]')) s.remove(); };
  document.body.append(s);
  s.querySelector('[data-x]').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  const stocks = VIEWS.stocks;
  VIEWS.stocks = () => `${stocks()}<section data-sec="נרות"><div data-set style="grid-column:1/-1;max-width:820px;width:100%">
    <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px">${Object.keys(NAMES).filter(visible).map(s => jBtn(`data-tapesym="${s}"`, NAMES[s], s === TAPE.sym)).join('')}</div>
    <canvas id="tapeCanvas" dir="ltr" role="img" aria-label="גרף נרות יומי. לחיצה על נר מסבירה אותו" style="display:block;width:100%;height:clamp(140px,28dvh,340px);margin-top:6px;border-radius:18px;background:#0b1020cc;cursor:pointer"></canvas>
    <div id="tapeText" aria-live="polite" style="margin-top:8px;padding:12px;border-radius:18px;background:#ffffff10;font-size:15px;height:clamp(120px,22dvh,300px);overflow:auto">${tapeText()}</div></div><div style="height:8px;grid-column:1/-1"></div>${tapeKey()}</section>`;
  const old = show;
  show = tab => { old(tab); if (tab === 'stocks') wakeTape(); };
});
function wakeTape() {
  setTimeout(() => {
    if (!document.getElementById('tapeCanvas')?.offsetWidth) return;
    if (!TAPE.sym) openTape(NAMES[chartSym] ? chartSym : 'TSLA'); else drawTape();
  });
}
const tapeBox = document.getElementById('screen');
tapeBox.addEventListener('click', e => {
  if (e.target.closest('.subtabs')) return wakeTape();
  if (e.target.id === 'tapeCanvas' && TAPE.bars.length) {
    const r = e.target.getBoundingClientRect(), v = tapeView(r.width), n = Math.floor((e.clientX - r.left) / ((r.width - 52) / v.bars.length));
    if (n >= 0 && n < v.bars.length) { TAPE.pick = v.from + n; tapeRefresh(); }
    return;
  }
  if (e.target.id === 'simCanvas') {
    const r = e.target.getBoundingClientRect(), from = Math.max(0, SIM.at - SHOW + 1), i = from + Math.floor((e.clientX - r.left) / ((r.width - 52) / SHOW));
    if (i < 0 || i > SIM.at) return;
    if (SIM.timer) { clearInterval(SIM.timer); SIM.timer = null; simRefresh(); }
    return candleSheet(candleStory(SIM.bars, i));
  }
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.tapesym) openTape(d.tapesym);
  else if (d.tapego) { TAPE.pick = Math.max(0, Math.min(TAPE.bars.length - 1, TAPE.pick + +d.tapego)); tapeRefresh(); }
  else if ('avsave' in d || 'avdrop' in d) {
    const v = 'avsave' in d ? document.getElementById('avKey').value.trim() : '';
    if ('avsave' in d && !/^[A-Za-z0-9]{8,40}$/.test(v)) { document.getElementById('avKey').style.borderColor = '#ff5d73'; return; }
    devicePut('avKey', v);
    if (!v) Object.keys(NAMES).forEach(s => devicePut('bars:' + s, ''));
    show('stocks');
    openTape(TAPE.sym || 'TSLA');
  }
});
addEventListener('resize', () => setTimeout(drawTape, 250));
