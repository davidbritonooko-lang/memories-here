import {
  clearWorldAccessCookie,
  createWorldAccessToken,
  getAccessIdentityFromRequest,
  getWorldForAccessIdentity,
  isValidAccessIdentity,
  isNextPrerenderInterrupted,
} from '@/lib/neon/server';

const noStore = { 'Cache-Control': 'no-store' };

function unauthorized(clearCookie = false) {
  const headers = new Headers(noStore);
  if (clearCookie) headers.set('Set-Cookie', clearWorldAccessCookie());
  return Response.json({ error: 'No active world session.' }, { status: 401, headers });
}

export async function GET(request: Request) {
  try {
    const accessIdentity = getAccessIdentityFromRequest(request);
    if (!isValidAccessIdentity(accessIdentity)) return unauthorized();

    const world = await getWorldForAccessIdentity(accessIdentity);
    if (!world) return unauthorized(true);

    const session = createWorldAccessToken(world.id);
    return Response.json(
      { accessToken: session.token, expiresAt: session.expiresAt },
      { headers: noStore }
    );
  } catch (error) {
    if (isNextPrerenderInterrupted(error)) throw error;
    console.error('World session token issuance failed.', error);
    return Response.json(
      { error: 'A private-world session could not be created.' },
      { status: 503, headers: noStore }
    );
  }
}
