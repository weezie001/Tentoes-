import 'server-only';
import { setting } from './runtime';
import type { TryOnFit, TryOnProviderId, TryOnSlot } from './types';

export type TryOnSubmitInput = {
  personDataUri: string;
  garmentUrl: string;
  slot: TryOnSlot;
  fit: TryOnFit;
};

export type TryOnSubmitResult =
  | { status: 'queued' | 'processing'; providerJobId: string }
  | { status: 'ready'; providerJobId?: string; outputUrl?: string; rehearsal?: boolean }
  | { status: 'failed'; error: string };

export type TryOnPollResult =
  | { status: 'queued' | 'processing' }
  | { status: 'ready'; outputUrl?: string; rehearsal?: boolean }
  | { status: 'failed'; error: string };

export interface TryOnProviderAdapter {
  readonly id: TryOnProviderId;
  readonly label: string;
  readonly live: boolean;
  readonly modelVersion: string;
  submit(input: TryOnSubmitInput): Promise<TryOnSubmitResult>;
  poll(providerJobId: string): Promise<TryOnPollResult>;
}

function fashnCategory(slot: TryOnSlot): 'tops' | 'bottoms' | 'one-pieces' | 'auto' {
  if (slot === 'upper_body') return 'tops';
  if (slot === 'lower_body') return 'bottoms';
  if (slot === 'full_body') return 'one-pieces';
  return 'auto';
}

function fashnAdapter(apiKey: string): TryOnProviderAdapter {
  const modelVersion = setting('TRYON_MODEL_VERSION') || 'fashn-v1.6';
  return {
    id: 'fashn',
    label: 'FASHN Virtual Try-On',
    live: true,
    modelVersion,
    async submit(input) {
      const response = await fetch('https://api.fashn.ai/v1/run', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model_image: input.personDataUri,
          garment_image: input.garmentUrl,
          category: fashnCategory(input.slot),
          mode: 'balanced',
          garment_photo_type: 'auto',
          moderation_level: 'permissive'
        })
      });
      if (!response.ok) {
        return { status: 'failed', error: 'The try-on model rejected the request (' + response.status + ').' };
      }
      const data = await response.json() as { id?: string; error?: string };
      if (!data.id) return { status: 'failed', error: data.error || 'Try-on provider did not return a job ID.' };
      return { status: 'queued', providerJobId: data.id };
    },
    async poll(providerJobId) {
      const response = await fetch('https://api.fashn.ai/v1/status/' + encodeURIComponent(providerJobId), {
        headers: { authorization: 'Bearer ' + apiKey },
        cache: 'no-store'
      });
      if (!response.ok) return { status: 'failed', error: 'Could not check try-on job status.' };
      const data = await response.json() as { status?: string; output?: string[] | string; error?: { message?: string } | string };
      if (data.status === 'completed') {
        const outputUrl = Array.isArray(data.output) ? data.output[0] : data.output;
        return outputUrl ? { status: 'ready', outputUrl } : { status: 'failed', error: 'No rendered image was returned.' };
      }
      if (data.status === 'failed' || data.status === 'canceled') {
        const msg = typeof data.error === 'string' ? data.error : data.error?.message;
        return { status: 'failed', error: msg || 'The try-on render failed. Try a clearer front-facing photo.' };
      }
      return { status: data.status === 'processing' ? 'processing' : 'queued' };
    }
  };
}

function falAdapter(apiKey: string): TryOnProviderAdapter {
  const model = setting('FAL_TRYON_MODEL') || 'fal-ai/fashn/tryon/v1.5';
  const modelVersion = setting('TRYON_MODEL_VERSION') || model;
  return {
    id: 'fal',
    label: 'fal.ai Virtual Try-On',
    live: true,
    modelVersion,
    async submit(input) {
      const response = await fetch('https://queue.fal.run/' + model, {
        method: 'POST',
        headers: {
          authorization: 'Key ' + apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          model_image: input.personDataUri,
          garment_image: input.garmentUrl,
          category: fashnCategory(input.slot),
          mode: 'balanced'
        })
      });
      if (!response.ok) {
        return { status: 'failed', error: 'The try-on queue rejected the request (' + response.status + ').' };
      }
      const data = await response.json() as { request_id?: string };
      if (!data.request_id) return { status: 'failed', error: 'Try-on queue did not return a request ID.' };
      return { status: 'queued', providerJobId: data.request_id };
    },
    async poll(providerJobId) {
      const statusRes = await fetch(`https://queue.fal.run/${model}/requests/${encodeURIComponent(providerJobId)}/status`, {
        headers: { authorization: 'Key ' + apiKey },
        cache: 'no-store'
      });
      if (!statusRes.ok) return { status: 'failed', error: 'Could not check try-on queue status.' };
      const state = await statusRes.json() as { status?: string };
      if (state.status === 'COMPLETED') {
        const resultRes = await fetch(`https://queue.fal.run/${model}/requests/${encodeURIComponent(providerJobId)}`, {
          headers: { authorization: 'Key ' + apiKey },
          cache: 'no-store'
        });
        if (!resultRes.ok) return { status: 'failed', error: 'Could not fetch completed try-on render.' };
        const result = await resultRes.json() as { images?: { url?: string }[]; image?: { url?: string } };
        const outputUrl = result.images?.[0]?.url ?? result.image?.url;
        return outputUrl ? { status: 'ready', outputUrl } : { status: 'failed', error: 'No rendered image was returned.' };
      }
      if (state.status === 'FAILED') {
        return { status: 'failed', error: 'The try-on render failed. Try another photo.' };
      }
      return { status: state.status === 'IN_PROGRESS' ? 'processing' : 'queued' };
    }
  };
}

const rehearsalAdapter: TryOnProviderAdapter = {
  id: 'rehearsal',
  label: 'Studio Rehearsal Preview',
  live: false,
  modelVersion: 'studio-rehearsal-v2',
  async submit() {
    return { status: 'ready', rehearsal: true };
  },
  async poll() {
    return { status: 'ready', rehearsal: true };
  }
};

export function tryOnProvider(): TryOnProviderAdapter {
  const configured = setting('TRYON_PROVIDER')?.toLowerCase();
  const fashnKey = setting('FASHN_API_KEY');
  const falKey = setting('FAL_KEY');
  if (configured === 'rehearsal') return rehearsalAdapter;
  if ((configured === 'fashn' || !configured) && fashnKey) return fashnAdapter(fashnKey);
  if ((configured === 'fal' || !configured) && falKey) return falAdapter(falKey);
  return rehearsalAdapter;
}
