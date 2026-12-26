# Чат и колесо фраз

```
content/   ← сюда добавляется контент
  phrases.ts   фразы
  emotes.ts    эмодзи и стикеры (stickers/)
  wheels.ts    какие колёса есть и что в них лежит
core/      контроллер, пузыри, озвучка, хранилище
ui/        React: колесо и лог
```

**Фраза** — строка в `phrases.ts`:

```ts
{ id: 'mid', label: 'В центр!', text: 'Все в центр!' }
```

Своя озвучка: `import mid from './audio/mid.mp3'` и поле `audio: mid`. Без неё читает синтезатор речи браузера (голос зависит от системы).

**Эмодзи** — строка в `emotes.ts`:

```ts
{ id: 'clown', label: 'Клоун', emoji: '🤡', animation: 'bounce' }   // bounce | shake | pulse | spin | float
{ id: 'dance', label: 'Танец', image: dance }                      // import dance from './stickers/dance.gif'
```

Картинки (gif, webp, apng, svg, png) вшиваются в `dist/index.html`, поэтому держи их небольшими.

**Колесо.** Новый контент попадает в него сам; больше восьми секторов — появляются страницы. Ещё одно колесо: запись в `wheels.ts` плюс действие с тем же id в `engine/input/input.js` (`ACTIONS`, `DEFAULT_BINDS`, `HOLD`).

Сервер не хранит список фраз: проверяет только формат id (`shared/chat.js`), поэтому новый контент не требует правок сервера.
