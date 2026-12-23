# Обвал

`index.html` — готовая игра одним файлом, работает без интернета. Открывается двойным кликом в браузере.

- `npm i && npm run build` — пересобрать после правок в `src/`
- `node tools/sim.mjs 500` — бои ботов без графики, таблица баланса
- `python3 tools/test.py` — проверка клавиш и полного матча (нужен Playwright)

Герои и их цифры: `src/heroes.js`. Остров: `src/arena.js`. Модели: `src/models.js`. Боты: `src/ai.js`.

## Онлайн (сервер для Render)

Онлайн работает только когда страница открыта с сервера (по http/https), не файлом.

- Локально: `npm i && npm run build && npm start` → http://localhost:3000
- Render: создать Web Service из репозитория, либо по `render.yaml` (Blueprint):
  - Build Command: `npm install && npm run build`
  - Start Command: `npm start`
  - Порт берётся из `PORT` (Render выставляет сам).
- Сервер (`server.mjs`) раздаёт `index.html`, комнаты/очередь и ретранслирует инпуты: бой считается lockstep-ом на каждом клиенте (одинаковый сид + одинаковые инпуты), сервер игру не симулирует. Поэтому все игроки должны играть в одинаковой сборке страницы.
