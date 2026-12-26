import { PORT } from './config.mjs';
import { server } from './network/transport.mjs';
import './network/connection.mjs'; // подключения и сообщения клиентов
import './timers.mjs'; // часы боёв, пинги, таймеры фаз

server.listen(PORT, '0.0.0.0', () => console.log('Обвал: http://0.0.0.0:' + PORT));
