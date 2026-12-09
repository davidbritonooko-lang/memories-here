import {
  clearWorldAccessCookie,
  createWorldAccessCookie,
  getAccessIdentityFromRequest,
  getNeonSql,
  getWorldForAccessIdentity,
  hashAccessIdentity,
  isValidAccessIdentity,
  isNextPrerenderInterrupted,
  type WorldSessionRecord,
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

export async function GET(request: Request) {
  try {
    const accessIdentity = getAccessIdentityFromRequest(request);
    if (!isValidAccessIdentity(accessIdentity)) {
      return errorResponse('No active world session.', 401);
    }

    const world = await getWorldForAccessIdentity(accessIdentity);
    if (!world) {
      return errorResponse('No active world session.', 401, true);
    }

    return Response.json(
      {
        identity: {
          worldId: world.id,
          displayName: world.display_name,
          isIdentified: true,
          createdAt: world.created_at,
          lastAccessedAt: new Date().toISOString(),
        },
      },
      { headers: noStore }
    );
  } catch (error) {
    if (isNextPrerenderInterrupted(error)) throw error;
    console.error('World identity lookup failed.', error);
    return errorResponse('World identity could not be loaded.', 503);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse('Cross-origin requests are not allowed.', 403);
  }

  let body: { action?: unknown; accessIdentity?: unknown; displayName?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse('A valid JSON request is required.', 400);
  }

  if (body.action === 'logout') {
    return new Response(null, {
      status: 204,
      headers: { ...noStore, 'Set-Cookie': clearWorldAccessCookie() },
    });
  }

  if (!isValidAccessIdentity(body.accessIdentity)) {
    return errorResponse('The access key is invalid.', 400);
  }

  try {
    const accessIdentity = body.accessIdentity;
    let world = await getWorldForAccessIdentity(accessIdentity);

    if (body.action === 'identify') {
      if (
        typeof body.displayName !== 'string' ||
        body.displayName.trim().length === 0 ||
        body.displayName.trim().length > 80
      ) {
        return errorResponse('A name between 1 and 80 characters is required.', 400);
      }

      const hash = hashAccessIdentity(accessIdentity);
      const rows = await getNeonSql()`
        INSERT INTO public.worlds (
          access_identity_hash,
          display_name,
          updated_at
        )
        VALUES (${hash}, ${body.displayName.trim()}, now())
        ON CONFLICT (access_identity_hash)
        DO UPDATE SET
          display_name = EXCLUDED.display_name,
          updated_at = now()
        RETURNING
          id::text AS id,
          display_name,
          created_at::text AS created_at
      `;

      world = (rows[0] as WorldSessionRecord | undefined) ?? null;
    } else if (body.action !== 'restore') {
      return errorResponse('The requested identity action is invalid.', 400);
    }

    if (!world) {
      return errorResponse('That access key was not recognized.', 401);
    }

    return Response.json(
      {
        identity: {
          worldId: world.id,
          displayName: world.display_name,
          isIdentified: true,
          createdAt: world.created_at,
          lastAccessedAt: new Date().toISOString(),
        },
      },
      {
        headers: {
          ...noStore,
          'Set-Cookie': createWorldAccessCookie(accessIdentity),
        },
      }
    );
  } catch (error) {
    if (isNextPrerenderInterrupted(error)) throw error;
    console.error('World identity update failed.', error);
    return errorResponse('World identity could not be saved.', 503);
  }
}
