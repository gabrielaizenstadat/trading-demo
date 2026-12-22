document.addEventListener('DOMContentLoaded', () => {
  let store = {};
  try { store = JSON.parse(localStorage.getItem('pause')) || {}; } catch (e) {}
  try { prefs.pause = JSON.parse(localStorage.getItem('prefs'))?.pause !== false; } catch (e) { prefs.pause = true; }
  const keep = () => { try { localStorage.setItem('pause', JSON.stringify(store)); } catch (e) {} };

  const style = document.createElement('style');
  style.textContent = `
  #pause{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:20px;background:#05070fe6}
  #pause>div{width:100%;max-width:420px;padding:24px;border-radius:28px;background:#141a3a;text-align:center;line-height:1.6}
  #pause button{width:100%;min-height:48px;margin-top:10px;border:0;border-radius:99px;background:#ffffff1f;color:inherit;font-size:16px}
  #pause .go{background:linear-gradient(135deg,#6d7cff,#b66dff);font-weight:700}
  #pause .air{width:130px;height:130px;margin:14px auto;border-radius:50%;background:radial-gradient(circle,#6d7cff,#27d9c066);animation:air 10s ease-in-out infinite}
  .m-dark #pause>div{background:#111}
  @keyframes air{0%,100%{transform:scale(.6)}40%{transform:scale(1)}}
  @media(prefers-reduced-motion:reduce){#pause .air{animation:none}}`;
  document.head.append(style);

  let before = null;
  function box(html) {
    if (!document.getElementById('pause')) before = document.activeElement;
    document.getElementById('pause')?.remove();
    const d = document.createElement('div');
    d.id = 'pause';
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-modal', 'true');
    d.setAttribute('aria-label', 'הצעה להפסקה');
    d.innerHTML = `<div>${html}</div>`;
    document.body.append(d);
    d.querySelector('button').focus();
    return d;
  }
  const close = () => { document.getElementById('pause')?.remove(); before?.focus?.(); };

  function rest() {
    const d = box(`<b style="font-size:22px">הפסקה</b><div class="air"></div><p>לנשום לאט, לקום, לשתות מים.</p>
      <p id="left" style="font-size:28px;font-weight:800" dir="ltr"></p><button data-end>לסיים עכשיו</button>`);
    d.querySelector('[data-end]').onclick = () => { store.until = 0; keep(); close(); };
    const tick = () => {
      if (!d.isConnected) return;
      const s = Math.ceil((store.until - Date.now()) / 1000);
      if (s <= 0) {
        store.until = 0;
        keep();
        const f = box('<b style="font-size:22px">חזרת 👋</b><p style="margin-top:8px">לפני שממשיכים: יש לך סיבה לעסקה הבאה, או רק דחף?</p><button class="go">המשך</button>');
        f.querySelector('button').onclick = close;
        return;
      }
      d.querySelector('#left').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      setTimeout(tick, 500);
    };
    tick();
  }

  function offer(kind, title, text, quietMin) {
    if (!prefs.pause || document.getElementById('pause') || Date.now() - (store[kind] || 0) < quietMin * 60000) return;
    store[kind] = Date.now();
    keep();
    const d = box(`<div style="font-size:44px">☕</div><b style="font-size:21px">${title}</b><p style="margin:8px 0 6px">${text}</p>
      <button class="go" data-rest="10">הפסקה של 10 דקות</button><button data-rest="30">הפסקה של 30 דקות</button><button data-no>להמשיך בכל זאת</button>`);
    d.querySelectorAll('[data-rest]').forEach(b => { b.onclick = () => { store.until = Date.now() + b.dataset.rest * 60000; keep(); used = 0; rest(); }; });
    d.querySelector('[data-no]').onclick = close;
  }

  function afterTrade() {
    const now = trades.filter(t => isDone(t) && new Date(t.end).toDateString() === today()).sort((a, b) => b.end - a.end);
    if (lostToday() >= prefs.cap * 0.02) offer('limit', 'הגעת לתקרת ההפסד היומית', 'הפסדת היום 2% מהתיק או יותר. עדיף לסיים להיום ולחזור מחר בראש נקי. אם קשה לך לעצור, דבר עם מישהו קרוב.', 60);
    else if (now.length >= 3 && now.slice(0, 3).every(t => result(t) < 0)) offer('streak', 'שלושה הפסדים ברצף', 'זה קורה לכולם. דווקא עכשיו קל לשבור כללים כדי להחזיר מהר.', 60);
  }
  document.getElementById('screen').addEventListener('click', e => {
    if (e.target.closest('[data-jclose]')) setTimeout(() => { if (trades.some(t => isDone(t) && Date.now() - t.end < 3000)) afterTrade(); }, 700);
    if (e.target.closest('[data-jfeel=revenge]')) offer('revenge', 'רוצה להחזיר הפסד?', 'זו ההרגשה הכי יקרה במסחר. השוק לא יודע שהפסדת, והוא לא חייב לך כלום.', 20);
  });

  let used = 0, touched = Date.now(), last = Date.now();
  ['pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { touched = Date.now(); }, { passive: true }));
  setInterval(() => {
    const now = Date.now(), gap = Math.min(now - last, 30000);
    last = now;
    if (now - touched > 600000) used = 0;
    else if (!document.hidden && now - touched < 180000) used += gap;
    if (used >= 45 * 60000) { used = 0; offer('time', '45 דקות מול המסך', 'העיניים והראש צריכים אוויר. הגרפים יחכו לך.', 40); }
    const h = new Date().getHours();
    if (!document.hidden && h < 6 && now - touched < 60000) offer('night', 'כבר מאוחר', 'כשעייפים מחליטים פחות טוב. אפשר להמשיך מחר, שום דבר לא בורח.', 720);
  }, 15000);

  const settings = VIEWS.settings;
  VIEWS.settings = () => settings().replace(/(<label class="opt"><span>פס כותרות)/, `${check('pause', 'הצעות להפסקה')}$1`);
  if (store.until > Date.now()) rest();
});
