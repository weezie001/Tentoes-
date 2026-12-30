import { apiError, sameOrigin } from '@/lib/http';
import { limit } from '@/lib/limits';
import { createTryOnJob, resolveVisitorHash } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await limit('tryon', 6, 15);
    const visitorHash = await resolveVisitorHash(true);
    const form = await request.formData();
    const { job, visitor } = await createTryOnJob(form, visitorHash);
    return Response.json({ job, visitor }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return apiError(error);
  }
}
