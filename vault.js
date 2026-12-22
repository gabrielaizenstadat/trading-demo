const SEALED = ['quotes.json', 'data.json', 'daily.json', 'history.json', 'forecast.json', 'ai_log.json', 'flash.json', 'candles.json', 'events.json', 'weekly.json'];
const VAULT = { local: ['localhost', '127.0.0.1'].includes(location.hostname), code: '', open: false, cache: null, note: '' };
try { VAULT.code = localStorage.getItem('vaultCode') || ''; } catch (e) {}

const vaultFetch = window.fetch.bind(window);
const hexBytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
async function unseal(code) {
  const r = await vaultFetch('vault.json?t=' + Date.now());
  if (!r.ok) throw new Error('הנתונים עוד לא מוכנים. נסה בעוד כמה דקות.');
  const box = await r.json(), enc = new TextEncoder(), S = crypto.subtle;
  const master = await S.digest('SHA-256', enc.encode(code.toUpperCase().replace(/[^A-Z2-7]/g, '')));
  const root = await S.importKey('raw', master, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const encKey = await S.importKey('raw', await S.sign('HMAC', root, enc.encode('enc')), 'AES-CBC', false, ['decrypt']);
  const macKey = await S.importKey('raw', await S.sign('HMAC', root, enc.encode('mac')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const iv = hexBytes(box.iv), ct = Uint8Array.from(atob(box.ct), c => c.charCodeAt(0)), all = new Uint8Array(iv.length + ct.length);
  all.set(iv); all.set(ct, iv.length);
  if (!await S.verify('HMAC', macKey, hexBytes(box.mac), all)) throw new Error('הקוד לא נכון.');
  return JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-CBC', iv }, encKey, ct)));
}

const vaultReady = new Promise(go => document.addEventListener('DOMContentLoaded', () => setTimeout(() => { vaultSetup(); go(); })));
if (!VAULT.local) {
  const first = VAULT.code ? unseal(VAULT.code).then(d => { VAULT.open = true; return d; }, e => { VAULT.note = e.message; return null; }) : Promise.resolve(null);
  VAULT.cache = first;
  window.fetch = async (url, opt) => {
    const name = typeof url === 'string' ? url.split('?')[0] : '';
    if (!SEALED.includes(name)) return vaultFetch(url, opt);
    let d = await VAULT.cache;
    await vaultReady;
    if (d && url.includes('?')) {
      try { d = await unseal(VAULT.code); VAULT.cache = Promise.resolve(d); } catch (e) {}
    }
    return d && name in d ? new Response(JSON.stringify(d[name])) : new Response('', { status: 404 });
  };
}

function vaultSetup() {
  if (VAULT.local) return;
  const settings = VIEWS.settings, news = VIEWS.news, stocks = VIEWS.stocks;
  VIEWS.settings = () => settings() + `<section data-sec="גישה"><div data-set class="card">${VAULT.open
    ? '<b>🔓 הנתונים הפרטיים פתוחים במכשיר הזה</b><p class="muted" style="margin:8px 0">המחירים, החדשות, הדוחות והניחושים מוצפנים באתר, ונפתחים רק עם הקוד שלך.</p><button class="pill" data-vlock style="padding:10px 18px;font-size:14px">נעל במכשיר הזה</button>'
    : `<b>🔒 גישה לנתונים הפרטיים</b><p class="muted" style="margin:8px 0">למנהל האתר בלבד. הקוד מופיע ב-Termux אחרי ההעלאה.</p>
      <input id="vcode" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="קוד גישה" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" style="width:100%;height:46px;padding:0 12px;border-radius:14px;border:1px solid #ffffff33;background:#ffffff14;color:inherit;font-size:16px">
      <p id="vnote" class="down" role="alert" style="min-height:20px;font-size:14px;margin:6px 0">${esc(VAULT.note)}</p><button class="pill" data-vopen style="width:100%">פתח</button>`}</div></section>`;
  VAULT.cache.then(d => {
    if (d) return;
    ['recs', 'predict'].forEach(t => document.querySelector(`.tabs [data-tab=${t}]`)?.remove());
    VIEWS.news = () => {
      const box = document.createElement('div');
      box.innerHTML = news();
      return '<h1>חדשות</h1>' + [...box.querySelectorAll('[data-sec]')].filter(s => /לייב|לוח/.test(s.dataset.sec)).map(s => s.outerHTML).join('');
    };
    VIEWS.stocks = () => {
      const box = document.createElement('div');
      box.innerHTML = stocks();
      box.querySelector('[data-sec="מחירים"]')?.remove();
      return box.innerHTML.replace('לסימול הזה אין מחירים בענן, אז אין לי מה לתאר.', 'תיאור של יום המסחר לא זמין כאן.');
    };
  });
  document.getElementById('screen').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('vlock' in b.dataset) { try { localStorage.removeItem('vaultCode'); } catch (x) {} location.reload(); }
    if ('vopen' in b.dataset) {
      const code = document.getElementById('vcode').value, say = t => { document.getElementById('vnote').textContent = t; };
      b.disabled = true;
      say('בודק...');
      try {
        await unseal(code);
        localStorage.setItem('vaultCode', code.trim());
        location.reload();
      } catch (x) { say(x.message || 'לא הצלחתי לפתוח.'); b.disabled = false; }
    }
  });
}
