// 301-Weiterleitung vom alten Worker signal-radar.safak-t.workers.dev auf die kanonische Live-Seite.
const TARGET_ORIGIN = 'https://site-signal-radar.safak-t.workers.dev';

export default {
  fetch(request) {
    const url = new URL(request.url);
    const dest = new URL(url.pathname + url.search, TARGET_ORIGIN);
    return Response.redirect(dest.toString(), 301);
  },
};
