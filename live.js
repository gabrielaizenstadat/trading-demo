const LIVE = [
  { id: 'tv10', name: '🇮🇱 ערוץ 10', about: 'ערוץ הכלכלה, בעברית. נפתח באתר הערוץ.', link: 'https://tv10.co.il/live/' },
  { id: 'bloomberg', name: 'Bloomberg', about: 'שווקים מכל העולם, באנגלית.', channel: 'UCIALMKvObZNtJ6AmdCLP7Lg' },
  { id: 'yahoo', name: 'Yahoo Finance', about: 'מניות ארצות הברית, באנגלית. בעיקר בשעות המסחר.', channel: 'UCEAZeUIeJs0IjQiqTCdVSIg' },
];

const liveLink = c => c.link || `https://www.youtube.com/channel/${c.channel}/live`;

let flash = [];
let flashAt = 0;

const flashTime = t => new Date(t * 1000).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const flashCard = i => `<div class="card"><span class="muted">${flashTime(i.t)} · ${esc(i.from)}</span>${i.sym ? ` <b>${esc(i.sym)}</b>` : ''}
  <div style="font-weight:600;margin:3px 0">${esc(i.he)}</div>
  ${/^https:\/\//.test(i.url) ? `<a href="${esc(i.url)}" target="_blank" rel="noopener" style="color:#9aa5ff;font-size:13px">למקור באנגלית</a>` : ''}</div>`;

function tick(step) {
  const box = document.getElementById('ticker');
  if (!box || !flash.length) return;
  flashAt = (flashAt + step) % Math.min(flash.length, 20);
  box.textContent = flash[flashAt].he;
  if (step && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    box.animate([{ opacity: 0, transform: 'translateY(14px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,1.6,.4,1)' });
  }
}

function toast(i) {
  document.getElementById('toast')?.remove();
  const t = document.createElement('button');
  t.id = 'toast';
  t.textContent = '⚡ ' + i.he;
  t.style.cssText = 'position:fixed;top:12px;left:12px;right:12px;z-index:50;max-width:560px;margin:auto;padding:14px 18px;border:0;border-radius:20px;background:linear-gradient(135deg,#6d7cff,#b66dff);color:#fff;font-size:15px;font-weight:600;text-align:right;box-shadow:0 10px 30px #0008';
  t.onclick = () => { t.remove(); show('news'); };
  document.body.append(t);
  t.animate([{ transform: 'translateY(-120%)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  setTimeout(() => t.remove(), 8000);
}

async function loadFlash(first) {
  const list = await get('flash.json?t=' + Date.now(), null);
  if (!Array.isArray(list)) return;
  const known = new Set(flash.map(i => i.src));
  const fresh = list.filter(i => !known.has(i.src));
  if (!fresh.length) return;
  flash = list;
  flashAt = 0;
  if (!first) toast(fresh[0]);
  const busyHere = document.querySelector('#player iframe, details[open]');
  if (current === 'news' && !busyHere) show('news'); else tick(0);
}

const newsPlain = VIEWS.news;
VIEWS.news = () => {
  const box = document.createElement('div');
  box.innerHTML = newsPlain();
  box.querySelector('h1').remove();
  return `<h1>חדשות</h1>
    ${flash.length ? `<div style="display:flex;align-items:center;gap:10px;height:48px;margin-bottom:10px;padding:0 12px;border-radius:16px;background:#ff5d7326;overflow:hidden"><b class="down" style="flex:none">⚡</b>
      <div id="ticker" style="font-size:14px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(flash[flashAt].he)}</div></div>` : ''}
    <section data-sec="מבזקים">${flash.map(flashCard).join('') || empty('המבזקים יופיעו אחרי העדכון הבא מהענן.')}</section>
    <section data-sec="כתבות">${box.innerHTML}</section>
    <section data-sec="🔴 לייב"><div data-live style="grid-column:1/-1;width:100%;max-width:760px">
      <div id="player" style="aspect-ratio:16/9;border-radius:20px;overflow:hidden;background:#05070f;display:grid;place-items:center;text-align:center;padding:0">
        <p class="muted" style="padding:16px">בחר ערוץ למטה והשידור ייפתח כאן</p></div>
      ${LIVE.map(c => `<div style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:10px 12px;border-radius:18px;background:#ffffff14">
        <div style="flex:1;min-width:0"><b>${c.name}</b><div class="muted" style="font-size:13px">${c.about}</div></div>
        ${c.channel ? `<button class="pill" data-play="${c.id}" style="padding:10px 14px;font-size:14px">▶ נגן</button>` : ''}
        <a class="pill" href="${liveLink(c)}" target="_blank" rel="noopener" style="padding:10px 14px;font-size:14px;text-decoration:none;${c.channel ? 'background:#ffffff26' : ''}">${c.channel ? 'ביוטיוב' : 'פתח'}</a></div>`).join('')}
      <p class="muted" style="font-size:12px;margin-top:6px">הנגן ריק? נסה "ביוטיוב". הפס האדום למעלה מציג כותרות מתורגמות, לא תרגום של השידור.</p>
    </div></section>`;
};

document.getElementById('screen').addEventListener('click', e => {
  const b = e.target.closest('[data-play]');
  if (!b) return;
  const c = LIVE.find(x => x.id === b.dataset.play);
  const f = document.createElement('iframe');
  f.src = `https://www.youtube.com/embed/live_stream?channel=${c.channel}&autoplay=1&playsinline=1&cc_load_policy=1&hl=he`;
  f.title = c.name;
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.style.cssText = 'width:100%;height:100%;border:0';
  document.getElementById('player').replaceChildren(f);
  document.querySelectorAll('[data-play]').forEach(x => { x.textContent = x === b ? '● מנגן' : '▶ נגן'; });
});

setInterval(() => { if (!document.hidden) tick(1); }, 6000);
setInterval(() => { if (!document.hidden) loadFlash(); }, 300000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadFlash(); });
loadFlash(true);
