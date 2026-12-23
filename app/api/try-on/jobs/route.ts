import { apiError, sameOrigin } from '@/lib/http';
import { limit } from '@/lib/limits';
import { createTryOnJob } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await limit('tryon', 12, 60);
    const form = await request.formData();
    const job = await createTryOnJob(form);
    return Response.json({ job }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return apiError(error);
  }
}
