# Ролик «Мортис»

Готовые файлы: `public/video/mortis-reel.mp4` (1080×1920) и `public/video/mortis-reel-preview.mp4` (540×960).

Здесь лежит исходник ролика. Он работает внутри репозитория игры
(github.com/Negibkaya/my-game): папку нужно положить в его корень как `promo/`.

```bash
npm ci && npm i --no-save playwright && npx playwright install chromium   # нужен ещё ffmpeg
node promo/render.mjs full          # кадры + звуки игры -> promo/out
bash promo/mix.sh                   # сведение с музыкой -> promo/out/*.mp4
```

- `director.js` — сцены, камера, титры (по битам, 130 BPM).
- Музыка: Mixkit «Waka Floka Type» (id 364), лицензия Mixkit Stock Music Free License.
- Звуковые эффекты синтезированы кодом самой игры.
- Сцены постановочные: герои и HP расставлены вручную, бой считает настоящая симуляция игры.
