export const clients = new Map(); // ws -> client
// ws -> client
export const rooms = new Map(); // code -> room
// code -> room
// очередь — по паре (режим, подсчёт): по очкам и по победам подбирают отдельно
export const queues = new Map();
export const queueOf = (mode, scoring) => {
  const k = mode + ':' + scoring;
  if (!queues.has(k)) queues.set(k, { mode, scoring, list: [], timer: null });
  return queues.get(k);
};
