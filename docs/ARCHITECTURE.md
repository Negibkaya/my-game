# Архитектура «Обвала»

## Слои и направление зависимостей

```
shared ← core ⇄ content            симуляция: чистый JS, работает и в браузере, и в Node
            ↑
          engine                   как это выглядит и звучит
            ↑
services → game ← features, ui     клиент: склеивает всё вместе
server → shared, core, content
```

- `core`, `content`, `shared` не импортируют `engine`, `game`, `ui`. Визуальные вызовы симуляции идут через объект `fx`, переданный снаружи.
- `features/*` не знают про игру: всё нужное получают через интерфейс (у чата — `ChatHost`), а реализует его адаптер в `game/`.
- `ui/menu` общается с игрой только через `services/store/ui-store.js` (состояние + `api`).
- Точка сборки клиента — `game/bootstrap.js`. Модули, которые лишь подписываются на события, перечислены там явно.
- Изменяемое состояние клиента, общее для нескольких модулей, лежит в `game/session.js`.

## Карта

| Где | Что |
|---|---|
| `core/world/world.js` + `systems/` | мир боя: статусы, примитивы способностей, касты, тик |
| `content/heroes/roster/<id>.js` | всё о герое для боя: HP, способности, `rel`/`base` для админки и описаний |
| `engine/models/heroes/specs/<id>.js` | его 3D-модель |
| `engine/fx/parts/` | визуальные эффекты по темам |
| `ui/hud/views/` | боевой HUD, тренировка, админ-панель |
| `game/online/` | соединение, lockstep, обработчики сообщений |
| `server/{rooms,match,matchmaking,chat,network,state}` | сервер |

Нимба (`content/heroes/nimba`, `engine/models/nimba`, `engine/fx/nimba-fx.js`) — отдельный пакет героя со своим ригом.

## Правила

1. **Детерминизм.** В `core` и `content/heroes` нельзя `Math.random/sin/cos/atan2/exp/hypot` и `**`: только `rnd` мира и `shared/dmath.js`. Проверка — `npm run test:determinism`.
2. **Новый герой:** файл в `content/heroes/roster` (вместе с `hp`, `rel`, `base`), строка в `content/heroes/index.js`, модель в `engine/models/heroes/specs` и строка в `engine/models/heroes/index.js`.
3. **Порядок героев** в `HEROES` влияет на выбор случайного героя — новых добавляй в конец.
4. Меняешь формат боевых сообщений или логику боя — увеличь `PROTO`.

## Что ещё можно улучшить

- Симуляция, движок и HUD остаются на JavaScript; новые модули чата и меню — на TypeScript. Перевод `core` на TS — следующий шаг.
- Прототипные миксины (`World`, `FX`, `UI`) разделяют файлы, но не состояние. Дальше их можно переводить на отдельные системы.
- `tools/ui-test.mjs`, `test.py`, `shot.py` требуют установленного Playwright и не входят в `npm test`.
