export function connectWs({ token = null, chatToken = null, onEvent }) {
  if (typeof window === "undefined") return () => {};
  let closed = false;
  let ws = null;
  let retryTimer = null;
  let attempt = 0;

  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const param = token
    ? `token=${encodeURIComponent(token)}`
    : chatToken
      ? `chatToken=${encodeURIComponent(chatToken)}`
      : "";

  if (!param) return () => {};

  const open = () => {
    if (closed) return;
    const url = `${proto}//${window.location.host}/ws?${param}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      attempt = 0;
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg && msg.event && onEvent) {
          onEvent(msg.event, msg.payload);
        }
      } catch {
        // Ignorer les paquets non JSON
      }
    };

    ws.onclose = (evt) => {
      if (closed || evt.code === 1008) return;
      const delay = Math.min(10000, 1000 * Math.pow(1.6, attempt));
      attempt += 1;
      retryTimer = setTimeout(open, delay);
    };

    ws.onerror = () => {
      // onclose déclenchera la reconnexion si nécessaire
    };
  };

  open();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (ws && ws.readyState < 2) {
      ws.close();
    }
  };
}
