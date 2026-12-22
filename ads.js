/* Off until ads.json exists with "on": true. While off, nothing is drawn and nothing is loaded from Google. */
const ADS = { conf: null, preview: /[?&]ads=preview/.test(location.search), loaded: false, box: null, screens: ['learn', 'news', 'stocks'] };
/* The subscription will set this. A paying member never sees an ad and never loads one. */
const adFree = () => window.MEMBER?.paid === true;
const goodAds = c => c && c.on === true && /^ca-pub-\d{16}$/.test(c.client) && /^\d{6,14}$/.test(c.slot);

function adPlace() {
  const box = ADS.box;
  if (!box) return;
  const reading = !!document.querySelector('main details[open]');
  const ok = !adFree() && ADS.screens.includes(current) && prefs.mode !== 'focus' && !reading;
  const was = box.hidden;
  box.hidden = !ok;
  if (ok && !ADS.preview && !ADS.loaded) {
    ADS.loaded = true;
    const q = window.adsbygoogle = window.adsbygoogle || [];
    q.requestNonPersonalizedAds = 1;
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADS.conf.client;
    s.onerror = () => { box.remove(); ADS.box = null; };
    document.head.append(s);
    q.push({});
  }
  if (was !== box.hidden) dispatchEvent(new Event('resize'));
}
function adStart() {
  if (!ADS.preview && (adFree() || !goodAds(ADS.conf))) return;
  const css = document.createElement('style');
  css.textContent = `#adBox{flex:none;display:flex;flex-direction:column;align-items:center;padding:4px 0 6px}#adBox[hidden]{display:none}#adBox small{font-size:10px;color:var(--muted);line-height:14px}
#adBox .slot{width:320px;height:50px;overflow:hidden}@media(min-width:1100px){#adBox{order:9;justify-content:center;width:176px;padding:12px 8px}#adBox .slot{width:160px;height:600px;max-height:80dvh}}
#adBox .demo{display:grid;place-items:center;border:1px dashed #ffffff55;border-radius:8px;font-size:13px;color:var(--muted);text-align:center}`;
  document.head.append(css);
  const b = document.createElement('aside');
  b.id = 'adBox'; b.hidden = true;
  b.setAttribute('aria-label', 'פרסומת');
  b.innerHTML = '<small>פרסומת</small>' + (ADS.preview ? '<div class="slot demo">כאן תופיע פרסומת</div>' : `<ins class="adsbygoogle slot" style="display:block" data-ad-client="${ADS.conf.client}" data-ad-slot="${ADS.conf.slot}"></ins>`);
  document.getElementById('screen').before(b);
  ADS.box = b;
  const old = show;
  show = tab => { old(tab); adPlace(); };
  document.getElementById('screen').addEventListener('toggle', () => setTimeout(adPlace), true);
  document.addEventListener('click', () => setTimeout(adPlace, 60));
  adPlace();
}
document.addEventListener('DOMContentLoaded', () => { get('ads.json', null).then(c => { ADS.conf = c; adStart(); }); });
