// The OpenNext adapter emits this module during cf:build.
// @ts-ignore Cloudflare build output.
import openNext from './.open-next/worker.js';

type ScheduledEnv = { APP_ORIGIN: string; MAINTENANCE_SECRET: string; WORKER_SELF_REFERENCE: { fetch(request: Request): Promise<Response> } };

export default {
  fetch: openNext.fetch,
  async scheduled(_controller: unknown, env: ScheduledEnv) {
    if (!env.MAINTENANCE_SECRET || !env.APP_ORIGIN) return;
    const response = await env.WORKER_SELF_REFERENCE.fetch(new Request(new URL('/api/internal/maintenance', env.APP_ORIGIN), {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.MAINTENANCE_SECRET }
    }));
    if (!response.ok) throw new Error('Tentoes scheduled maintenance failed (' + response.status + ')');
  }
};
