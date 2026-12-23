import 'server-only';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { secureEqual } from './auth';
import { catalogue } from './catalogue';
import { rows } from './db';
import { reviewBucket, reviewStore } from './review-store';
import { clientReview, localDemo, origin, runtime, setting } from './runtime';
import { resolveTryOn } from './try-on';
import { tryOnProvider } from './tryon-provider';
import type { TryOnJobStatus, TryOnProviderId, TryOnSlot } from './types';
import { InputError, text, uuid } from './validation';

const JOB_TTL_MS = 24 * 60 * 60 * 1000;
const MEDIA_SIGN_TTL_MS = 60 * 60 * 1000;
const SAMPLE_PORTRAIT_PATH = '/media/campaign/charcoal-portrait.webp';

export type TryOnSettings = {
  aiEnabled: boolean;
  dailyLimit: number;
  provider: TryOnProviderId;
  providerLabel: string;
  liveAi: boolean;
};

export type PublicTryOnJob = {
  id: string;
  status: TryOnJobStatus;
  productSlug: string;
  colour: string | null;
  slot: TryOnSlot;
  provider: TryOnProviderId;
  liveAi: boolean;
  cacheHit: boolean;
  resultUrl: string | null;
  error: string | null;
  latencyMs: number | null;
  expiresAt: string;
};

export type TryOnMetrics = {
  totalJobs: number;
  readyJobs: number;
  todayJobs: number;
  cacheHits: number;
  bagConversions: number;
  avgLatencyMs: number | null;
};

type StoredJob = {
  id: string;
  cache_key: string;
  product_id: string;
  product_slug: string;
  colour: string | null;
  slot: TryOnSlot;
  provider: TryOnProviderId;
  provider_job_id: string | null;
  status: TryOnJobStatus;
  result_media_key: string | null;
  error_message: string | null;
  cache_hit: boolean;
  latency_ms: number | null;
  converted_to_bag: boolean;
  created_at: string | Date;
  completed_at: string | Date | null;
  expires_at: string | Date;
};

function signingSecret() {
  const secret = setting('SESSION_SECRET');
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be configured');
  return secret;
}

function signMediaToken(mediaId: string, exp: number) {
  return createHmac('sha256', signingSecret()).update(`tryon-media:${mediaId}:${exp}`).digest('hex');
}

export function signedTryOnMediaUrl(mediaId: string) {
  const exp = Date.now() + MEDIA_SIGN_TTL_MS;
  const token = signMediaToken(mediaId, exp);
  return `/api/try-on/media/${mediaId}?exp=${exp}&t=${token}`;
}

export function verifyTryOnMediaToken(mediaId: string, expRaw: string | null, token: string | null) {
  if (!expRaw || !token || !/^\d{13}$/.test(expRaw) || !/^[a-f\d]{64}$/.test(token)) return false;
  const exp = Number(expRaw);
  if (exp < Date.now()) return false;
  return secureEqual(signMediaToken(mediaId, exp), token);
}

function detectImageType(bytes: Buffer): string {
  if (bytes.length > 4_000_000) throw new InputError('Photo must be under 4 MB.');
  if (bytes.length < 16) throw new InputError('Photo file is empty or unreadable.');
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  throw new InputError('Upload a JPEG, PNG or WebP photo.');
}

async function storeTempMedia(bytes: Uint8Array, contentType: string, expiresAt: Date): Promise<string> {
  const mediaId = randomUUID();
  const { env } = runtime();
  if (clientReview() && env.REVIEW_ORDERS) {
    await env.REVIEW_ORDERS.put('tryon-tmp/results/' + mediaId, bytes, { httpMetadata: { contentType } });
    return mediaId;
  }
  if (env.PRODUCT_MEDIA) {
    await env.PRODUCT_MEDIA.put('tryon-tmp/results/' + mediaId, bytes, { httpMetadata: { contentType } });
    return mediaId;
  }
  if (localDemo() || !runtime().deployed) {
    await rows(
      'INSERT INTO try_on_temp_media(id, content_type, data, expires_at) VALUES ($1,$2,$3,$4)',
      [mediaId, contentType, Buffer.from(bytes), expiresAt]
    );
    return mediaId;
  }
  throw new InputError('Try-on temporary media storage is not configured.', 503);
}

export async function serveTryOnMedia(mediaId: string, exp: string | null, token: string | null): Promise<Response> {
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(mediaId)) {
    return new Response(null, { status: 404 });
  }
  if (!verifyTryOnMediaToken(mediaId, exp, token)) {
    return new Response(null, { status: 403 });
  }
  const { env } = runtime();
  const key = 'tryon-tmp/results/' + mediaId;
  if (clientReview() && env.REVIEW_ORDERS) {
    const obj = await env.REVIEW_ORDERS.get(key);
    if (!obj?.body) return new Response(null, { status: 404 });
    return new Response(obj.body, {
      headers: {
        'Content-Type': obj.httpMetadata?.contentType ?? 'image/png',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }
  if (env.PRODUCT_MEDIA) {
    const obj = await env.PRODUCT_MEDIA.get(key);
    if (!obj) return new Response(null, { status: 404 });
    return new Response(obj.body, {
      headers: {
        'Content-Type': obj.httpMetadata?.contentType ?? 'image/png',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }
  const [row] = await rows<{ content_type: string; data: Buffer }>(
    'SELECT content_type, data FROM try_on_temp_media WHERE id = $1 AND expires_at > now()',
    [mediaId]
  );
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      'Content-Type': row.content_type,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

function toPublicJob(job: StoredJob): PublicTryOnJob {
  const expiresAt = job.expires_at instanceof Date ? job.expires_at.toISOString() : job.expires_at;
  return {
    id: job.id,
    status: job.status,
    productSlug: job.product_slug,
    colour: job.colour,
    slot: job.slot,
    provider: job.provider,
    liveAi: job.provider !== 'rehearsal',
    cacheHit: job.cache_hit,
    resultUrl: job.result_media_key ? signedTryOnMediaUrl(job.result_media_key) : null,
    error: job.error_message,
    latencyMs: job.latency_ms,
    expiresAt
  };
}

export async function tryOnSettings(): Promise<TryOnSettings> {
  const provider = tryOnProvider();
  if (clientReview()) {
    const store = await reviewStore();
    return {
      aiEnabled: store.tryOnAiEnabled ?? true,
      dailyLimit: store.tryOnDailyLimit ?? 150,
      provider: provider.id,
      providerLabel: provider.label,
      liveAi: provider.live
    };
  }
  const [row] = await rows<{ try_on_ai_enabled: boolean; try_on_daily_limit: number }>(
    'SELECT try_on_ai_enabled, try_on_daily_limit FROM shop_settings WHERE id = 1'
  );
  return {
    aiEnabled: row?.try_on_ai_enabled ?? true,
    dailyLimit: row?.try_on_daily_limit ?? 150,
    provider: provider.id,
    providerLabel: provider.label,
    liveAi: provider.live
  };
}

function reviewJobKey(id: string) {
  return 'tryon-tmp/jobs/' + id + '.json';
}

function reviewCacheKey(hash: string) {
  return 'tryon-tmp/cache/' + hash + '.json';
}

async function saveReviewJob(job: StoredJob) {
  await reviewBucket().put(reviewJobKey(job.id), JSON.stringify(job), {
    httpMetadata: { contentType: 'application/json' }
  });
  if (job.status === 'ready') {
    await reviewBucket().put(reviewCacheKey(job.cache_key), JSON.stringify({ jobId: job.id, expiresAt: job.expires_at }), {
      httpMetadata: { contentType: 'application/json' }
    });
  }
}

async function loadReviewJob(id: string): Promise<StoredJob | null> {
  const obj = await reviewBucket().get(reviewJobKey(id));
  if (!obj) return null;
  return obj.json<StoredJob>();
}

async function todayReviewJobCount(): Promise<number> {
  const bucket = reviewBucket();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  let count = 0;
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: 'tryon-tmp/jobs/', cursor });
    for (const item of page.objects) {
      if (item.uploaded >= startOfDay) count += 1;
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && count < 5000);
  return count;
}

async function downloadProviderImage(url: string, expiresAt: Date): Promise<string> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new InputError('Could not retrieve generated try-on image.', 502);
  const raw = await response.arrayBuffer();
  const bytes = Buffer.from(raw);
  const contentType = detectImageType(bytes);
  return storeTempMedia(new Uint8Array(bytes), contentType, expiresAt);
}

export async function createTryOnJob(form: FormData): Promise<PublicTryOnJob> {
  const consent = form.get('consent');
  if (consent !== 'true' && consent !== '1' && consent !== 'on') {
    throw new InputError('Confirm photo privacy consent before creating a try-on preview.');
  }

  const settings = await tryOnSettings();
  if (!settings.aiEnabled) {
    throw new InputError('AI Try-On is temporarily paused by Tentoes staff. Browse the collection and try again shortly.', 503);
  }

  const slug = text(form.get('productSlug'), 'Product', 90);
  const colourRaw = form.get('colour');
  const colour = typeof colourRaw === 'string' && colourRaw.trim() ? text(colourRaw, 'Colour', 40) : null;
  const products = await catalogue(slug);
  const product = products[0];
  if (!product) throw new InputError('Selected product was not found.', 404);

  const resolved = resolveTryOn(product);
  if (!resolved.enabled) {
    throw new InputError('This piece does not have a try-on fitting asset yet.', 422);
  }

  const useSample = form.get('useSample') === '1' || form.get('useSample') === 'true';
  const file = form.get('photo');
  let personHashBytes: Buffer;
  let personDataUri: string;

  if (!useSample && file instanceof File && file.size > 0) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const contentType = detectImageType(bytes);
    personHashBytes = bytes;
    personDataUri = `data:${contentType};base64,${bytes.toString('base64')}`;
  } else if (useSample) {
    personHashBytes = Buffer.from('tentoes-sample-portrait-v1');
    personDataUri = origin() + SAMPLE_PORTRAIT_PATH;
  } else {
    throw new InputError('Upload a photo or select the Tentoes sample photo to begin.');
  }

  const provider = tryOnProvider();
  const cacheKey = createHash('sha256')
    .update(personHashBytes)
    .update(`|${product.id}|${colour ?? ''}|${resolved.slot}|${resolved.garmentUrl}|${provider.id}|${provider.modelVersion}`)
    .digest('hex');

  // 1. Check deduplication cache first (free & instant)
  if (clientReview()) {
    const cachedRef = await reviewBucket().get(reviewCacheKey(cacheKey));
    if (cachedRef) {
      const ref = await cachedRef.json<{ jobId: string; expiresAt: string }>();
      if (Date.parse(ref.expiresAt) > Date.now()) {
        const cachedJob = await loadReviewJob(ref.jobId);
        if (cachedJob && cachedJob.status === 'ready') {
          return toPublicJob({ ...cachedJob, cache_hit: true });
        }
      }
    }
  } else {
    const [cached] = await rows<StoredJob>(`
      SELECT * FROM try_on_jobs
      WHERE cache_key = $1 AND status = 'ready' AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`, [cacheKey]);
    if (cached) {
      const id = randomUUID();
      const now = new Date();
      const [recorded] = await rows<StoredJob>(`
        INSERT INTO try_on_jobs(
          id, cache_key, product_id, product_slug, colour, slot, provider,
          status, result_media_key, cache_hit, latency_ms, created_at, completed_at, expires_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,'ready',$8,true,0,$9,$9,$10)
        RETURNING *`, [
        id, cacheKey, product.id, product.slug, colour, resolved.slot, provider.id,
        cached.result_media_key, now, cached.expires_at
      ]);
      return toPublicJob(recorded);
    }
  }

  // 2. Enforce global daily generation cap
  if (settings.dailyLimit > 0) {
    const todayCount = clientReview()
      ? await todayReviewJobCount()
      : (await rows<{ count: number }>(
          "SELECT COUNT(*)::integer AS count FROM try_on_jobs WHERE NOT cache_hit AND created_at >= date_trunc('day', now())"
        ))[0]?.count ?? 0;
    if (todayCount >= settings.dailyLimit) {
      throw new InputError('Daily AI Try-On capacity has been reached. Please try again tomorrow.', 429);
    }
  } else {
    throw new InputError('AI Try-On daily capacity is currently paused by staff.', 503);
  }

  // 3. Submit to provider adapter
  const garmentUrl = resolved.garmentUrl.startsWith('http') ? resolved.garmentUrl : origin() + resolved.garmentUrl;
  const startedAt = Date.now();
  const submitted = await provider.submit({
    personDataUri,
    garmentUrl,
    slot: resolved.slot,
    fit: resolved.fit
  });

  const id = randomUUID();
  const now = new Date();
  const expiresAt = new Date(Date.now() + JOB_TTL_MS);
  let status: TryOnJobStatus = submitted.status;
  let resultMediaKey: string | null = null;
  let errorMessage: string | null = submitted.status === 'failed' ? submitted.error : null;
  let completedAt: Date | null = null;
  let latencyMs: number | null = null;
  const providerJobId = submitted.status !== 'failed' ? (submitted.providerJobId ?? null) : null;

  if (submitted.status === 'ready') {
    if (submitted.outputUrl) {
      resultMediaKey = await downloadProviderImage(submitted.outputUrl, expiresAt);
    }
    completedAt = new Date();
    latencyMs = Date.now() - startedAt;
  } else if (submitted.status === 'failed') {
    completedAt = new Date();
    latencyMs = Date.now() - startedAt;
  }

  const stored: StoredJob = {
    id,
    cache_key: cacheKey,
    product_id: product.id,
    product_slug: product.slug,
    colour,
    slot: resolved.slot,
    provider: provider.id,
    provider_job_id: providerJobId,
    status,
    result_media_key: resultMediaKey,
    error_message: errorMessage,
    cache_hit: false,
    latency_ms: latencyMs,
    converted_to_bag: false,
    created_at: now,
    completed_at: completedAt,
    expires_at: expiresAt
  };

  if (clientReview()) {
    await saveReviewJob(stored);
    return toPublicJob(stored);
  }

  await rows(`
    INSERT INTO try_on_jobs(
      id, cache_key, product_id, product_slug, colour, slot, provider, provider_job_id,
      status, result_media_key, error_message, cache_hit, latency_ms, created_at, completed_at, expires_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,false,$12,$13,$14,$15)`, [
    stored.id, stored.cache_key, stored.product_id, stored.product_slug, stored.colour,
    stored.slot, stored.provider, stored.provider_job_id, stored.status, stored.result_media_key,
    stored.error_message, stored.latency_ms, now, completedAt, expiresAt
  ]);

  return toPublicJob(stored);
}

export async function getTryOnJob(rawId: string): Promise<PublicTryOnJob> {
  const id = uuid(rawId, 'Try-On job');
  const job = clientReview()
    ? await loadReviewJob(id)
    : (await rows<StoredJob>('SELECT * FROM try_on_jobs WHERE id = $1', [id]))[0] ?? null;

  if (!job) throw new InputError('Try-On job not found.', 404);

  const expiresMs = job.expires_at instanceof Date ? job.expires_at.getTime() : Date.parse(job.expires_at);
  if (expiresMs < Date.now()) throw new InputError('This try-on preview has expired.', 410);

  if ((job.status === 'queued' || job.status === 'processing') && job.provider_job_id) {
    const provider = tryOnProvider();
    if (provider.id === job.provider) {
      const polled = await provider.poll(job.provider_job_id);
      const createdMs = job.created_at instanceof Date ? job.created_at.getTime() : Date.parse(job.created_at);

      if (polled.status === 'ready') {
        const expiresAt = new Date(expiresMs);
        const mediaKey = polled.outputUrl ? await downloadProviderImage(polled.outputUrl, expiresAt) : null;
        const completedAt = new Date();
        const latencyMs = Math.max(0, Date.now() - createdMs);
        const updated: StoredJob = {
          ...job,
          status: 'ready',
          result_media_key: mediaKey,
          completed_at: completedAt,
          latency_ms: latencyMs
        };
        if (clientReview()) await saveReviewJob(updated);
        else {
          await rows(
            'UPDATE try_on_jobs SET status = $2, result_media_key = $3, completed_at = $4, latency_ms = $5 WHERE id = $1',
            [id, 'ready', mediaKey, completedAt, latencyMs]
          );
        }
        return toPublicJob(updated);
      }

      if (polled.status === 'failed') {
        const completedAt = new Date();
        const latencyMs = Math.max(0, Date.now() - createdMs);
        const updated: StoredJob = {
          ...job,
          status: 'failed',
          error_message: polled.error,
          completed_at: completedAt,
          latency_ms: latencyMs
        };
        if (clientReview()) await saveReviewJob(updated);
        else {
          await rows(
            'UPDATE try_on_jobs SET status = $2, error_message = $3, completed_at = $4, latency_ms = $5 WHERE id = $1',
            [id, 'failed', polled.error, completedAt, latencyMs]
          );
        }
        return toPublicJob(updated);
      }

      if (polled.status !== job.status) {
        const updated: StoredJob = { ...job, status: polled.status };
        if (clientReview()) await saveReviewJob(updated);
        else await rows('UPDATE try_on_jobs SET status = $2 WHERE id = $1', [id, polled.status]);
        return toPublicJob(updated);
      }
    }
  }

  return toPublicJob(job);
}

export async function markTryOnBagConversion(rawId: string): Promise<void> {
  const id = uuid(rawId, 'Try-On job');
  if (clientReview()) {
    const job = await loadReviewJob(id);
    if (!job) throw new InputError('Try-On job not found.', 404);
    await saveReviewJob({ ...job, converted_to_bag: true });
    return;
  }
  const updated = await rows<{ id: string }>('UPDATE try_on_jobs SET converted_to_bag = true WHERE id = $1 RETURNING id', [id]);
  if (!updated.length) throw new InputError('Try-On job not found.', 404);
}

export async function tryOnMetrics(): Promise<TryOnMetrics> {
  if (clientReview()) {
    const bucket = reviewBucket();
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const keys: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await bucket.list({ prefix: 'tryon-tmp/jobs/', cursor });
      keys.push(...page.objects.map(o => o.key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor && keys.length < 250);

    const jobs = (await Promise.all(keys.slice(0, 120).map(async k => {
      const obj = await bucket.get(k);
      return obj ? obj.json<StoredJob>() : null;
    }))).filter((j): j is StoredJob => !!j);

    const ready = jobs.filter(j => j.status === 'ready');
    const latencies = ready.map(j => j.latency_ms).filter((n): n is number => typeof n === 'number');
    return {
      totalJobs: jobs.length,
      readyJobs: ready.length,
      todayJobs: jobs.filter(j => Date.parse(String(j.created_at)) >= startOfDay.getTime() && !j.cache_hit).length,
      cacheHits: jobs.filter(j => j.cache_hit).length,
      bagConversions: jobs.filter(j => j.converted_to_bag).length,
      avgLatencyMs: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null
    };
  }

  const [row] = await rows<{
    total_jobs: number;
    ready_jobs: number;
    today_jobs: number;
    cache_hits: number;
    bag_conversions: number;
    avg_latency_ms: number | null;
  }>(`
    SELECT
      COUNT(*)::integer AS total_jobs,
      COUNT(*) FILTER (WHERE status = 'ready')::integer AS ready_jobs,
      COUNT(*) FILTER (WHERE NOT cache_hit AND created_at >= date_trunc('day', now()))::integer AS today_jobs,
      COUNT(*) FILTER (WHERE cache_hit)::integer AS cache_hits,
      COUNT(*) FILTER (WHERE converted_to_bag)::integer AS bag_conversions,
      ROUND(AVG(latency_ms) FILTER (WHERE status = 'ready' AND NOT cache_hit AND latency_ms IS NOT NULL))::integer AS avg_latency_ms
    FROM try_on_jobs
  `);

  return {
    totalJobs: row?.total_jobs ?? 0,
    readyJobs: row?.ready_jobs ?? 0,
    todayJobs: row?.today_jobs ?? 0,
    cacheHits: row?.cache_hits ?? 0,
    bagConversions: row?.bag_conversions ?? 0,
    avgLatencyMs: row?.avg_latency_ms ?? null
  };
}

export async function cleanupExpiredTryOn(): Promise<number> {
  if (clientReview()) return 0;
  const expired = await rows<{ result_media_key: string | null }>(
    'DELETE FROM try_on_jobs WHERE expires_at < now() RETURNING result_media_key'
  );
  await rows('DELETE FROM try_on_temp_media WHERE expires_at < now()');
  const { env } = runtime();
  if (env.PRODUCT_MEDIA?.delete) {
    await Promise.allSettled(
      expired
        .map(row => row.result_media_key)
        .filter((k): k is string => !!k)
        .map(k => env.PRODUCT_MEDIA!.delete!('tryon-tmp/results/' + k))
    );
  }
  return expired.length;
}
