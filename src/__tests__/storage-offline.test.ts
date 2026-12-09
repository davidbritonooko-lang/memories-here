import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getCachedMediaUrlMock } = vi.hoisted(() => ({
  getCachedMediaUrlMock: vi.fn(),
}));

vi.mock('@/engines/offline/engine', () => ({
  getCachedMediaUrl: getCachedMediaUrlMock,
}));

import { getSignedUrl, getSignedUrls } from '@/lib/storage/client';

describe('Private media offline URL fallback', () => {
  beforeEach(() => {
    getCachedMediaUrlMock.mockReset();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('prefers a fresh signed URL when Neon Object Storage is reachable', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ url: 'https://storage.example/signed/photo.jpg' })
    );

    await expect(getSignedUrl('photos', 'world-1/photos/photo.jpg')).resolves.toEqual({
      url: 'https://storage.example/signed/photo.jpg',
      error: null,
    });
    expect(getCachedMediaUrlMock).not.toHaveBeenCalled();
  });

  it('uses a cached URL when the signing API returns an error', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ error: 'network unavailable' }, { status: 503 })
    );
    getCachedMediaUrlMock.mockResolvedValue('https://app.example/cache/photo.jpg');

    await expect(getSignedUrl('photos', 'world-1/photos/photo.jpg')).resolves.toEqual({
      url: 'https://app.example/cache/photo.jpg',
      error: null,
    });
    expect(getCachedMediaUrlMock).toHaveBeenCalledWith(
      'world-1', 'photos', 'world-1/photos/photo.jpg'
    );
  });

  it('uses a cached URL when the signing request throws', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
    getCachedMediaUrlMock.mockResolvedValue('https://app.example/cache/photo.jpg');

    await expect(getSignedUrl('photos', 'world-1/photos/photo.jpg')).resolves.toMatchObject({
      url: 'https://app.example/cache/photo.jpg',
      error: null,
    });
  });

  it('resolves cached media independently when batch signing fails', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ error: 'offline' }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ error: 'offline' }, { status: 503 }));
    getCachedMediaUrlMock
      .mockResolvedValueOnce('https://app.example/cache/photo.jpg')
      .mockResolvedValueOnce(null);

    const result = await getSignedUrls('photos', [
      'world-1/photos/photo.jpg',
      'world-1/photos/missing.jpg',
    ]);

    expect(result.urls).toEqual(['https://app.example/cache/photo.jpg', null]);
    expect(result.error?.message).toBe('offline');
  });
});
