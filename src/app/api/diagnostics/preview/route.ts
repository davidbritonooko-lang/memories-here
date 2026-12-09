import { randomUUID } from 'node:crypto';
import {
  createStorageDownloadUrl,
  createStorageUploadUrl,
  deleteStorageObject,
} from '@/lib/neon/storage';
import {
  createWorldAccessToken,
  getNeonSql,
} from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };
const diagnosticWorldId = '33333333-3333-4333-8333-333333333333';

export async function GET(request: Request) {
  request.headers.get('x-vercel-id');

  if (process.env.VERCEL_ENV !== 'preview') {
    return new Response(null, { status: 404, headers: noStore });
  }

  const checks: Record<string, unknown> = {};

  try {
    const rows = await getNeonSql()`
      SELECT current_database() AS database_name, count(*)::int AS world_count
      FROM public.worlds
    `;
    checks.database = {
      connected: true,
      database: rows[0]?.database_name,
      worldCount: Number(rows[0]?.world_count ?? 0),
    };
  } catch (error) {
    console.error('Preview database diagnostic failed.', error);
    checks.database = { connected: false };
  }

  try {
    const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
    if (!dataApiUrl) throw new Error('Neon Data API URL is missing.');

    const session = createWorldAccessToken(diagnosticWorldId);
    const response = await fetch(dataApiUrl + '/worlds?select=id&limit=1', {
      headers: {
        Authorization: 'Bearer ' + session.token,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    checks.dataApi = {
      status: response.status,
      authenticated: response.ok,
      rlsResponseValid: response.ok && Array.isArray(await response.json()),
    };
  } catch (error) {
    console.error('Preview Data API diagnostic failed.', error);
    checks.dataApi = { authenticated: false };
  }

  const objectPath = diagnosticWorldId + '/photos/_diagnostics/' + randomUUID() + '.txt';
  let objectCreated = false;
  try {
    const uploadUrl = await createStorageUploadUrl(objectPath, 'text/plain', 4);
    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain' },
      body: 'ping',
    });
    if (!upload.ok) {
      checks.storage = { uploadStatus: upload.status, verified: false };
    } else {
      objectCreated = true;
      const downloadUrl = await createStorageDownloadUrl(objectPath);
      const download = await fetch(downloadUrl, { cache: 'no-store' });
      const content = download.ok ? await download.text() : '';
      checks.storage = {
        uploadStatus: upload.status,
        downloadStatus: download.status,
        contentMatches: content === 'ping',
        verified: download.ok && content === 'ping',
      };
    }
  } catch (error) {
    console.error('Preview object storage diagnostic failed.', error);
    checks.storage = { verified: false };
  } finally {
    if (objectCreated) {
      try {
        await deleteStorageObject(objectPath);
        checks.storage = { ...(checks.storage as object), deleted: true };
      } catch (error) {
        console.error('Preview diagnostic object cleanup failed.', error);
        checks.storage = { ...(checks.storage as object), deleted: false };
      }
    }
  }

  const ok =
    (checks.database as { connected?: boolean })?.connected === true &&
    (checks.dataApi as { authenticated?: boolean })?.authenticated === true &&
    (checks.storage as { verified?: boolean; deleted?: boolean })?.verified === true &&
    (checks.storage as { deleted?: boolean })?.deleted === true;

  return Response.json({ ok, checks }, { status: ok ? 200 : 503, headers: noStore });
}
