import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
import { GET } from '@/app/api/export/route';

describe('GET /api/export', () => {
  it('requires an active private-world session', async () => {
    const response = await GET(new Request('https://peshie.example/api/export'));
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toContain('no-store');
  });

  it('rejects cross-origin requests before reading private data', async () => {
    const request = {
      url: 'https://peshie.example/api/export',
      headers: new Headers({ origin: 'https://attacker.example' }),
    } as Request;
    const response = await GET(request);
    expect(response.status).toBe(403);
  });
});
