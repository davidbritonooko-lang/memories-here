import { randomBytes, randomUUID } from 'node:crypto';
import { POST as createWorldIdentity } from '@/app/api/identity/route';
import { GET as createWorldSession } from '@/app/api/identity/session/route';
import {
  createStorageDownloadUrl,
  createStorageUploadUrl,
  deleteStorageObject,
} from '@/lib/neon/storage';
import { getNeonSql } from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  request.headers.get('x-vercel-id');

  if (process.env.VERCEL_ENV !== 'preview') {
    return new Response(null, { status: 404, headers: noStore });
  }

  const checks: Record<string, unknown> = {};
  const origin = new URL(request.url).origin;
  let worldId: string | null = null;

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
    const accessIdentity = randomBytes(32).toString('hex');
    const identityResponse = await createWorldIdentity(new Request(origin + '/api/identity', {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        action: 'identify',
        accessIdentity,
        displayName: 'Preview Diagnostic',
      }),
    }));
    const identityBody = await identityResponse.json() as {
      identity?: { worldId?: string };
    };
    worldId = identityBody.identity?.worldId ?? null;

    const cookie = identityResponse.headers.get('set-cookie')?.split(';', 1)[0];
    const sessionResponse = cookie
      ? await createWorldSession(new Request(origin + '/api/identity/session', {
          headers: { cookie },
        }))
      : null;
    const sessionBody = sessionResponse?.ok
      ? await sessionResponse.json() as { accessToken?: string }
      : null;

    const dataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
    const dataApiResponse = dataApiUrl && sessionBody?.accessToken && worldId
      ? await fetch(
          dataApiUrl + '/worlds?id=eq.' + encodeURIComponent(worldId) + '&select=id,display_name',
          {
            headers: {
              Authorization: 'Bearer ' + sessionBody.accessToken,
              Accept: 'application/json',
            },
            cache: 'no-store',
          }
        )
      : null;
    const dataApiRows = dataApiResponse?.ok
      ? await dataApiResponse.json() as Array<{ id?: string; display_name?: string }>
      : [];

    checks.identity = {
      created: identityResponse.status === 200 && Boolean(worldId),
      cookieIssued: Boolean(cookie),
      sessionIssued: sessionResponse?.status === 200 && Boolean(sessionBody?.accessToken),
      dataApiStatus: dataApiResponse?.status ?? null,
      ownWorldVisible: dataApiRows.some(row => row.id === worldId),
      cleanup: false,
    };
  } catch (error) {
    console.error('Preview identity diagnostic failed.', error);
    checks.identity = { created: false, sessionIssued: false, ownWorldVisible: false, cleanup: false };
  } finally {
    if (worldId) {
      try {
        await getNeonSql()`
          DELETE FROM public.worlds
          WHERE id = ${worldId}::uuid
        `;
        checks.identity = { ...(checks.identity as object), cleanup: true };
      } catch (error) {
        console.error('Preview diagnostic world cleanup failed.', error);
        checks.identity = { ...(checks.identity as object), cleanup: false };
      }
    }
  }

  const objectPath = '33333333-3333-4333-8333-333333333333/photos/_diagnostics/' + randomUUID() + '.txt';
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

  const identity = checks.identity as {
    created?: boolean;
    sessionIssued?: boolean;
    ownWorldVisible?: boolean;
    cleanup?: boolean;
  };
  const storage = checks.storage as { verified?: boolean; deleted?: boolean };
  const ok =
    (checks.database as { connected?: boolean })?.connected === true &&
    identity?.created === true &&
    identity?.sessionIssued === true &&
    identity?.ownWorldVisible === true &&
    identity?.cleanup === true &&
    storage?.verified === true &&
    storage?.deleted === true;

  return Response.json({ ok, checks }, { status: ok ? 200 : 503, headers: noStore });
}
