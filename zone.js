/* Personal trading plan: the user's own rules, a light for today, and how well the journal kept to them.
   Everything stays on the device. It speaks about habits, never about which stock to trade. */
const planOk = p => p && [1, 2, 3, 5, 10].includes(p.day) && [1, 2, 3].includes(p.loss) && [0, 1, 1.5, 2, 3].includes(p.rr) && typeof p.calm === 'boolean' && Number.isFinite(p.quiz);
const PL = { p: readJson('plan', planOk, null), demo: false };
const savePlan = () => putJson('plan', PL.p);
function planNow() {
  const m = ME.p || {}, quiz = m.quiz || 0;
  /* Answering the questions again builds a new plan. Otherwise the user's own changes stay. */
  if (!PL.p || quiz && PL.p.quiz !== quiz) {
    PL.p = { day: m.lvl >= 2 ? (m.style === 'day' && m.count === 5 ? 5 : m.count === 1 ? 1 : 2) : 1, loss: m.lvl >= 2 ? 2 : 1, rr: m.style === 'long' ? 0 : m.focus === 'exit' ? 2 : 1.5, calm: true, quiz };
    savePlan();
  }
  return PL.p;
}
const dayOf = t => new Date(t).toDateString();
const planCash = () => prefs.cap * RISKS[prefs.risk][1] / 100;
const planSize = n => n === 1 ? 'עסקה אחת' : `${n} עסקאות`, planLoss = n => n === 1 ? 'הפסד אחד' : `${n} הפסדים`;

/* [key, text, was it kept, what to do when it is the weak spot] */
const planRules = p => [
  ['risk', `מסכנים עד ${RISKS[prefs.risk][1]}% מהתיק, שהם ${money(planCash())}`, t => riskOf(t) <= planCash() * 1.05, 'לפני הכניסה לוחצים על חישוב הכמות ביומן, ולא מגדילים ביד.'],
  ['stop', 'יוצאים בסטופ, ולא מרחיקים אותו', t => rOf(t) >= -1.05, 'קובעים את הסטופ לפני הכניסה. כשהמחיר מגיע אליו, יוצאים בלי לחשוב שוב.'],
  p.rr && ['rr', `היעד רחוק לפחות פי ${p.rr} מהסטופ`, t => t.target != null && Math.abs(t.target - t.entry) >= Math.abs(t.entry - t.stop) * p.rr * 0.99, 'אם אין יעד ברור מספיק רחוק, מדלגים על העסקה.'],
  p.calm && ['calm', 'נכנסים רק כשרגועים או בטוחים', t => ['calm', 'sure'].includes(t.feel), 'מרגישים לחץ? מחכים עשר דקות ובודקים אם עדיין רוצים להיכנס.'],
  ['day', `עד ${planSize(p.day)} ביום`, (t, all) => all.filter(x => dayOf(x.start) === dayOf(t.start) && (x.start < t.start || x.start === t.start && x.id < t.id)).length < p.day, 'מחליטים מראש איזו עסקה הכי טובה היום, ומוותרים על השאר.'],
  ['loss', `עוצרים אחרי ${planLoss(p.loss)} ביום`, (t, all) => all.filter(x => isDone(x) && x.end <= t.start && dayOf(x.end) === dayOf(t.start) && result(x) < 0).length < p.loss, 'אחרי שמגיעים למספר הזה סוגרים את המסך. השוק יהיה כאן גם מחר.'],
].filter(Boolean);

function planScore(l, all) {
  const rules = planRules(planNow()).map(([key, text, ok, fix]) => {
    const kept = l.filter(t => ok(t, all)), off = l.filter(t => !ok(t, all));
    return { key, text, fix, kept: kept.length, off: off.length, keptR: kept.length >= 5 ? mean(kept.map(rOf)) : null, offR: off.length >= 5 ? mean(off.map(rOf)) : null };
  });
  const share = part => { const rs = planRules(planNow()); return part.length ? Math.round(part.reduce((a, t) => a + rs.filter(r => r[2](t, all)).length, 0) / (part.length * rs.length) * 100) : 0; };
  return { rules, all: share(l), now: share(l.slice(-10)), was: l.length >= 20 ? share(l.slice(-20, -10)) : null, weak: [...rules].sort((a, b) => b.off - a.off)[0] };
}

/* ---------- today ---------- */
const DAY_Q = ['ישנת טוב הלילה?', 'אתה רגוע עכשיו?', 'יש לך זמן לסיים בלי למהר?'];
const dayAns = () => PL.p.check?.d === today() && Array.isArray(PL.p.check.a) ? PL.p.check.a : [null, null, null];
function dayState() {
  const p = planNow(), a = dayAns(), no = a.filter(x => x === 0).length, n = trades.filter(t => dayOf(t.start) === today()).length;
  const lost = trades.filter(t => isDone(t) && dayOf(t.end) === today() && result(t) < 0).length;
  if (lost >= p.loss) return ['red', `היו היום ${planLoss(lost)}. לפי התוכנית שלך, עוצרים כאן.`];
  if (n >= p.day) return ['red', `${n === 1 ? 'הייתה' : 'היו'} היום ${planSize(n)}, וזה המקסימום בתוכנית שלך.`];
  if (a.includes(null)) return null;
  if (no >= 2) return ['red', 'זה לא היום הכי טוב לעסקאות. מתרגלים בסימולטור או לומדים, וחוזרים מחר.'];
  if (no) return ['yellow', `יום זהיר: עסקה אחת בלבד, ומסכנים עד ${money(planCash() / 2)}, חצי מהרגיל.`];
  return ['green', `אפשר להתאמן כרגיל: ${p.day - n === 1 ? 'נשארה עסקה אחת' : `נשארו ${p.day - n} עסקאות`} היום, ומסכנים עד ${money(planCash())}${p.day - n === 1 ? '' : ' בכל אחת'}.`];
}
function dayCard() {
  const a = (planNow(), dayAns()), s = dayState(), look = { green: ['🟢', '#27d98033', 'אור ירוק'], yellow: ['🟡', '#ffb02e33', 'אור צהוב'], red: ['🔴', '#ff5d6c33', 'אור אדום'] }, ask = !s;
  return `<div class="card"><b style="font-size:18px">🚦 היום שלך</b>
    ${ask ? `<p class="muted" style="font-size:14px;margin:2px 0 4px">3 תשובות, ונדע אם זה יום טוב לתרגל.</p>${DAY_Q.map((q, i) => `<div style="display:flex;align-items:center;gap:8px;padding:5px 0"><span style="flex:1;font-size:15px">${q}</span>${jBtn(`data-zoneq="${i}|1" aria-label="${q} כן"`, 'כן', a[i] === 1)}${jBtn(`data-zoneq="${i}|0" aria-label="${q} לא"`, 'לא', a[i] === 0)}</div>`).join('')}`
    : `<p role="status" style="padding:10px 12px;border-radius:14px;background:${look[s[0]][1]};margin:8px 0;line-height:1.6"><b>${look[s[0]][0]} ${look[s[0]][2]}.</b> ${s[1]}</p><div style="display:flex;gap:8px;flex-wrap:wrap">${s[0] === 'red' ? jBtn('data-go="stocks|סימולטור"', 'לסימולטור') : jBtn('data-go="journal|עסקה"', 'לרשום עסקה')}${a.includes(null) ? '' : jBtn('data-dayagain', 'לענות שוב')}</div>`}</div>`;
}

/* ---------- report ---------- */
const FOCUS_OK = { start: t => t.rule, stop: t => rOf(t) >= -1.05, rule: t => t.rule, mind: t => ['calm', 'sure'].includes(t.feel), size: t => riskOf(t) <= planCash() * 1.05, exit: t => t.target != null, test: t => t.rule, sharp: t => t.rule };
const FOCUS_SAY = { start: 'לפי הכלל', stop: 'בלי הפסד שגדול מהסטופ', rule: 'לפי הכלל', mind: 'בכניסה רגועה', size: 'בסיכון שקבעת', exit: 'עם יעד מראש', test: 'לפי הכלל', sharp: 'לפי הכלל' };
function changeView() {
  const done = doneTrades(), seen = new Set(), rows = [...(ME.p.past || []), { focus: ME.p.focus, from: ME.p.from }].reverse().filter(x => FOCUS_OK[x.focus] && !seen.has(x.focus) && seen.add(x.focus)).slice(0, 5);
  return rows.map(x => {
    const old = done.filter(t => t.end < x.from).slice(-20), now = done.filter(t => t.end >= x.from), pc = l => Math.round(l.filter(FOCUS_OK[x.focus]).length / l.length * 100);
    return `<div style="padding:8px 0;border-bottom:1px solid #ffffff14"><b>${FOCUS[x.focus][0]}</b><br>${old.length >= 5 && now.length >= 5 ? `עסקאות ${FOCUS_SAY[x.focus]}: לפני <b>${pc(old)}%</b>, מאז <b>${pc(now)}%</b> <span class="muted">(${old.length} מול ${now.length} עסקאות)</span>` : `<span class="muted">צריך 5 עסקאות לפני ו-5 אחרי כדי להשוות. יש ${Math.min(5, old.length)} ו-${Math.min(5, now.length)}.</span>`}</div>`;
  }).join('');
}
function scoreView() {
  const all = PL.demo ? demoTrades() : trades, l = PL.demo ? all : doneTrades().slice(-30);
  if (l.length < 5) return `<div class="card"><b>📊 כמה עמדת בתוכנית</b><p style="margin:8px 0;line-height:1.6">אחרי 5 עסקאות סגורות תראה איזה כלל קשה לך, ומה לעשות איתו.</p>${labBar(l.length, 5)}<div style="margin-top:10px">${jBtn('data-plandemo', 'הראה לי דוגמה')}</div></div>`;
  const s = planScore(l, all), w = s.weak;
  const table = s.rules.map(r => `<div style="padding:7px 0;border-bottom:1px solid #ffffff14"><div style="display:flex;justify-content:space-between;gap:8px;font-size:15px"><span>${r.text}</span><b>${Math.round(r.kept / l.length * 100)}%</b></div>${r.keptR != null && r.offR != null ? `<div class="muted" style="font-size:13px">ממוצע כשעמדת בכלל: ${rr(r.keptR)} · כשלא: ${rr(r.offR)}</div>` : r.off ? `<div class="muted" style="font-size:13px">${r.off === 1 ? 'פעם אחת לא' : `${r.off} פעמים לא`}. עוד אין מספיק עסקאות משני הסוגים כדי להשוות.</div>` : ''}</div>`).join('') + '<p class="muted" style="font-size:13px;margin-top:8px">R הוא הסכום שסיכנת. הפער יכול להיות גם מקרה, בעיקר כשיש מעט עסקאות.</p>';
  return `<div class="card"><b>📊 כמה עמדת בתוכנית</b>${PL.demo ? ` <span class="muted">· דוגמה מומצאת</span> ${jBtn('data-plandemo', 'סגור דוגמה')}` : ''}
    <div style="display:flex;gap:6px;margin-top:8px">${labTile('עסקאות', l.length)}${labTile('עמידה בכללים', s.all + '%')}${s.was == null ? '' : labTile('10 אחרונות', `<span class="${tone(s.now - s.was)}">${s.now}%</span>`)}${s.was == null ? '' : labTile('10 שלפני', s.was + '%')}</div>
    <p style="padding:10px;border-radius:14px;background:#6d7cff33;margin-top:8px;line-height:1.6">${w.off ? `💡 הכלל שהכי קשה לך: <b>${w.text}</b>. לא עמדת בו ב-${w.off} מתוך ${l.length}.<br>${w.fix}` : '💪 עמדת בכל הכללים בכל העסקאות. זה ההרגל שמחזיק לאורך זמן.'}</p></div>
    ${fold('🔢 כלל אחרי כלל', table)}`;
}
function planView() {
  const p = planNow();
  return `${dayCard()}
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:18px">📜 הכללים שלי</b>${jBtn('data-planedit', 'לשנות')}</div>${planRules(p).map(r => `<div style="padding:5px 0;font-size:15px">✔️ ${r[1]}</div>`).join('')}</div>
    ${scoreView()}${fold('📈 האם המיקוד עזר', `משווים 20 עסקאות שלפני כל מיקוד למה שהיה מאז.<br>${changeView()}<br><span class="muted">זה מודד הרגלים, לא רווחים.</span>`)}`;
}

/* ---------- editing ---------- */
function planEdit() {
  const p = planNow(), row = (k, t, l, now) => `<p style="margin-top:12px"><b>${t}</b></p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${l.map(([v, n]) => jBtn(`data-pset="${k}|${v}"`, n, v === now)).join('')}</div>`;
  const s = meSheet('📜 הכללים שלי', row('risk', 'כמה מסכנים בעסקה', Object.entries(RISKS).map(([k, [, v]]) => [k, `${v}%`]), prefs.risk) + row('day', 'כמה עסקאות ביום, לכל היותר', [1, 2, 3, 5, 10].map(v => [v, v]), p.day) + row('loss', 'אחרי כמה הפסדים ביום עוצרים', [1, 2, 3].map(v => [v, v]), p.loss)
    + row('rr', 'כמה היעד רחוק לעומת הסטופ', [[0, 'בלי כלל'], [1, 'פי 1'], [1.5, 'פי 1.5'], [2, 'פי 2'], [3, 'פי 3']], p.rr) + row('calm', 'להיכנס רק כשרגועים', [[1, 'כן'], [0, 'לא']], p.calm ? 1 : 0) + '<p class="muted" style="font-size:13px;margin-top:12px">נשמר מיד. היומן יזכיר לך אם עסקה חדשה לא מתאימה לכללים.</p>');
  s.addEventListener('click', e => {
    const b = e.target.closest('[data-pset]');
    if (!b) return;
    const [k, v] = b.dataset.pset.split('|');
    if (k === 'risk') { prefs.risk = v; savePrefs(); } else { p[k] = k === 'calm' ? v === '1' : +v; savePlan(); }
    b.parentElement.querySelectorAll('button').forEach(x => { const on = x === b; x.setAttribute('aria-pressed', on); x.style.borderColor = on ? '#6d7cff' : '#ffffff22'; x.style.background = on ? '#6d7cff55' : '#ffffff10'; });
    meRefresh();
  });
}
document.getElementById('screen').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset;
  if (!d || current !== 'me') return;
  if (d.zoneq) { const [i, v] = d.zoneq.split('|').map(Number), a = [...dayAns()]; a[i] = v; PL.p.check = { d: today(), a }; savePlan(); }
  else if ('dayagain' in d) { PL.p.check = null; savePlan(); }
  else if ('plandemo' in d) PL.demo = !PL.demo;
  else if ('planedit' in d) return planEdit();
  else return;
  meRefresh();
});

/* The check before entry also knows the plan. */
document.addEventListener('DOMContentLoaded', () => {
  const old = preCheck;
  preCheck = () => {
    const l = old();
    if (!l || !ME.p) return l;
    const p = planNow(), t = checkTrade(), s = dayState(), far = t.target == null ? null : Math.abs(t.target - t.entry) / t.gap;
    if (s?.[0] === 'red') l.unshift(['🔴', s[1].replace(/<[^>]*>/g, '')]);
    if (s?.[0] === 'yellow' && t.gap * t.qty > planCash() / 2 * 1.05) l.push(['🟡', `סימנת היום יום זהיר. מסכנים עד $${(planCash() / 2).toLocaleString('en-US')}.`]);
    if (p.rr && far != null && far >= 1 && far < p.rr * 0.99) l.push(['🎯', `היעד רחוק פי ${far.toFixed(1)} מהסטופ. בתוכנית שלך קבעת לפחות פי ${p.rr}.`]);
    if (p.calm && !['calm', 'sure', 'revenge'].includes(JR.feel)) l.push(['🧘', `נכנסים בהרגשה "${feelWord(JR.feel)}". קבעת להיכנס רק כשרגועים.`]);
    return l;
  };
});
