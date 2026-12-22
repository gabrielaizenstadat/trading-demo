const uiStyle = document.createElement('style');
uiStyle.textContent = `
html,body{height:100%;overflow:hidden}
body{display:flex;flex-direction:column;height:100dvh;min-height:0;padding:0}
main{flex:1;min-height:0;width:100%;position:relative;overflow:hidden auto;padding:12px 12px 6px;display:flex;flex-direction:column}
main>*{flex:none}
main>p.muted{margin-bottom:8px}
main h1{font-size:22px;margin:0 0 8px}
main .card{border-radius:22px;padding:14px;margin-bottom:10px}
.subtabs{display:flex;gap:4px;margin-bottom:10px;padding:4px;border-radius:99px;background:#ffffff14}
.subtabs button{flex:1;min-width:0;min-height:40px;border:0;border-radius:99px;background:none;color:var(--muted);font-size:14px;padding:4px;white-space:nowrap}
.subtabs button[aria-pressed=true]{background:linear-gradient(135deg,#6d7cff,#b66dff);color:#fff;font-weight:700}
main>[data-sec]{flex:1 0 auto}
main>[data-sec][hidden],main [data-off]{display:none!important}
main>[data-sec="גרף"]{display:flex;flex-direction:column;flex:1 1 0;min-height:260px}
main #chart{flex:1;height:auto!important;min-height:0!important}
main #chart+p{margin:6px 0!important;font-size:13px}
.pager{display:flex;align-items:center;justify-content:center;gap:18px;height:48px}
.pager button{width:64px;height:44px;border:0;border-radius:99px;background:#ffffff1f;color:inherit;font-size:20px}
.pager button:disabled{opacity:.25}
main details.card>summary{cursor:pointer;min-height:28px}
main details.card[open]{position:absolute;inset:0;z-index:5;margin:0;border-radius:0;border:0;overflow:auto;background:#10162e;padding:0 max(16px,calc(50% - 380px)) 24px;animation:none;transform:none;overscroll-behavior:contain}
main details.card[open]>summary{position:sticky;top:0;z-index:1;list-style:none;display:flex;justify-content:space-between;align-items:center;padding:14px 0;background:#10162e;font-size:18px}
main details.card[open]>summary::-webkit-details-marker{display:none}
main details.card[open]>summary::after{content:"✕ סגור";font-size:14px;padding:9px 16px;border-radius:99px;background:#ffffff1f;white-space:nowrap}
main.reading{overflow:hidden}
.tabs{position:static;flex:none;margin:0 8px;padding:5px 2px;border-radius:26px}
.tabs button{flex:1;min-width:0;min-height:50px;padding:2px 0;font-size:10.5px;cursor:pointer}
.tabs label{pointer-events:none}
.tabs .ico{width:30px;height:30px}
.disclaimer{position:static;flex:none;margin:2px 0 4px;font-size:10px}
@media(min-width:900px){
body{flex-direction:row}
.tabs{order:-1;flex-direction:column;justify-content:center;width:112px;margin:12px;gap:6px}
.tabs button{flex:none;min-height:74px;font-size:13px}
.tabs .ico{width:40px;height:40px}
main{padding:20px 28px 26px}
main h1{font-size:28px}
.subtabs{max-width:640px;width:100%}
main>[data-sec]:not([data-sec="גרף"]){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 14px;align-content:start}
main>[data-sec]>[data-form],main>[data-sec="ניחוש"]>.card,main>[data-sec="הזירה"]>.card{grid-column:1/-1;width:100%;max-width:640px}
.disclaimer{position:fixed;bottom:2px}
}`;
document.head.append(uiStyle);

const uiMain = document.getElementById('screen');
const uiPick = {}, uiPage = {};
const STAGE_NAMES = ['יסודות', 'גרפים', 'סיכון', 'דרכים', 'מבחן', 'מילון'];

function uiSection(name, nodes) {
  const s = document.createElement('section');
  s.dataset.sec = name;
  uiMain.append(s);
  s.append(...nodes);
}

function uiSplit(tab) {
  if (uiMain.querySelector(':scope > [data-sec]')) return;
  const kids = [...uiMain.children];
  const cards = kids.filter(k => k.classList.contains('card') && k.id !== 'progress');
  if (tab === 'stocks') {
    uiSection('גרף', kids.filter(k => k.tagName !== 'H1' && !k.classList.contains('card')));
    uiSection('מחירים', cards);
  } else if (tab === 'learn' && uiMain.querySelector(':scope > h2')) {
    const groups = [];
    kids.forEach(k => {
      if (k.tagName === 'H2') { groups.push([]); k.remove(); }
      else if (groups.length && k.classList.contains('card')) groups.at(-1).push(k);
    });
    groups.forEach((g, i) => uiSection(STAGE_NAMES[i], g));
  } else if (tab === 'recs' && cards.length > 5) {
    const i = cards.findIndex(c => c.textContent.includes('השקעות חדשות') && c.tagName === 'DETAILS');
    uiSection('היום', cards.slice(0, i));
    uiSection('רעיונות', cards.slice(i));
  } else uiSection('הכול', cards);
}

function uiPaginate(tab) {
  uiMain.querySelector('.pager')?.remove();
  const sec = uiMain.querySelector(':scope > [data-sec]:not([hidden])');
  if (!sec || sec.dataset.sec === 'גרף') return;
  const items = [...sec.children].filter(c => c.classList.contains('card'));
  items.forEach(c => c.removeAttribute('data-off'));
  if (items.length < 2) return;
  const cols = getComputedStyle(sec).display === 'grid' ? 3 : 1;
  const top = sec.offsetTop, pad = parseFloat(getComputedStyle(uiMain).paddingBottom);
  const room = uiMain.clientHeight - top - pad;
  const rows = [];
  for (let i = 0; i < items.length; i += cols) {
    const row = items.slice(i, i + cols);
    rows.push([row, Math.max(...row.map(c => c.offsetHeight + parseFloat(getComputedStyle(c).marginBottom)))]);
  }
  if (rows.reduce((a, r) => a + r[1], 0) <= room) return;
  const pages = [[]];
  let used = 0;
  rows.forEach(([row, h]) => {
    if (used && used + h > room - 48) { pages.push([]); used = 0; }
    pages.at(-1).push(...row);
    used += h;
  });
  const key = tab + sec.dataset.sec;
  const bar = document.createElement('div');
  bar.className = 'pager';
  bar.innerHTML = '<button aria-label="הקודם">▶</button><span aria-live="polite"></span><button aria-label="הבא">◀</button>';
  uiMain.append(bar);
  const [prev, next] = bar.querySelectorAll('button');
  const go = p => {
    uiPage[key] = p = Math.max(0, Math.min(pages.length - 1, p));
    items.forEach(c => c.toggleAttribute('data-off', !pages[p].includes(c)));
    bar.querySelector('span').textContent = `${p + 1} מתוך ${pages.length}`;
    prev.disabled = p === 0;
    next.disabled = p === pages.length - 1;
    uiMain.scrollTop = 0;
  };
  prev.onclick = () => go(uiPage[key] - 1);
  next.onclick = () => go(uiPage[key] + 1);
  go(uiPage[key] || 0);
}

function uiLayout(tab) {
  uiMain.classList.remove('reading');
  uiSplit(tab);
  const secs = [...uiMain.querySelectorAll(':scope > [data-sec]')];
  const names = secs.map(s => s.dataset.sec);
  if (!names.includes(uiPick[tab])) uiPick[tab] = names[0];
  secs.forEach(s => { s.hidden = s.dataset.sec !== uiPick[tab]; });
  if (secs.length > 1) {
    const bar = document.createElement('div');
    bar.className = 'subtabs';
    names.forEach(n => {
      const b = document.createElement('button');
      b.textContent = n;
      b.setAttribute('aria-pressed', n === uiPick[tab]);
      b.onclick = () => {
        uiPick[tab] = n;
        secs.forEach(s => { s.hidden = s.dataset.sec !== n; });
        bar.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
        uiMain.scrollTop = 0;
        uiPaginate(tab);
      };
      bar.append(b);
    });
    uiMain.querySelector('h1').after(bar);
  }
  uiPaginate(tab);
}

const showPlain = show;
show = tab => {
  showPlain(tab);
  uiMain.scrollTop = 0;
  uiLayout(tab);
};

let sheetOpen = false;
uiMain.addEventListener('toggle', e => {
  const d = e.target;
  if (!d.isConnected || !d.matches('details.card')) return;
  uiMain.classList.toggle('reading', d.open);
  if (d.open) {
    uiMain.scrollTop = 0;
    d.scrollTop = 0;
    if (!sheetOpen) { sheetOpen = true; history.pushState({ sheet: 1 }, ''); }
  } else if (sheetOpen) { sheetOpen = false; history.back(); }
}, true);
addEventListener('popstate', () => {
  sheetOpen = false;
  uiMain.querySelectorAll('details.card[open]').forEach(d => { d.open = false; });
});

let uiTimer;
addEventListener('resize', () => {
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => {
    if (!uiMain.classList.contains('reading') && !uiMain.contains(document.activeElement?.closest('input,textarea'))) uiPaginate(current);
  }, 200);
});
