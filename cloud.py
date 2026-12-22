import base64
import hashlib
import hmac
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import requests

MODEL = "gemini-3.8-flash"
SYMBOLS = os.environ["SYMBOLS"].split(",")
GEMINI_KEY = os.environ["GEMINI_KEY"]
FINNHUB_KEY = os.environ["FINNHUB_KEY"]
MAX_SAVED = 60
CODE = os.environ["VAULT_KEY"]

def _keys(code):
    master = hashlib.sha256(re.sub("[^A-Z2-7]", "", code.upper()).encode()).digest()
    return [hmac.new(master, x, "sha256").digest() for x in (b"enc", b"mac")]

def _aes(mode, key, iv, data):
    r = subprocess.run(["openssl", "enc", mode, "-aes-256-cbc", "-K", key.hex(), "-iv", iv.hex()],
                       input=data, capture_output=True)
    if r.returncode:
        raise RuntimeError("openssl failed")
    return r.stdout

def seal(code, files):
    enc, mac = _keys(code)
    iv = os.urandom(16)
    ct = _aes("-e", enc, iv, json.dumps(files, ensure_ascii=False).encode())
    return json.dumps({"iv": iv.hex(), "ct": base64.b64encode(ct).decode(),
                       "mac": hmac.new(mac, iv + ct, "sha256").hexdigest()})

def unseal(code, text):
    enc, mac = _keys(code)
    box = json.loads(text)
    iv, ct = bytes.fromhex(box["iv"]), base64.b64decode(box["ct"])
    if not hmac.compare_digest(hmac.new(mac, iv + ct, "sha256").hexdigest(), box["mac"]):
        raise RuntimeError("wrong vault code")
    return json.loads(_aes("-d", enc, iv, ct))

STORE = {}
if os.path.exists("vault.json"):
    with open("vault.json", encoding="utf-8") as f:
        STORE = unseal(CODE, f.read())

def load(name, default):
    return json.loads(json.dumps(STORE.get(name, default)))

def save(name, data):
    STORE[name] = data

def finnhub(path, **params):
    try:
        r = requests.get("https://finnhub.io/api/v1/" + path,
                         params={**params, "token": FINNHUB_KEY}, timeout=20)
        if r.ok:
            return r.json()
        print(path, "status", r.status_code)
    except Exception as e:
        print(path, type(e).__name__)
    return None

def gemini(prompt, as_json=False):
    body = {"contents": [{"parts": [{"text": prompt}]}]}
    if as_json:
        body["generationConfig"] = {"responseMimeType": "application/json"}
    r = requests.post(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        headers={"x-goog-api-key": GEMINI_KEY}, json=body, timeout=120)
    if not r.ok:
        raise RuntimeError(f"Gemini status {r.status_code}")
    parts = r.json()["candidates"][0]["content"]["parts"]
    return "".join(p.get("text", "") for p in parts if not p.get("thought"))

def update_quotes():
    out, history = [], load("history.json", {})
    now = datetime.now(ZoneInfo("America/New_York"))
    for s in SYMBOLS:
        q = finnhub("quote", symbol=s)
        if q and q.get("c"):
            day = datetime.fromtimestamp(q["t"], now.tzinfo).date()
            final = now.date() > day or now.hour * 60 + now.minute >= 965
            out.append({"sym": s, "price": q["c"], "chg": round(q.get("dp") or 0, 2),
                        "line": [q["pc"], q["o"], q["c"]], "day": str(day), "final": final})
            if final:
                history.setdefault(str(day), {})[s] = q["c"]
    if out:
        save("quotes.json", out)
        save("history.json", dict(sorted(history.items())[-150:]))

def update_forecast():
    quotes = [q for q in load("quotes.json", []) if q.get("final")]
    log = load("ai_log.json", [])
    known = {(x["day"], x["sym"]) for x in log}
    quotes = [q for q in quotes if (q["day"], q["sym"]) not in known]
    if not quotes:
        return
    news = [{"sym": i["sym"], "title": i["title"], "when": i["when"]} for i in load("data.json", [])[:30]]
    past = {d: v for d, v in list(load("history.json", {}).items())[-20:]}
    prompt = (
        "זה משחק לימודי שמודד כמה קשה לחזות מניות. לכל מניה ברשימה תן הסתברות באחוזים, מספר שלם, "
        "שהמחיר יהיה גבוה מהמחיר הנוכחי אחרי יום מסחר אחד, 5 ימי מסחר ו-20 ימי מסחר. "
        "היה כן לגבי אי הוודאות: בלי מידע חזק ההסתברות קרובה ל-50. "
        "הסתמך רק על הנתונים למטה ואל תמציא. אל תמליץ לקנות או למכור. "
        "החזר JSON בלבד: סימול כמפתח, ובתוכו d1, d5, d20, why, against. "
        "why הוא השיקול המרכזי ו-against הוא מה שעלול להפריך אותו, משפט עברי פשוט אחד לכל אחד.\n")
    data = {"quotes": quotes, "closes": past, "news": news}
    try:
        answer = json.loads(gemini(prompt + json.dumps(data, ensure_ascii=False), True))
    except Exception as e:
        print("forecast failed:", str(e) if isinstance(e, RuntimeError) else type(e).__name__)
        return
    calls = load("forecast.json", {}).get("calls", {})
    for q in quotes:
        try:
            c = answer[q["sym"]]
            p = {k: max(5, min(95, round(float(c[k])))) for k in ("d1", "d5", "d20")}
            calls[q["sym"]] = {**p, "why": str(c["why"]), "against": str(c["against"])}
        except Exception:
            calls.pop(q["sym"], None)
            continue
        for k, n in (("d1", 1), ("d5", 5), ("d20", 20)):
            log.append({"sym": q["sym"], "day": q["day"], "base": q["price"], "n": n, "p": p[k]})
    save("forecast.json", {"when": time.strftime("%d/%m %H:%M"), "calls": calls})
    save("ai_log.json", log[-3000:])

def update_news():
    items = [i for i in load("data.json", []) if not i["report"].startswith("שגיאה")]
    titles = {i.get("src", i["title"]) for i in items}
    day = lambda back: time.strftime("%Y-%m-%d", time.gmtime(time.time() - back * 86400))
    for s in SYMBOLS:
        news = finnhub("company-news", symbol=s, **{"from": day(3), "to": day(0)}) or []
        fresh = next((n for n in news if n.get("headline") and n["headline"] not in titles), None)
        if not fresh:
            continue
        try:
            report = gemini(
                f"מניה: {s}\nכותרת: {fresh['headline']}\nתקציר: {fresh.get('summary', '')}\n\n"
                "כתוב דוח קצר בעברית: מה קרה; חיובי או שלילי ועד כמה משמעותי; "
                "האם זה קשור למנכ\"ל או לאיש מפתח; מתחרים שעלולים להגיב; הסיכון בכניסה לעסקה בדמו. "
                "אם אתה לא בטוח, כתוב זאת ואל תמציא. טקסט פשוט, בלי כוכביות וסולמיות, "
                "שורה ריקה בין סעיפים.")
        except Exception as e:
            print("news stopped:", str(e) if isinstance(e, RuntimeError) else type(e).__name__)
            break
        titles.add(fresh["headline"])
        items.insert(0, {"sym": s, "title": fresh["headline"],
                         "report": report.replace("*", "").replace("#", "").strip(),
                         "when": time.strftime("%d/%m %H:%M")})
        time.sleep(6)
    save("data.json", items[:MAX_SAVED])

def translate_titles():
    items = load("data.json", [])
    todo = [i for i in items if "src" not in i]
    if not todo:
        return
    try:
        answer = json.loads(gemini(
            "תרגם כל כותרת חדשות לעברית פשוטה וטבעית. שמור על המשמעות, המספרים ושמות החברות, "
            "ואל תוסיף מידע. החזר JSON בלבד: המספר של כל כותרת כמפתח והתרגום כערך.\n" +
            json.dumps({str(n): i["title"] for n, i in enumerate(todo)}, ensure_ascii=False), True))
    except Exception as e:
        print("translate failed:", str(e) if isinstance(e, RuntimeError) else type(e).__name__)
        return
    for n, i in enumerate(todo):
        he = answer.get(str(n)) if isinstance(answer, dict) else None
        if isinstance(he, str) and any("א" <= c <= "ת" for c in he):
            i["src"] = i["title"]
            i["title"] = he.strip()
            i["report"] += "\n\nהכותרת המקורית: " + i["src"]
    save("data.json", items)

def update_flash():
    old = load("flash.json", [])
    seen = {i["src"] for i in old}
    today = time.strftime("%Y-%m-%d", time.gmtime())
    yesterday = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 86400))
    found = [(n, "") for n in (finnhub("news", category="general") or [])[:40]]
    for s in SYMBOLS:
        news = finnhub("company-news", symbol=s, **{"from": yesterday, "to": today}) or []
        found += [(n, s) for n in news[:2]]
    fresh = []
    for n, s in sorted(found, key=lambda x: -(x[0].get("datetime") or 0)):
        if n.get("headline") and n["headline"] not in seen:
            seen.add(n["headline"])
            fresh.append({"src": n["headline"], "from": n.get("source", ""), "url": n.get("url", ""),
                          "t": n.get("datetime") or int(time.time()), "sym": s})
    fresh = fresh[:20]
    if not fresh:
        return
    try:
        answer = json.loads(gemini(
            "תרגם כל כותרת חדשות לעברית פשוטה וקצרה, כמו מבזק. שמור על המשמעות, המספרים ושמות החברות, "
            "ואל תוסיף מידע. החזר JSON בלבד: המספר של כל כותרת כמפתח והתרגום כערך.\n" +
            json.dumps({str(k): i["src"] for k, i in enumerate(fresh)}, ensure_ascii=False), True))
    except Exception as e:
        print("flash failed:", str(e) if isinstance(e, RuntimeError) else type(e).__name__)
        return
    good = []
    for k, i in enumerate(fresh):
        he = answer.get(str(k)) if isinstance(answer, dict) else None
        if isinstance(he, str) and any("א" <= c <= "ת" for c in he):
            good.append({**i, "he": he.strip()})
    save("flash.json", sorted(good + old, key=lambda i: -i["t"])[:60])

def update_daily():
    news = [{**i, "report": i["report"][:400]} for i in load("data.json", [])[:20]]
    prompt = (
        "אתה עוזר לימודי לסוחר מתחיל בחשבון דמו. כתוב דוח יומי בעברית פשוטה. "
        "הסתמך רק על הנתונים למטה. אל תמציא מחירים, חדשות או דעות אנליסטים. "
        "נסח שיקולים וסיכונים, לא פקודות קנייה או מכירה, ואל תבטיח רווח. "
        "אם אין מספיק מידע לסעיף, כתוב זאת. בלי כוכביות וסולמיות. "
        "אינך יודע מה יש בתיק של המשתמש, לכן בייעול וביציאה תן שאלות לבדיקה עצמית. "
        "החזר JSON בלבד עם המפתחות: summary, consider, avoid, watch, new_long, new_short, "
        "improve, exit, new_strategy, develop_strategy. כל ערך הוא טקסט של 2 עד 4 משפטים.\n")
    data = {"quotes": load("quotes.json", []), "news": news}
    try:
        report = json.loads(gemini(prompt + json.dumps(data, ensure_ascii=False), True))
        report["when"] = time.strftime("%d/%m %H:%M")
        save("daily.json", report)
        message = str(report.get("summary", ""))
    except Exception as e:
        print("daily failed:", str(e) if isinstance(e, RuntimeError) else type(e).__name__)
        message = "הדוח היומי לא נוצר הפעם. באפליקציה מופיע הדוח הקודם."
    try:
        requests.post("https://ntfy.sh/", timeout=20, json={
            "topic": os.environ["NTFY_TOPIC"], "title": "הדוח היומי",
            "message": message, "click": os.environ["SITE"]})
    except Exception as e:
        print("ntfy", type(e).__name__)

update_quotes()
update_flash()
if "full" in sys.argv:
    update_news()
    translate_titles()
    update_daily()
    update_forecast()
with open("vault.json", "w", encoding="utf-8") as f:
    f.write(seal(CODE, STORE))
print("done")
