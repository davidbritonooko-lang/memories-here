import { Zip, ZipPassThrough, strToU8 } from 'fflate';
import type { StorageBucket } from '@/lib/storage/constants';

export interface ExportMediaAsset {
  bucket: StorageBucket;
  storagePath: string;
  archivePath: string;
}

export type ExportMediaStream = (asset: ExportMediaAsset) => Promise<ReadableStream<Uint8Array>>;

function addBytes(zip: Zip, filename: string, bytes: Uint8Array) {
  const entry = new ZipPassThrough(filename);
  zip.add(entry);
  entry.push(bytes, true);
}

/**
 * Creates a streaming ZIP so large media files are not buffered into one
 * in-memory archive before the browser can begin downloading it.
 */
export function createPeshieArchiveStream(
  manifest: Record<string, unknown>,
  assets: ExportMediaAsset[],
  getMediaStream: ExportMediaStream
): ReadableStream<Uint8Array> {
  let zip: Zip | null = null;
  let cancelled = false;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      zip = new Zip((error, chunk, final) => {
        if (error) {
          controller.error(error);
          return;
        }
        if (chunk?.byteLength) controller.enqueue(chunk);
        if (final) controller.close();
      });

      addBytes(zip, 'README.txt', strToU8(
        'Peshie personal-world export\n\n' +
        'manifest.json contains your world metadata and records.\n' +
        'The media/ directory contains original media files included in this archive.\n' +
        'This archive is private. Store it securely and do not share it unless you intend to.\n'
      ));
      addBytes(zip, 'manifest.json', strToU8(JSON.stringify(manifest, (_key, value) =>
        typeof value === 'bigint' ? value.toString() : value, 2
      )));

      void (async () => {
        for (const asset of assets) {
          if (cancelled) return;
          const body = await getMediaStream(asset);
          const entry = new ZipPassThrough(asset.archivePath);
          zip?.add(entry);
          const reader = body.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (cancelled) return;
              if (value) entry.push(new Uint8Array(value), false);
            }
            entry.push(new Uint8Array(0), true);
          } finally {
            reader.releaseLock();
          }
        }
        if (!cancelled) zip?.end();
      })().catch((error: unknown) => {
        if (!cancelled) controller.error(error);
        zip?.terminate();
      });
    },
    cancel() {
      cancelled = true;
      zip?.terminate();
    },
  });
}
