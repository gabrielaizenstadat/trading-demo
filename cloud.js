if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
  const recs = VIEWS.recs;
  VIEWS.recs = () => recs()
    .replace(/<button class="pill"[\s\S]*?<\/button>/, `<a class="pill" style="text-decoration:none" target="_blank" href="https://github.com/${location.hostname.split('.')[0]}/${location.pathname.split('/')[1]}/actions/workflows/update.yml">הכן דוח עכשיו</a>`)
    .replace('עוד אין דוח. לחץ על הכפתור.', 'הדוח הראשון עוד לא מוכן.');
  VIEWS.settings = () => `<h1>הגדרות</h1>
    <div class="card">האפליקציה רצה בענן</div>
    <div class="card">דוחות: בבוקר ובלילה, עם התראה ב-ntfy</div>
    <div class="card">מחירים: בערך פעם בשעה בזמן המסחר</div>`;
}
