/* Three additions: where are you from, what to do now, and a ready example wherever a private key used to be asked for. */
const OWNER_LINK = /[?&]owner(?:=|&|$)/.test(location.search);
const isOwner = () => VAULT.local || !!VAULT.open || OWNER_LINK;

/* ---------- where are you from ---------- */
const HOME = { abroad: false, asked: () => !!deviceGet('region') };
const bigPick = (attrs, icon, a, b) => `<button ${attrs} style="display:flex;align-items:center;gap:12px;width:100%;min-height:64px;margin-top:10px;padding:10px 16px;border-radius:18px;border:1px solid #ffffff2a;background:#ffffff12;color:inherit;text-align:start"><span style="font-size:30px">${icon}</span><span><b style="font-size:18px">${a}</b><br><span class="muted" style="font-size:14px">${b}</span></span></button>`;
const homeView = () => HOME.abroad
  ? `<h1 dir="ltr" style="text-align:left">Welcome</h1><section data-sec="שאלון"><div class="card" data-form dir="ltr" lang="en" style="grid-column:1/-1;text-align:left"><b style="font-size:19px">The English version is on its way.</b><p style="margin:8px 0 14px;line-height:1.6">For now the whole app is in Hebrew. You are welcome to look around.</p><button class="pill" data-home="world" style="width:100%">Continue in Hebrew</button><div style="margin-top:10px">${jBtn('data-home="back"', 'Back')}</div></div></section>`
  : `<h1>ברוך הבא · <span lang="en">Welcome</span></h1><section data-sec="שאלון"><div class="card" data-form style="grid-column:1/-1"><b style="font-size:19px">מאיזו מדינה נכנסת?</b><p class="muted" lang="en" style="font-size:15px">Where are you from?</p>${bigPick('data-home="il"', '🇮🇱', 'ישראל', 'האפליקציה בעברית')}${bigPick('data-home="abroad" lang="en"', '🌍', 'Another country', 'The app in English')}</div></section>`;

/* ---------- what to do now ---------- */
/* Returns [words, where to go]. One small step, chosen from what is already done. */
function nextStep() {
  const p = ME.p;
  if (!p || p.fresh) return null;
  const s = dayState(), lesson = nextLesson(p), read = [...FOCUS[p.focus][2], ...PATH[p.style] || []].some(id => learned.includes(id) && p.did?.['l' + id]);
  const toLesson = lesson && ['לשיעור הבא שלך', () => openLesson(lesson.id), 'learn'];
  if (s?.[0] === 'red') return p.lvl < 3 && toLesson ? toLesson : ['להיום מספיק עסקאות. לראות מה עבד', () => goTo('me|יתרון'), 'me|יתרון'];
  if (p.lvl > 1 && !s) return ['3 שאלות לפני שמתחילים', () => { uiPage['meתוכנית'] = 0; goTo('me|תוכנית'); }, 'me|תוכנית'];
  if (p.lvl < 3 && !read && toLesson) return toLesson;
  const g = goalOf(), act = FOCUS[p.focus][3];
  if (!p.did?.act) return [act[0], () => { (ME.p.did ||= {}).act = 1; saveMe(); goTo(act[1]); }, act[1]];
  if (g.n < g.of) return trades.some(t => !isDone(t)) ? ['לסגור עסקת תרגול פתוחה', () => goTo('journal|פתוחות'), 'journal|פתוחות'] : ['לרשום עסקת תרגול ביומן', () => goTo('journal|עסקה'), 'journal|עסקה'];
  if (p.lvl < 3 && toLesson) return toLesson;
  return ['סיבוב בסימולטור', () => goTo('stocks|סימולטור'), 'stocks|סימולטור'];
}
const stepBar = document.createElement('button');
stepBar.id = 'stepBar'; stepBar.hidden = true;
function stepPlace() {
  const s = nextStep(), here = s && (s[2] === current || s[2] === `${current}|${uiPick[current]}`);
  /* The weekly screen already lists the tasks, and a form or a live channel needs the room. */
  const busy = /^(me\|מסלול|journal\|עסקה|news\|.*לייב)$/.test(`${current}|${uiPick[current]}`);
  const off = !s || here || busy || prefs.mode === 'focus' || uiMain.classList.contains('reading'), was = stepBar.hidden;
  if (s) stepBar.innerHTML = `<b>👉 מה עושים עכשיו?</b> <span>${esc(s[0])}</span>`;
  stepBar.hidden = off;
  if (was !== off) dispatchEvent(new Event('resize'));
}
stepBar.addEventListener('click', () => { nextStep()?.[1](); stepPlace(); });

/* ---------- examples instead of keys ---------- */
const EX_COACH = {
  good: 'סגרת 6 עסקאות השבוע, ו-5 מהן לפי הכלל שלך. בכולן היה סטופ לפני הכניסה.',
  improve: 'בשתי עסקאות סיכנת 2%, במקום 1% שקבעת. שתיהן נפתחו אחרי הפסד.',
  pattern: 'כשנכנסת רגוע, הממוצע היה 0.6R. כשנכנסת כדי להחזיר הפסד, הוא היה מינוס 1.1R.',
  goal: 'אחרי כל הפסד, לחכות 30 דקות לפני העסקה הבאה.',
  question: 'מה היית אומר לחבר שרוצה להיכנס שוב מיד אחרי הפסד?',
};
const exTag = '<span style="display:inline-block;padding:2px 10px;border-radius:99px;background:#ffb02e33;font-size:13px">דוגמה מומצאת</span>';
const exCoach = () => `<div class="card" data-form><b>🧑‍🏫 מאמן שבועי</b> ${exTag}<p style="margin:8px 0;font-size:15px;line-height:1.6">פעם בשבוע ה-AI יעבור על העסקאות שלך ויכתוב לך סיכום אישי. זה מתוכנן כחלק מהמנוי, ועוד לא נפתח.</p><p style="padding:10px;border-radius:14px;background:#6d7cff33;line-height:1.6">🎯 ${EX_COACH.goal}</p></div>
  ${fold('✨ לקרוא סיכום לדוגמה', `${exTag}<br><br>${coachText(EX_COACH)}`)}
  <div class="card"><b>מה כבר אפשר לקבל היום</b><p style="margin:6px 0 10px;font-size:15px;line-height:1.6">דוח על העסקאות שלך: איזה כלל הכי קשה לך, ומה לעשות איתו.</p>${jBtn('data-go="me|תוכנית"', 'לתוכנית שלי')}</div>`;
function exBars(sym) {
  const R = seeded([...sym].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646 + 1), out = [], day = new Date();
  let p = 60 + R() * 120;
  for (let left = 60; left;) { day.setDate(day.getDate() - 1); if (day.getDay() % 6) { out.unshift({ d: day.toLocaleDateString('en-CA') }); left--; } }
  out.forEach(b => { b.o = p * (1 + (R() - 0.5) * 0.012); b.c = b.o * (1 + (R() - 0.48) * 0.05); b.h = Math.max(b.o, b.c) * (1 + R() * 0.015); b.l = Math.min(b.o, b.c) * (1 - R() * 0.015); p = b.c; });
  return out;
}

document.addEventListener('DOMContentLoaded', () => {
  const css = document.createElement('style');
  css.textContent = `#stepBar{flex:none;display:block;margin:0 8px 6px;min-height:38px;padding:6px 14px;border:1px solid #6d7cff88;border-radius:99px;background:#6d7cff33;color:inherit;font-size:14px;text-align:start;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}#stepBar[hidden]{display:none}
@media(max-height:640px){#stepBar{min-height:32px;margin-bottom:3px;padding:3px 14px}}
@media(min-width:900px){#stepBar{position:fixed;bottom:24px;left:28px;max-width:460px;margin:0;z-index:4;background:#2a3470}}`;
  document.head.append(css);
  uiMain.after(stepBar);

  const me = VIEWS.me;
  VIEWS.me = () => !ME.p && !HOME.asked() ? homeView() : me();

  const coach = coachView;
  coachView = () => deviceGet('gemKey') || isOwner() ? coach() : exCoach();

  const open = openTape, text = tapeText;
  openTape = async sym => {
    TAPE.example = false;
    await open(sym);
    if (TAPE.sym !== sym || TAPE.bars.length || isOwner() || deviceGet('avKey')) return;
    const bars = exBars(sym);
    Object.assign(TAPE, { bars, pick: bars.length - 1, end: bars.length, note: '', example: true });
    tapeRefresh();
  };
  tapeText = () => (TAPE.example ? `<p style="margin-bottom:8px">${exTag} <span style="font-size:14px">אלה לא מחירים אמיתיים. לוחצים על נר ולומדים לקרוא אותו.</span></p>` : '') + text();

  const strip = (tab, f) => { const v = VIEWS[tab]; VIEWS[tab] = () => { if (isOwner()) return v(); const b = document.createElement('div'); b.innerHTML = v(); f(b); return b.innerHTML; }; };
  strip('stocks', b => { if (!deviceGet('avKey')) b.querySelector('#avKey')?.closest('details').remove(); });
  /* The access tab is added a moment after loading. */
  vaultReady.then(() => strip('settings', b => { b.querySelector('#vcode')?.closest('section').remove(); [...b.querySelectorAll('p')].filter(p => p.textContent.includes('ntfy')).forEach(p => p.remove()); }));

  const old = show;
  show = tab => { old(tab); stepPlace(); };
  document.addEventListener('click', () => setTimeout(stepPlace, 70));
  uiMain.addEventListener('toggle', () => setTimeout(stepPlace), true);
  VAULT.cache?.then?.(() => setTimeout(stepPlace));
});
uiMain.addEventListener('click', e => {
  const b = e.target.closest('[data-home]');
  if (!b) return;
  const v = b.dataset.home;
  if (v === 'abroad' || v === 'back') HOME.abroad = v === 'abroad';
  else devicePut('region', v);
  show('me');
});
