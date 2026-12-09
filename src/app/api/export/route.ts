import { NextResponse } from 'next/server';
import { getNeonSql, getAccessIdentityFromRequest, getWorldForAccessIdentity, isValidAccessIdentity } from '@/lib/neon/server';
import { createStorageDownloadUrl, isWorldScopedStoragePath } from '@/lib/neon/storage';
import { createPeshieArchiveStream, type ExportMediaAsset } from '@/lib/export/archive';
import type { StorageBucket } from '@/lib/storage/constants';

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function fileExtension(storagePath: string) {
  const extension = storagePath.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return extension && extension.length <= 8 ? extension : 'bin';
}

export async function GET(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return jsonError('Cross-origin requests are not allowed.', 403);
  }

  try {
    const accessIdentity = getAccessIdentityFromRequest(request);
    if (!isValidAccessIdentity(accessIdentity)) {
      return jsonError('An active private-world session is required.', 401);
    }

    const world = await getWorldForAccessIdentity(accessIdentity);
    if (!world) return jsonError('The private-world session is no longer valid.', 401);

    const sql = getNeonSql();
    const [worldRows, profiles, locations, captions, captionGroups, photos, videos, tracks, playlists, moments, momentPhotos, momentVideos, momentTracks, playlistTracks, peshtokVideos, comments, likes, archiveItems, collections, lifeChapters, collectionMoments, chapterMoments] = await Promise.all([
      sql`SELECT id::text AS id, display_name, preferences, created_at, updated_at FROM public.worlds WHERE id = ${world.id} LIMIT 1`,
      sql`SELECT * FROM public.user_profiles WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.locations WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.captions WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.caption_groups WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.photos WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.videos WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.tracks WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.playlists WHERE world_id = ${world.id}`,
      sql`SELECT id, world_id, title, description, category, tags, date, location_id, is_draft, keep_offline, presentation_settings, created_at, updated_at, archived_at FROM public.moments WHERE world_id = ${world.id}`,
      sql`SELECT mp.* FROM public.moment_photos mp JOIN public.moments m ON m.id = mp.moment_id WHERE m.world_id = ${world.id}`,
      sql`SELECT mv.* FROM public.moment_videos mv JOIN public.moments m ON m.id = mv.moment_id WHERE m.world_id = ${world.id}`,
      sql`SELECT mt.* FROM public.moment_tracks mt JOIN public.moments m ON m.id = mt.moment_id WHERE m.world_id = ${world.id}`,
      sql`SELECT pt.* FROM public.playlist_tracks pt JOIN public.playlists p ON p.id = pt.playlist_id WHERE p.world_id = ${world.id}`,
      sql`SELECT * FROM public.peshtok_videos WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.comments WHERE world_id = ${world.id} AND is_simulated = false`,
      sql`SELECT * FROM public.likes WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.archive_items WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.collections WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.life_chapters WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.collection_moments WHERE world_id = ${world.id}`,
      sql`SELECT * FROM public.chapter_moments WHERE world_id = ${world.id}`,
    ]);

    const worldRecord = worldRows[0];
    if (!worldRecord) return jsonError('The private world could not be exported.', 404);

    const assets: ExportMediaAsset[] = [];
    const seen = new Set<string>();
    const addAsset = (bucket: StorageBucket, storagePath: string | null | undefined, archivePath: string) => {
      if (!storagePath) return;
      if (!isWorldScopedStoragePath(world.id, bucket, storagePath)) {
        throw new Error('An invalid media ownership path was found during export.');
      }
      const key = `${bucket}:${storagePath}`;
      if (seen.has(key)) return;
      seen.add(key);
      assets.push({ bucket, storagePath, archivePath });
    };

    for (const photo of photos) {
      addAsset('photos', photo.storage_path, `media/photos/${photo.id}.${fileExtension(photo.storage_path)}`);
      if (photo.thumbnail_path) addAsset('thumbnails', photo.thumbnail_path, `media/thumbnails/photo-${photo.id}.${fileExtension(photo.thumbnail_path)}`);
    }
    for (const video of videos) {
      addAsset('videos', video.storage_path, `media/videos/${video.id}.${fileExtension(video.storage_path)}`);
      if (video.thumbnail_path) addAsset('thumbnails', video.thumbnail_path, `media/thumbnails/video-${video.id}.${fileExtension(video.thumbnail_path)}`);
    }
    for (const track of tracks) {
      addAsset('audio', track.storage_path, `media/audio/${track.id}.${fileExtension(track.storage_path)}`);
    }

    const manifest = {
      format: 'peshie-world-export',
      version: 1,
      exported_at: new Date().toISOString(),
      world: worldRecord,
      user_profiles: profiles,
      locations,
      captions,
      caption_groups: captionGroups,
      memories: moments,
      photos,
      videos,
      tracks,
      playlists,
      moment_photos: momentPhotos,
      moment_videos: momentVideos,
      moment_tracks: momentTracks,
      playlist_tracks: playlistTracks,
      peshtok_videos: peshtokVideos,
      peshtok_notes: comments,
      likes,
      archive_items: archiveItems,
      collections,
      life_chapters: lifeChapters,
      collection_moments: collectionMoments,
      chapter_moments: chapterMoments,
      media_files: assets.map(({ bucket, storagePath, archivePath }) => ({ bucket, storage_path: storagePath, archive_path: archivePath })),
    };

    const archive = createPeshieArchiveStream(manifest, assets, async (asset) => {
      const signedUrl = await createStorageDownloadUrl(asset.storagePath, 300);
      const response = await fetch(signedUrl, { cache: 'no-store' });
      if (!response.ok || !response.body) {
        throw new Error(`A media file could not be read for export (${response.status}).`);
      }
      return response.body;
    });

    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return new Response(archive, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="peshie-archive-${date}.zip"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Private-world export failed.', error);
    return jsonError('The archive could not be prepared. Please try again later.', 503);
  }
}
