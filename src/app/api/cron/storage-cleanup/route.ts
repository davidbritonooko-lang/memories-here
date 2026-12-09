import {
  deleteStorageObject,
  isStorageBucket,
  isWorldScopedStoragePath,
} from '@/lib/neon/storage';
import { getNeonSql } from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401, headers: noStore });
  }

  try {
    const sql = getNeonSql();
    const jobs = await sql`
      SELECT id::text AS id, world_id::text AS world_id, bucket_id, object_path
      FROM public.storage_cleanup_jobs
      ORDER BY created_at ASC
      LIMIT 25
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
        !isWorldScopedStoragePath(job.world_id, job.bucket_id, job.object_path)
      ) {
        continue;
      }

      await deleteStorageObject(job.object_path);
      await sql`
        DELETE FROM public.storage_cleanup_jobs
        WHERE id = ${job.id}::uuid AND world_id = ${job.world_id}::uuid
      `;
      removed += 1;
    }

    const pendingRows = await sql`
      SELECT count(*)::int AS count FROM public.storage_cleanup_jobs
    `;
    const pending = Number((pendingRows[0] as { count?: number } | undefined)?.count ?? 0);

    return Response.json(
      { processed: jobs.length, removed, pending },
      { headers: noStore }
    );
  } catch (error) {
    console.error('Scheduled private media cleanup failed.', error);
    return Response.json(
      { error: 'Scheduled private media cleanup failed.' },
      { status: 503, headers: noStore }
    );
  }
}
