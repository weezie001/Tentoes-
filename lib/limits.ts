import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { rows } from './db';
import { clientReview, runtime } from './runtime';
import { InputError } from './validation';

export async function limit(action: string, count: number, minutes: number) {
  const h = await headers();
  const identity = h.get('cf-connecting-ip') ?? h.get('x-real-ip') ?? 'local';
  const key = action + ':' + createHash('sha256').update(identity).digest('hex');
  if (clientReview()) {
    const { env } = runtime();
    const limiter = action === 'login'
      ? env.REVIEW_LOGIN_RATE_LIMIT
      : action === 'tryon'
        ? (env.TRYON_RATE_LIMIT ?? env.REVIEW_RATE_LIMIT)
        : env.REVIEW_RATE_LIMIT;
    if (limiter && !(await limiter.limit({ key: 'tentoes-review:' + key })).success) throw new InputError('Too many attempts. Please try again in a few minutes.', 429);
    return;
  }
  const [value] = await rows<{ count: number }>(`
    INSERT INTO rate_limits(key, expires_at, count) VALUES ($1, now() + make_interval(mins => $2), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.expires_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
      expires_at = CASE WHEN rate_limits.expires_at <= now() THEN EXCLUDED.expires_at ELSE rate_limits.expires_at END
    RETURNING count`, [key, minutes]);
  if (value.count > count) throw new InputError('Too many attempts. Please try again in a few minutes.', 429);
}
