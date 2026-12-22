/** Réserver la preuve du relais au Studio qui a servi la page, y compris en cas de redirection. */
export function studioFetch(input: string | URL, init: RequestInit) {
  if (typeof document !== "undefined" && !["GET", "HEAD", "OPTIONS"].includes((init.method ?? "GET").toUpperCase())) {
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="ecs-codespace"]');
    if (meta?.content && meta.dataset.origin === window.location.origin) {
      const url = new URL(input, window.location.href);
      if (url.origin === window.location.origin && /^\/(api|preview)\//.test(url.pathname)) {
        const headers = new Headers(init.headers);
        headers.set("x-ecs-codespace", meta.content);
        return fetch(url.href, { ...init, headers, mode: "same-origin" });
      }
    }
  }
  return fetch(input, init);
}
