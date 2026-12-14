# QALA Super App — Быстрый деплой демо (Vercel + Railway)

## 1. Backend API (`qala/api`) → Railway
1. Создайте новый проект в **Railway** → **Deploy from GitHub Repo** → выберите этот репозиторий.
2. В настройках сервиса укажите **Root Directory**: `qala/api` (или `api`, если корень — папка `qala`).
3. Railway автоматически запустит `npm start` (`node --no-warnings src/server.ts`).
4. В разделе **Settings → Networking** нажмите **Generate Domain** и скопируйте URL (например: `https://qala-api-production.up.railway.app`).

## 2. Frontend Web & PWA (`qala/web`) → Vercel
1. Создайте новый проект в **Vercel** → **Import Git Repository**.
2. В настройках **Root Directory** выберите `web`.
3. В разделе **Environment Variables** добавьте переменную:
   - `API_BACKEND_URL` = `https://ваш-домен-на-railway.up.railway.app`
4. Нажмите **Deploy** — через ~1 минуту вы получите рабочую публичную ссылку `https://...vercel.app`, которую можно открывать с любого смартфона и ПК.
