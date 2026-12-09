import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { createPeshieArchiveStream } from '@/lib/export/archive';

describe('private-world archive export', () => {
  it('streams a manifest and media files into a readable ZIP archive', async () => {
    const mediaBytes = new TextEncoder().encode('private media payload');
    const archiveStream = createPeshieArchiveStream(
      { format: 'peshie-world-export', version: 1, memories: [{ id: 'memory-1' }] },
      [{ bucket: 'photos', storagePath: 'world/photos/photo.jpg', archivePath: 'media/photos/photo.jpg' }],
      async () => new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(mediaBytes);
          controller.close();
        },
      })
    );

    const archiveBytes = new Uint8Array(await new Response(archiveStream).arrayBuffer());
    const files = unzipSync(archiveBytes);
    const manifest = JSON.parse(strFromU8(files['manifest.json'])) as { format: string; memories: Array<{ id: string }> };

    expect(manifest.format).toBe('peshie-world-export');
    expect(manifest.memories[0].id).toBe('memory-1');
    expect(strFromU8(files['media/photos/photo.jpg'])).toBe('private media payload');
    expect(files['README.txt']).toBeDefined();
  });

  it('creates a valid archive when the world has no media files', async () => {
    const archiveStream = createPeshieArchiveStream({ format: 'peshie-world-export' }, [], async () => {
      throw new Error('No media should be requested.');
    });
    const archiveBytes = new Uint8Array(await new Response(archiveStream).arrayBuffer());
    const files = unzipSync(archiveBytes);
    expect(files['manifest.json']).toBeDefined();
    expect(files['README.txt']).toBeDefined();
  });
});
