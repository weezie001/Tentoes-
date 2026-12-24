// The OpenNext adapter emits this module during cf:build.
// @ts-ignore Cloudflare build output.
import openNext from './.open-next/worker.js';

type WorkerEnv = {
  APP_ORIGIN?: string;
  MAINTENANCE_SECRET?: string;
  WORKER_SELF_REFERENCE: { fetch(request: Request): Promise<Response> };
};

export default {
  fetch(request: Request, env: WorkerEnv, ctx: unknown) {
    if (env.APP_ORIGIN && (request.method === 'GET' || request.method === 'HEAD')) {
      const url = new URL(request.url);
      const canonical = new URL(env.APP_ORIGIN);
      const isAlias = url.hostname === 'www.' + canonical.hostname || url.hostname === '10toes-review.pages.dev';
      if (isAlias && url.hostname !== canonical.hostname) {
        return Response.redirect(canonical.origin + url.pathname + url.search, 301);
      }
    }
    return openNext.fetch(request, env, ctx);
  },
  async scheduled(_controller: unknown, env: WorkerEnv) {
    if (!env.MAINTENANCE_SECRET || !env.APP_ORIGIN) return;
    const response = await env.WORKER_SELF_REFERENCE.fetch(new Request(new URL('/api/internal/maintenance', env.APP_ORIGIN), {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.MAINTENANCE_SECRET }
    }));
    if (!response.ok) throw new Error('Tentoes scheduled maintenance failed (' + response.status + ')');
  }
};
