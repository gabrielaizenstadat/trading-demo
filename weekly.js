const FILM = { data: null, scenes: [], at: 0, on: false, timer: null, frame: 0, start: 0, run: 0, mute: false };
let voiceList = [];
const loadVoices = () => { try { voiceList = speechSynthesis.getVoices(); } catch (e) {} };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
const heVoice = () => voiceList.find(v => /^(he|iw)\b/i.test(v.lang.replace('_', '-')));
const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };
function speak(t, done) {
  hush();
  if (!('speechSynthesis' in window)) return false;
  loadVoices();
  if (voiceList.length && !heVoice()) return false;
  const u = new SpeechSynthesisUtterance(t.replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{N}\s.,:;?!'"%$\-]/gu, ' '));
  u.lang = 'he-IL';
  if (heVoice()) u.voice = heVoice();
  if (done) u.onend = done;
  speechSynthesis.speak(u);
  FILM.voice = u;
  return true;
}
const sayPct = x => `${x < 0 ? 'ירדה' : 'עלתה'} ${Math.abs(x).toFixed(1)} אחוז`;
const dayWord = d => new Date(d + 'T12:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'long' });

function filmScenes(w) {
  const name = s => NAMES[s] || s, rows = [...w.rows].sort((a, b) => b.pct - a.pct), best = rows[0], worst = rows.at(-1), ai = w.ai || {};
  const avg = mean(rows.map(r => r.pct)), up = rows.filter(r => r.pct > 0).length;
  const next = whenList().filter(e => new Date(e.d) - Date.now() < 9 * 864e5).slice(0, 5);
  const line = (r, t, k) => ({ kind: 'line', title: t, row: r, text: `${name(r.s)} ${sayPct(r.pct)}${r.part ? ' מתחילת האיסוף' : ' השבוע'}. ${ai[k] || 'לא נמצאה בחדשות סיבה ברורה.'}` });
  return [
    { kind: 'title', title: 'השבוע בשוק', sub: w.from === w.to ? dayWord(w.to) : `${dayWord(w.from)} עד ${dayWord(w.to)}`, text: `שלום, זה הסיכום השבועי. מתוך ${rows.length} מניות במעקב, ${up} עלו. בממוצע המניות ${avg < 0 ? 'ירדו' : 'עלו'} ${Math.abs(avg).toFixed(1)} אחוז. ${ai.intro || ''}` },
    { kind: 'bars', title: 'מי עלתה ומי ירדה', rows, text: `החזקה ביותר: ${name(best.s)}, ש${sayPct(best.pct)}. החלשה ביותר: ${name(worst.s)}, ש${sayPct(worst.pct)}.` },
    line(best, 'החזקה של השבוע', 'best'), ...(rows.length > 1 ? [line(worst, 'החלשה של השבוע', 'worst')] : []),
    { kind: 'list', title: 'מה מחכה לנו', items: next.map(e => `${dayWord(e.d)}: ${e.sym ? name(e.sym) + ', ' : ''}${KINDS[e.k][1]}`), text: next.length ? `בשבוע הקרוב: ${next.map(e => `${dayWord(e.d)}, ${e.sym ? name(e.sym) + ', ' : ''}${KINDS[e.k][1]}`).join('. ')}.` : 'בשבוע הקרוב אין אירועים גדולים בלוח שלנו.' },
    { kind: 'title', title: 'מה לומדים מזה', sub: 'לתרגול בלבד, לא ייעוץ השקעות', text: `${ai.lesson || 'שבוע אחד לא מלמד הרבה. שווה להסתכל על התנועה, ולשאול מה היית עושה אחרת.'} זה תיאור של מה שהיה, לא תחזית. להתראות בשבוע הבא.` },
  ];
}
function drawFilm(now) {
  const c = document.getElementById('film');
  if (!c?.offsetWidth) return FILM.on && stopFilm();
  const s = FILM.scenes[FILM.at], w = c.offsetWidth, h = c.offsetHeight, k = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d');
  if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  g.setTransform(k, 0, 0, k, 0, 0);
  const t = !FILM.on || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (now - FILM.start) / 1400), e = 1 - (1 - t) ** 3;
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1b2352'); bg.addColorStop(1, '#0a2a33');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#fff';
  const font = (px, b) => { g.font = `${b ? 800 : 400} ${px}px system-ui,sans-serif`; };
  const wrap = (txt, y, px, max = w - 32) => { let row = ''; txt.split(' ').forEach(x => { if (g.measureText(row + ' ' + x).width > max) { g.fillText(row, w / 2, y); y += px * 1.4; row = x; } else row = row ? row + ' ' + x : x; }); g.fillText(row, w / 2, y); return y + px * 1.4; };
  if (s.kind === 'title') {
    g.globalAlpha = e; font(w / 13, true); g.fillText(s.title, w / 2, h * 0.45 + (1 - e) * 20);
    font(w / 24); g.fillStyle = '#c7cff0'; wrap(s.sub, h * 0.6, w / 24); g.globalAlpha = 1;
  } else {
    font(Math.min(22, w / 18), true); g.fillText(s.title, w / 2, 32);
    if (s.kind === 'bars') {
      const top = 46, rh = (h - top - 8) / s.rows.length, big = Math.max(...s.rows.map(r => Math.abs(r.pct)), 0.1), mid = w * 0.44;
      s.rows.forEach((r, i) => {
        const y = top + i * rh, len = Math.abs(r.pct) / big * w * 0.24 * e;
        g.fillStyle = r.pct >= 0 ? '#27d980' : '#ff5d73';
        g.fillRect(r.pct >= 0 ? mid : mid - len, y + rh * 0.18, Math.max(1, len), rh * 0.64);
        font(Math.min(15, rh * 0.75), true); g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(NAMES[r.s] || r.s, w - 10, y + rh * 0.72);
        g.direction = 'ltr'; g.textAlign = 'left'; font(Math.min(14, rh * 0.7)); g.fillText(`${r.pct > 0 ? '+' : ''}${r.pct.toFixed(1)}%`, 10, y + rh * 0.72); g.direction = 'rtl';
      });
    } else if (s.kind === 'line') {
      const l = s.row.cl, hi = Math.max(...l), lo = Math.min(...l), up = s.row.pct >= 0, x = i => 24 + i / Math.max(1, l.length - 1) * (w - 48), y = v => h - 24 - (v - lo) / (hi - lo || 1) * (h - 130);
      font(Math.min(34, w / 11), true); g.fillText(NAMES[s.row.s] || s.row.s, w / 2, 72);
      g.direction = 'ltr'; g.fillStyle = up ? '#27d980' : '#ff5d73'; font(Math.min(24, w / 15), true); g.fillText(`${up ? '+' : ''}${s.row.pct.toFixed(1)}%`, w / 2, 100); g.direction = 'rtl';
      g.save(); g.beginPath(); g.rect(0, 0, 24 + (w - 48) * e + 6, h); g.clip();
      g.strokeStyle = up ? '#27d980' : '#ff5d73'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); l.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x(i), y(v))); g.stroke();
      l.forEach((v, i) => { g.beginPath(); g.arc(x(i), y(v), 5, 0, 7); g.fill(); });
      g.restore(); g.lineWidth = 1;
    } else {
      font(Math.min(17, w / 21)); let y = 66;
      (s.items.length ? s.items : ['אין אירועים גדולים']).forEach((x, i) => { g.globalAlpha = Math.max(0, Math.min(1, e * (s.items.length + 1) - i)); y = wrap(x, y, Math.min(17, w / 21)) + 5; });
      g.globalAlpha = 1;
    }
  }
  if (FILM.on && t < 1) FILM.frame = requestAnimationFrame(drawFilm);
}
function filmUi() {
  const c = document.getElementById('filmText'), s = FILM.scenes[FILM.at];
  if (!c) return;
  c.textContent = s.text;
  c.scrollTop = 0;
  document.getElementById('filmPlay').textContent = FILM.on ? '⏸ עצור' : FILM.at ? '▶ המשך' : '▶ נגן';
  document.getElementById('filmAt').textContent = `${FILM.at + 1} / ${FILM.scenes.length}`;
}
function stopFilm() { FILM.on = false; FILM.run++; clearTimeout(FILM.timer); cancelAnimationFrame(FILM.frame); hush(); filmUi(); }
function playScene() {
  const run = ++FILM.run, s = FILM.scenes[FILM.at];
  clearTimeout(FILM.timer); cancelAnimationFrame(FILM.frame);
  FILM.on = true; FILM.start = performance.now();
  filmUi();
  drawFilm(FILM.start);
  const next = () => {
    if (run !== FILM.run) return;
    if (FILM.at >= FILM.scenes.length - 1) { stopFilm(); FILM.at = 0; filmUi(); drawFilm(0); return; }
    FILM.at++; playScene();
  };
  const talking = !FILM.mute && speak(s.text, () => { if (run === FILM.run) { clearTimeout(FILM.timer); FILM.timer = setTimeout(next, 500); } });
  /* Some phones never report that the voice finished, so there is always a time limit. */
  FILM.timer = setTimeout(next, talking ? 6000 + s.text.length * 130 : 2500 + s.text.length * 65);
}
function filmNode() {
  const d = document.createElement('div');
  d.style.cssText = 'grid-column:1/-1;max-width:760px;width:100%';
  if (!FILM.data?.rows?.length) { d.innerHTML = empty('הסרטון הראשון יופיע אחרי הריצה המלאה הבאה של הענן.'); return d; }
  FILM.scenes = filmScenes(FILM.data);
  FILM.at = Math.min(FILM.at, FILM.scenes.length - 1);
  d.innerHTML = `<canvas id="film" role="img" aria-label="סרטון סיכום שבועי" style="display:block;width:100%;height:clamp(170px,34dvh,420px);border-radius:22px"></canvas>
    <p id="filmText" aria-live="off" style="margin-top:8px;height:clamp(66px,11dvh,84px);overflow:auto;font-size:15px;line-height:1.6"></p>
    <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="pill" id="filmPlay" data-film="play" style="flex:1;padding:11px"></button>${jBtn('data-film="prev" aria-label="הקטע הקודם"', 'קודם')}${jBtn('data-film="next" aria-label="הקטע הבא"', 'הבא')}${jBtn('data-film="mute" aria-label="השתקה"', FILM.mute ? '🔇' : '🔊', FILM.mute)}<span id="filmAt" class="muted" dir="ltr" style="font-size:13px"></span></div>
    <p class="muted" style="font-size:12px;margin-top:6px">${voiceList.length && !heVoice() ? 'אין בטלפון קול עברי, לכן מוצגות כתוביות בלבד. ' : ''}ההסברים נכתבו על ידי AI ויכולים לטעות.</p>`;
  return d;
}

document.addEventListener('DOMContentLoaded', () => {
  const split = uiSplit;
  uiSplit = tab => {
    split(tab);
    if (tab === 'recs' && !uiMain.querySelector('[data-sec="🎬 שבועי"]')) uiSection('🎬 שבועי', [filmNode()]);
  };
  const old = show;
  show = tab => { if (FILM.on) stopFilm(); old(tab); if (tab === 'recs') setTimeout(() => { filmUi(); drawFilm(0); }); };
  try { prefs.read = JSON.parse(localStorage.getItem('prefs'))?.read === true; } catch (e) { prefs.read = false; }
  const settings = VIEWS.settings;
  VIEWS.settings = () => settings().replace(/(<label class="opt"><span>פס כותרות)/, `${check('read', 'להקריא מבזקים בקול')}$1`);
  const pop = toast;
  toast = i => { document.getElementById('toast')?.remove(); pop(i); if (prefs.read && !FILM.on && document.getElementById('toast')) speak('מבזק. ' + i.he); };
  get('weekly.json', null).then(w => { FILM.data = w; if (w && current === 'recs') show('recs'); });
});
document.getElementById('screen').addEventListener('click', e => {
  if (e.target.closest('.subtabs')) return void setTimeout(() => { if (document.getElementById('film')?.offsetWidth) { filmUi(); drawFilm(0); } else if (FILM.on) stopFilm(); });
  const a = e.target.closest('[data-film]')?.dataset.film;
  if (!a) return;
  if (a === 'mute') { FILM.mute = !FILM.mute; e.target.closest('button').textContent = FILM.mute ? '🔇' : '🔊'; if (FILM.on) playScene(); return; }
  if (a === 'play') return FILM.on ? stopFilm() : playScene();
  FILM.at = Math.max(0, Math.min(FILM.scenes.length - 1, FILM.at + (a === 'next' ? 1 : -1)));
  if (FILM.on) playScene(); else { filmUi(); drawFilm(0); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && FILM.on) stopFilm(); });
