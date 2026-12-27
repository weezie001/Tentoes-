import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';

type ObjectBody = { body: ReadableStream; httpMetadata?: { contentType?: string }; httpEtag: string };
type Bindings = Record<string, unknown> & {
  HYPERDRIVE?: { connectionString: string };
  ASSETS?: { fetch(input: Request | URL | string): Promise<Response> };
  PRODUCT_MEDIA?: {
    get(key: string): Promise<ObjectBody | null>;
    put(key: string, data: ArrayBuffer | Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
    delete?(key: string): Promise<void>;
  };
  REVIEW_ORDERS?: {
    get(key: string): Promise<{ etag: string; json<T>(): Promise<T>; body?: ReadableStream; httpMetadata?: { contentType?: string }; httpEtag?: string } | null>;
    put(key: string, value: string | ArrayBuffer | Uint8Array, options?: { onlyIf?: Headers; httpMetadata?: { contentType?: string } }): Promise<{ etag: string } | null>;
    delete?(key: string): Promise<void>;
    list(options: { prefix: string; cursor?: string }): Promise<
      { objects: { key: string; uploaded: Date }[] } & ({ truncated: false } | { truncated: true; cursor: string })
    >;
  };
  REVIEW_RATE_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  REVIEW_LOGIN_RATE_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  TRYON_RATE_LIMIT?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  EMAIL?: { send(message: { from: string; to: string; subject: string; text: string; replyTo?: string }): Promise<unknown> };
};

export function runtime() {
  try {
    const { env } = getCloudflareContext();
    return { deployed: true, env: env as unknown as Bindings };
  } catch {
    return { deployed: false, env: {} as Bindings };
  }
}

export function setting(name: string) {
  const { env } = runtime();
  const value = env[name] ?? process.env[name];
  return typeof value === 'string' ? value : undefined;
}

export function localDemo() {
  return !runtime().deployed && setting('TENTOES_LOCAL_DEMO') === '1';
}

export function clientReview() {
  return setting('TENTOES_ENV') === 'client-review';
}

export function hostedRehearsal() {
  return clientReview() && !!runtime().env.REVIEW_ORDERS && (setting('SESSION_SECRET')?.length ?? 0) >= 32;
}

export function paymentMode() {
  if (clientReview()) return null;
  if (localDemo()) return 'demo';
  const key = setting('PAYSTACK_SECRET_KEY');
  if (setting('TENTOES_ENV') === 'production') return key?.startsWith('sk_live_') ? 'live' : null;
  return key?.startsWith('sk_test_') ? 'test' : null;
}

export function origin() {
  const value = setting('APP_ORIGIN');
  if (!value) throw new Error('APP_ORIGIN is required');
  const url = new URL(value);
  if (url.origin !== value || (runtime().deployed && url.protocol !== 'https:')) throw new Error('APP_ORIGIN must be an origin without a trailing slash');
  return url.origin;
}

export function siteOrigin() {
  try {
    return origin();
  } catch {
    return 'https://tentoesnetwork.com';
  }
}

export function publicIndexable() {
  if (setting('TENTOES_ENV') === 'production' || setting('ALLOW_INDEXING') === '1') return true;
  try {
    const host = new URL(origin()).hostname.toLowerCase();
    return host === 'tentoesnetwork.com' || host === 'www.tentoesnetwork.com';
  } catch {
    return false;
  }
}
