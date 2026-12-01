import { clientReview, origin } from './runtime';
import { InputError } from './validation';

export function sameOrigin(request: Request) {
  const source = request.headers.get('origin');
  // A no-referrer policy can serialize Origin as null for native form submissions.
  const sameSiteForm = source === 'null' && request.headers.get('sec-fetch-site') === 'same-origin';
  const expected = origin(request);
  if ((clientReview() && new URL(request.url).origin !== expected) || (source !== expected && !sameSiteForm)) {
    throw new InputError('This request must come from the store.', 403);
  }
}

export function apiError(error: unknown) {
  if (error instanceof InputError) return Response.json({ error: error.message }, { status: error.status });
  console.error('Tentoes request failed', error instanceof Error ? error.name : 'unknown error');
  return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
}

export async function json(request: Request) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new InputError('Expected JSON.');
  const raw = await request.text();
  if (raw.length > 20_000) throw new InputError('The request is too large.', 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw new InputError('The request was invalid.');
  }
}
