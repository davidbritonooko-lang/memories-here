import {
  deleteStorageObject,
  isStorageBucket,
  isWorldScopedStoragePath,
} from '@/lib/neon/storage';
import {
  clearWorldAccessCookie,
  getAccessIdentityFromRequest,
  getNeonSql,
  getWorldForAccessIdentity,
  isValidAccessIdentity,
} from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };

function errorResponse(message: string, status: number, clearCookie = false) {
  const headers = new Headers(noStore);
  if (clearCookie) headers.set('Set-Cookie', clearWorldAccessCookie());
  return Response.json({ error: message }, { status, headers });
}

function isSameOrigin(request: Request): boolean {
  return request.headers.get('origin') === new URL(request.url).origin;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse('Cross-origin requests are not allowed.', 403);
  }

  try {
    const accessIdentity = getAccessIdentityFromRequest(request);
    if (!isValidAccessIdentity(accessIdentity)) {
      return errorResponse('An active private-space session is required.', 401);
    }

    const world = await getWorldForAccessIdentity(accessIdentity);
    if (!world) {
      return errorResponse('The private-space session is no longer valid.', 401, true);
    }

    const sql = getNeonSql();
    const jobs = await sql`
      SELECT id::text AS id, world_id::text AS world_id, bucket_id, object_path
      FROM public.storage_cleanup_jobs
      WHERE world_id = ${world.id}::uuid
      ORDER BY created_at ASC
      LIMIT 50
    `;

    let removed = 0;
    for (const rawJob of jobs) {
      const job = rawJob as {
        id: string;
        world_id: string;
        bucket_id: string;
        object_path: string;
      };

      if (
        !isStorageBucket(job.bucket_id) ||
        !isWorldScopedStoragePath(world.id, job.bucket_id, job.object_path)
      ) {
        continue;
      }

      await deleteStorageObject(job.object_path);
      await sql`
        DELETE FROM public.storage_cleanup_jobs
        WHERE id = ${job.id}::uuid AND world_id = ${world.id}::uuid
      `;
      removed += 1;
    }

    const pendingRows = await sql`
      SELECT count(*)::int AS count
      FROM public.storage_cleanup_jobs
      WHERE world_id = ${world.id}::uuid
    `;
    const pending = Number((pendingRows[0] as { count?: number } | undefined)?.count ?? 0);

    return Response.json({ processed: jobs.length, removed, pending }, { headers: noStore });
  } catch (error) {
    console.error('Private media cleanup failed.', error);
    return errorResponse('Private media cleanup is temporarily unavailable.', 503);
  }
}
