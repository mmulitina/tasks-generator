// Единый приём сообщений из iframe (HTML-упражнения и интерактивный маршрут). Принимаются только сообщения от наших iframe.
const handlers = {};
/** Регистрирует обработчик типа сообщения: fn(данные, элемент iframe). */
export const onFrame = (type, fn) => { handlers[type] = fn; };

export function bindFrames() {
  addEventListener('message', ev => {
    const d = ev.data;
    if (!d || d.wt !== 1) return;
    const f = [...document.querySelectorAll('iframe.hframe')].find(x => x.contentWindow === ev.source);
    if (f && handlers[d.type]) handlers[d.type](d, f);
  });
}
