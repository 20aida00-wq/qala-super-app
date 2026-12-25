import { NextResponse } from 'next/server';

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  let specJson = '{}';
  try {
    const apiBase = (process.env.API_BACKEND_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');
    const res = await fetch(`${apiBase}/api/openapi.json`, { cache: 'no-store' });
    if (res.ok) {
      specJson = JSON.stringify(await res.json());
    }
  } catch {
    // fallback empty spec
  }

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>QALA Universal Super App API • OpenAPI / Swagger</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #F3F4F6;
      color: #111111;
    }
    header {
      background: #111111;
      color: #FFFFFF;
      padding: 24px 32px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .badge {
      background: rgba(255,255,255,0.16);
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }
    .back-btn {
      color: #111111;
      background: #FFFFFF;
      text-decoration: none;
      padding: 8px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
    }
    main { max-width: 1120px; margin: 28px auto; padding: 0 20px 60px; }
    .intro {
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      border-radius: 16px;
      padding: 20px 24px;
      margin-bottom: 24px;
    }
    .tag-section { margin-bottom: 28px; }
    .tag-title { font-size: 18px; font-weight: 800; margin: 0 0 6px; }
    .tag-desc { font-size: 13px; color: #6B7280; margin: 0 0 12px; }
    .endpoint {
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      border-radius: 14px;
      padding: 14px 18px;
      margin-bottom: 10px;
    }
    .ep-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .ep-left { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .method {
      font-family: ui-monospace, monospace;
      font-size: 12px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 8px;
      text-transform: uppercase;
      color: #FFFFFF;
    }
    .m-get { background: #111111; }
    .m-post { background: #16A34A; }
    .m-patch { background: #F59E0B; color: #111111; }
    .path { font-family: ui-monospace, monospace; font-weight: 700; font-size: 14px; }
    .summary { font-size: 13.5px; color: #6B7280; }
    .try-btn {
      background: #F3F4F6;
      border: 1px solid #E5E7EB;
      border-radius: 9px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .try-btn:hover { border-color: #111111; }
    pre {
      margin: 12px 0 0;
      background: #111111;
      color: #F3F4F6;
      padding: 12px;
      border-radius: 10px;
      font-size: 12px;
      overflow-x: auto;
      max-height: 240px;
      display: none;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <strong style="font-size:22px;letter-spacing:-0.03em;">QALA API</strong>
      <span class="badge">OpenAPI 3.0.3 • Swagger</span>
      <span class="badge">WebSocket ws://localhost:4000/ws</span>
    </div>
    <div style="display:flex;gap:10px;align-items:center;">
      <a href="/api/openapi.json" target="_blank" class="back-btn" style="background:#262626;color:#FFF;">openapi.json</a>
      <a href="/ru" class="back-btn">← На витрину QALA</a>
    </div>
  </header>
  <main>
    <div class="intro" id="info-box"></div>
    <div id="endpoints-root"></div>
  </main>
  <script>
    const spec = ${specJson};
    const infoBox = document.getElementById('info-box');
    infoBox.innerHTML = '<h1 style="margin:0 0 8px;font-size:22px;">' + (spec.info?.title || 'QALA API') + ' <span style="font-size:13px;color:#6B7280;">v' + (spec.info?.version || '1.0.0') + '</span></h1>' +
      '<p style="margin:0;font-size:14px;color:#6B7280;line-height:1.5;">' + (spec.info?.description || '') + '</p>';

    const root = document.getElementById('endpoints-root');
    const tags = spec.tags || [];
    const grouped = {};
    for (const [pathStr, methods] of Object.entries(spec.paths || {})) {
      for (const [method, meta] of Object.entries(methods)) {
        const tagName = (meta.tags && meta.tags[0]) || 'General';
        grouped[tagName] = grouped[tagName] || [];
        grouped[tagName].push({ pathStr, method, meta });
      }
    }

    let idx = 0;
    for (const tag of tags) {
      const list = grouped[tag.name] || [];
      if (!list.length) continue;
      const sec = document.createElement('section');
      sec.className = 'tag-section';
      sec.innerHTML = '<h2 class="tag-title">' + tag.name + '</h2><p class="tag-desc">' + (tag.description || '') + '</p>';

      for (const item of list) {
        idx++;
        const outId = 'out-' + idx;
        const canTryGet = item.method === 'get' && !item.pathStr.includes('{');
        const div = document.createElement('div');
        div.className = 'endpoint';
        div.innerHTML =
          '<div class="ep-head">' +
            '<div class="ep-left">' +
              '<span class="method m-' + item.method + '">' + item.method + '</span>' +
              '<span class="path">' + item.pathStr + '</span>' +
              '<span class="summary">' + (item.meta.summary || '') + '</span>' +
            '</div>' +
            (canTryGet ? '<button class="try-btn" onclick="runGet(\\'' + item.pathStr + '\\', \\'' + outId + '\\')">Try GET</button>' : '') +
          '</div>' +
          '<pre id="' + outId + '"></pre>';
        sec.appendChild(div);
      }
      root.appendChild(sec);
    }

    async function runGet(url, outId) {
      const pre = document.getElementById(outId);
      pre.style.display = 'block';
      pre.textContent = 'Загрузка ' + url + ' ...';
      try {
        const res = await fetch(url);
        const data = await res.json();
        pre.textContent = JSON.stringify(data, null, 2);
      } catch (err) {
        pre.textContent = 'Error: ' + err;
      }
    }
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
