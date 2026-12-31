import 'server-only';
import { setting } from './runtime';
import { describeSizeFit, fabricPhysicsPrompt } from './try-on';
import type { TryOnBuild, TryOnFabric, TryOnFit, TryOnProviderId, TryOnSlot } from './types';

export type TryOnSubmitInput = {
  personDataUri: string;
  personBytes: Uint8Array;
  personContentType: string;
  garmentUrl: string;
  garmentBytes: Uint8Array | null;
  garmentContentType: string | null;
  productName: string;
  colour: string | null;
  slot: TryOnSlot;
  fit: TryOnFit;
  fabric: TryOnFabric;
  size: string | null;
  heightCm: number;
  build: TryOnBuild;
};

export type TryOnSubmitResult =
  | { status: 'queued' | 'processing'; providerJobId: string }
  | {
      status: 'ready';
      providerJobId?: string;
      outputUrl?: string;
      outputBytes?: Uint8Array;
      outputContentType?: string;
      rehearsal?: boolean;
    }
  | { status: 'failed'; error: string };

export type TryOnPollResult =
  | { status: 'queued' | 'processing' }
  | { status: 'ready'; outputUrl?: string; outputBytes?: Uint8Array; outputContentType?: string; rehearsal?: boolean }
  | { status: 'failed'; error: string };

export interface TryOnProviderAdapter {
  readonly id: TryOnProviderId;
  readonly label: string;
  readonly live: boolean;
  readonly modelVersion: string;
  submit(input: TryOnSubmitInput): Promise<TryOnSubmitResult>;
  poll(providerJobId: string): Promise<TryOnPollResult>;
}

function targetZoneInstruction(slot: TryOnSlot): string {
  if (slot === 'headwear') {
    return 'TARGET ZONE: HEADWEAR ONLY. Replace any existing hat/beanie/headwear on the person in Image 1 with the exact headwear item from Image 2 — or place it naturally on their head if their head is bare. Keep their face, eyes, skin, hair visible beneath the brim, neck, clothes, and background completely unchanged.';
  }
  if (slot === 'lower_body') {
    return 'TARGET ZONE: BOTTOMS ONLY. Replace ONLY the person’s existing shorts, trousers, or pants in Image 1 with the exact bottoms from Image 2. Completely remove the old bottoms so nothing peeks through. Keep their existing top, face, hair, shoes, hands, pose, and background completely unchanged.';
  }
  if (slot === 'full_body') {
    return 'TARGET ZONE: FULL OUTFIT / SET ONLY. Replace ONLY the person’s existing top and bottoms in Image 1 with the complete matching set/tracksuit from Image 2. Completely remove the old outfit underneath. Keep their exact face, hair, shoes, hands, pose, and background completely unchanged.';
  }
  if (slot === 'footwear') {
    return 'TARGET ZONE: FOOTWEAR / SHOES ONLY. Replace ONLY the shoes/footwear on the person’s feet in Image 1 with the exact footwear from Image 2 — or dress their bare feet in the footwear naturally. Keep their legs, trouser hems, socks, stance, floor, and background completely unchanged.';
  }
  if (slot === 'accessory') {
    return 'TARGET ZONE: ACCESSORY / CARRY PIECE ONLY. Naturally add or replace ONLY the accessory/bag from Image 2 worn or carried by the person in Image 1 with realistic strap weight and shadow. Keep all of their existing clothing, face, pose, and background completely unchanged.';
  }
  return 'TARGET ZONE: UPPER-BODY GARMENT ONLY. Replace ONLY the person’s existing top (shirt, tee, tank, jersey, polo, hoodie, or jacket) in Image 1 with the exact garment from Image 2. Completely remove the old top including its collar, cuffs, buttons, and sleeves so none of the previous shirt shows underneath. Keep their exact face, hair, neck, arms/hands, bottoms, pose, and background completely unchanged.';
}

export function buildClothingOnlyPrompt(input: TryOnSubmitInput): string {
  const fitProfile = describeSizeFit(input.slot, input.fit, input.size, input.heightCm, input.build, input.productName);
  const fabricSpec = fabricPhysicsPrompt(input.fabric);
  const colourLine = input.colour ? ` Garment colourway: ${input.colour}.` : '';
  return [
    `Edit Image 1 (the shopper's photo) to dress the person in the Tentoes apparel piece shown in Image 2 ("${input.productName}").${colourLine}`,
    targetZoneInstruction(input.slot),
    [
      'GARMENT ARCHITECTURE LOCK (HIGHEST PRIORITY — NEVER VIOLATE):',
      'Image 2 defines the exact garment structure and cut. You MUST preserve its exact construction verbatim:',
      '• SLEEVES: If Image 2 is SLEEVELESS / ARMLESS (tank/vest), NEVER add sleeves — erase the shopper’s old sleeves from Image 1 and realistically reconstruct bare shoulders and full bare arms. If Image 2 has LONG SLEEVES (hoodie/jacket/overshirt), keep FULL WRIST-LENGTH sleeves and cuffs intact — NEVER shorten them into short or elbow sleeves. If Image 2 has SHORT SLEEVES, keep short sleeves.',
      '• BOTTOMS LENGTH: If Image 2 shows SHORTS (solo or inside a tracksuit/set), NEVER turn them into long pants — erase old trousers below the short hem and realistically reconstruct bare knees/calves. If Image 2 shows FULL-LENGTH pants/jeans, keep them full-length to the shoes.',
      '• HARDWARE & DETAILS: Preserve exact hood, collar/neckline, ribbed cuffs, kangaroo/cargo pockets, zippers, buttons, fabric weave, and exact graphic/logo placement from Image 2.'
    ].join('\n'),
    'CRITICAL SILHOUETTE RESHAPE RULE: While strictly obeying the Garment Architecture Lock above, do NOT lazily trace the outline/fit of the old garment in Image 1. Physically redraw the garment’s volume, width, and hem drop (shrinking inward and reconstructing exposed skin/waistband/background for smaller sizes, or expanding outward and downward for larger sizes) so the chosen size difference is immediately obvious.',
    `SIZE & FIT SPECIFICATION:\n${fitProfile.promptGuidance}`,
    fabricSpec,
    'STRICT FIDELITY RULES:',
    '1. Change ONLY the target apparel zone (and reconstruct bare skin/background newly revealed if Image 2 covers less area, such as a sleeveless tank or shorts, or if the chosen size is smaller) — never change face, hair, body frame, hands, pose, lighting, or other garments.',
    '2. Reproduce the exact graphics, typography, embroidery, logos, colours, and weave texture from Image 2 accurately without inventing or misspelling text.',
    '3. Match Image 1’s exact lighting direction, colour temperature, shadows, skin tone, camera lens, and background.',
    '4. Render photorealistic cloth drape, natural folds, seams, and occlusion (arms, hands, neck, hair, or waist overlapping naturally). Never paste a flat cutout or sticker.'
  ].join('\n\n');
}

function geminiAdapter(apiKey: string): TryOnProviderAdapter {
  const model = setting('GEMINI_TRYON_MODEL') || 'gemini-2.5-flash-image';
  const modelVersion = setting('TRYON_MODEL_VERSION') || (model + '-fit-v3');
  return {
    id: 'gemini',
    label: 'Gemini Generative Try-On',
    live: true,
    modelVersion,
    async submit(input) {
      if (!input.garmentBytes || !input.garmentContentType) {
        return { status: 'failed', error: 'Garment reference image could not be loaded for AI generation.' };
      }
      const prompt = buildClothingOnlyPrompt(input);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'x-goog-api-key': apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: input.personContentType,
                  data: Buffer.from(input.personBytes).toString('base64')
                }
              },
              {
                inlineData: {
                  mimeType: input.garmentContentType,
                  data: Buffer.from(input.garmentBytes).toString('base64')
                }
              }
            ]
          }],
          generationConfig: {
            responseModalities: ['IMAGE']
          }
        })
      });

      if (!response.ok) {
        return { status: 'failed', error: 'Gemini image generation failed (' + response.status + '). Check API key and quota.' };
      }

      const data = await response.json() as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              inlineData?: { mimeType?: string; data?: string };
              inline_data?: { mime_type?: string; data?: string };
            }>;
          };
        }>;
      };

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = part.inlineData ?? (part.inline_data ? { mimeType: part.inline_data.mime_type, data: part.inline_data.data } : undefined);
        if (inline?.data) {
          return {
            status: 'ready',
            outputBytes: new Uint8Array(Buffer.from(inline.data, 'base64')),
            outputContentType: inline.mimeType || 'image/png'
          };
        }
      }

      return { status: 'failed', error: 'The model did not return a try-on image. Try a clearer front-facing photo.' };
    },
    async poll() {
      return { status: 'failed', error: 'Gemini generation completes synchronously.' };
    }
  };
}

function extForType(contentType: string) {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

function openaiAdapter(apiKey: string): TryOnProviderAdapter {
  const model = setting('OPENAI_TRYON_MODEL') || 'gpt-image-2';
  const modelVersion = setting('TRYON_MODEL_VERSION') || (model + '-fit-v3');
  return {
    id: 'openai',
    label: 'OpenAI Generative Try-On',
    live: true,
    modelVersion,
    async submit(input) {
      if (!input.garmentBytes || !input.garmentContentType) {
        return { status: 'failed', error: 'Garment reference image could not be loaded for AI generation.' };
      }
      const prompt = buildClothingOnlyPrompt(input);
      const form = new FormData();
      form.set('model', model);
      form.set('prompt', prompt);
      form.set('quality', 'medium');
      form.set('size', input.slot === 'headwear' || input.slot === 'footwear' ? '1024x1024' : '1024x1536');
      form.append(
        'image[]',
        new Blob([new Uint8Array(input.personBytes)], { type: input.personContentType }),
        'person.' + extForType(input.personContentType)
      );
      form.append(
        'image[]',
        new Blob([new Uint8Array(input.garmentBytes)], { type: input.garmentContentType }),
        'garment.' + extForType(input.garmentContentType)
      );

      const response = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + apiKey },
        body: form
      });

      if (!response.ok) {
        return { status: 'failed', error: 'OpenAI image generation failed (' + response.status + '). Check API key and quota.' };
      }

      const data = await response.json() as { data?: Array<{ b64_json?: string; url?: string }> };
      const first = data.data?.[0];
      if (first?.b64_json) {
        return {
          status: 'ready',
          outputBytes: new Uint8Array(Buffer.from(first.b64_json, 'base64')),
          outputContentType: 'image/png'
        };
      }
      if (first?.url) {
        return { status: 'ready', outputUrl: first.url };
      }
      return { status: 'failed', error: 'OpenAI did not return a try-on image. Please retry.' };
    },
    async poll() {
      return { status: 'failed', error: 'OpenAI generation completes synchronously.' };
    }
  };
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
  label: 'Rehearsal Mode (No Live AI Key)',
  live: false,
  modelVersion: 'studio-rehearsal-v3',
  async submit() {
    return { status: 'ready', rehearsal: true };
  },
  async poll() {
    return { status: 'ready', rehearsal: true };
  }
};

export function tryOnProvider(): TryOnProviderAdapter {
  const configured = setting('TRYON_PROVIDER')?.toLowerCase();
  const geminiKey = setting('GEMINI_API_KEY');
  const openaiKey = setting('OPENAI_API_KEY');
  const fashnKey = setting('FASHN_API_KEY');
  const falKey = setting('FAL_KEY');

  if (configured === 'rehearsal') return rehearsalAdapter;
  if ((configured === 'gemini' || !configured) && geminiKey) return geminiAdapter(geminiKey);
  if ((configured === 'openai' || !configured) && openaiKey) return openaiAdapter(openaiKey);
  if ((configured === 'fashn' || !configured) && fashnKey) return fashnAdapter(fashnKey);
  if ((configured === 'fal' || !configured) && falKey) return falAdapter(falKey);
  return rehearsalAdapter;
}
