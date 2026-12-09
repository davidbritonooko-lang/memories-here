import { getNeonBrowserClient } from './client';
import type { Database } from './types';
import type { WorldPreferences } from '@/types';

type Tables = Database['public']['Tables'];

type ArchiveEntityType = Tables['archive_items']['Insert']['entity_type'];

function isArchiveEntityType(value: string): value is ArchiveEntityType {
  return value === 'moment' || value === 'photo' || value === 'video' || value === 'track';
}

async function setArchivedState(
  entityType: ArchiveEntityType,
  entityId: string,
  restore = false
) {
  const { data, error } = await getNeonBrowserClient().rpc('archive_world_entity', {
    p_entity_id: entityId,
    p_entity_type: entityType,
    p_restore: restore,
  });
  if (error) throw error;
  return data;
}

export const worldRepo = {
  async updatePreferences(worldId: string, preferences: WorldPreferences) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('worlds')
      .update({
        preferences: preferences as unknown as Tables['worlds']['Update']['preferences'],
        updated_at: new Date().toISOString(),
      })
      .eq('id', worldId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },
};

export const momentsRepo = {
  async listByWorld(worldId: string, includeArchived = false) {
    const db = getNeonBrowserClient();
    let query = db
      .from('moments')
      .select(`
        *,
        location:locations(*),
        moment_photos(
          id, sort_order, presentation_settings,
          photo:photos(*)
        ),
        moment_videos(
          id, sort_order, presentation_settings,
          video:videos(*)
        ),
        moment_tracks(
          id, sort_order,
          track:tracks(*)
        )
      `)
      .eq('world_id', worldId)
      .order('date', { ascending: false });

    if (!includeArchived) {
      query = query.is('archived_at', null);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async listTimeline(worldId: string, limit = 60, offset = 0) {
    const { data, error } = await getNeonBrowserClient()
      .from('moments')
      .select(`
        *,
        location:locations(id, name),
        moment_photos(id, sort_order, photo:photos(id, storage_path, mime_type, file_size, created_at)),
        moment_videos(id, sort_order, video:videos(id, storage_path, thumbnail_path, mime_type, file_size, created_at))
      `)
      .eq('world_id', worldId)
      .is('archived_at', null)
      .eq('is_draft', false)
      .order('date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return data;
  },

  async searchByWorld(
    worldId: string,
    options: { query?: string; category?: string; fromDate?: string; toDate?: string; limit?: number; offset?: number }
  ) {
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;
    let request = getNeonBrowserClient()
      .from('moments')
      .select(`
        *,
        location:locations(id, name),
        moment_photos(id, sort_order, photo:photos(id, storage_path, mime_type, file_size, created_at)),
        moment_videos(id, sort_order, video:videos(id, storage_path, thumbnail_path, mime_type, file_size, created_at))
      `)
      .eq('world_id', worldId)
      .is('archived_at', null);

    if (options.query?.trim()) {
      request = request.textSearch('search_document', options.query.trim(), { config: 'simple', type: 'websearch' });
    }
    if (options.category?.trim()) request = request.eq('category', options.category.trim());
    if (options.fromDate) request = request.gte('date', `${options.fromDate}T00:00:00.000Z`);
    if (options.toDate) request = request.lt('date', `${options.toDate}T23:59:59.999Z`);

    const { data, error } = await request
      .order('date', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return data;
  },

  async countByWorld(worldId: string) {
    const { count, error } = await getNeonBrowserClient()
      .from('moments')
      .select('id', { count: 'exact', head: true })
      .eq('world_id', worldId)
      .is('archived_at', null)
      .eq('is_draft', false);
    if (error) throw error;
    return count ?? 0;
  },

  async listOnThisDay(month: number, day: number, beforeYear: number) {
    const { data, error } = await getNeonBrowserClient()
      .rpc('list_world_moments_on_this_day', {
        p_month: month,
        p_day: day,
        p_before_year: beforeYear,
      });
    if (error) throw error;
    return data;
  },

  async getById(momentId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moments')
      .select(`
        *,
        location:locations(*),
        moment_photos(
          id, sort_order, presentation_settings,
          photo:photos(*),
          caption:captions(*)
        ),
        moment_videos(
          id, sort_order, presentation_settings,
          video:videos(*),
          caption:captions(*)
        ),
        moment_tracks(
          id, sort_order,
          track:tracks(*)
        )
      `)
      .eq('id', momentId)
      .single();

    if (error) throw error;
    return data;
  },

  async create(payload: Tables['moments']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moments')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async softDelete(momentId: string, ..._rest: unknown[]) {
    return setArchivedState('moment', momentId);
  },

  async restore(momentId: string) {
    return setArchivedState('moment', momentId, true);
  },

  async update(momentId: string, updates: Tables['moments']['Update']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moments')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', momentId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async addPhoto(momentId: string, photoId: string, sortOrder: number) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moment_photos')
      .insert({ moment_id: momentId, photo_id: photoId, sort_order: sortOrder })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async removePhoto(momentPhotoId: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('moment_photos')
      .delete()
      .eq('id', momentPhotoId);

    if (error) throw error;
  },

  async addVideo(momentId: string, videoId: string, sortOrder: number) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moment_videos')
      .insert({ moment_id: momentId, video_id: videoId, sort_order: sortOrder })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async removeVideo(momentVideoId: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('moment_videos')
      .delete()
      .eq('id', momentVideoId);

    if (error) throw error;
  },

  async addTrack(momentId: string, trackId: string, sortOrder: number) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('moment_tracks')
      .insert({ moment_id: momentId, track_id: trackId, sort_order: sortOrder })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async removeTrack(momentTrackId: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('moment_tracks')
      .delete()
      .eq('id', momentTrackId);

    if (error) throw error;
  },
};

export const collectionsRepo = {
  async listByWorld(worldId: string) {
    const { data, error } = await getNeonBrowserClient()
      .from('collections')
      .select('*, collection_moments(id, moment_id, sort_order)')
      .eq('world_id', worldId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async create(payload: Tables['collections']['Insert']) {
    const { data, error } = await getNeonBrowserClient()
      .from('collections')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(collectionId: string, updates: Tables['collections']['Update']) {
    const { data, error } = await getNeonBrowserClient()
      .from('collections')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', collectionId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async addMoment(worldId: string, collectionId: string, momentId: string) {
    const { data, error } = await getNeonBrowserClient()
      .from('collection_moments')
      .insert({ world_id: worldId, collection_id: collectionId, moment_id: momentId })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async removeMoment(collectionId: string, momentId: string) {
    const { error } = await getNeonBrowserClient()
      .from('collection_moments')
      .delete()
      .eq('collection_id', collectionId)
      .eq('moment_id', momentId);
    if (error) throw error;
  },

  async delete(collectionId: string) {
    const { error } = await getNeonBrowserClient()
      .from('collections')
      .delete()
      .eq('id', collectionId);
    if (error) throw error;
  },
};

export const chaptersRepo = {
  async listByWorld(worldId: string) {
    const { data, error } = await getNeonBrowserClient()
      .from('life_chapters')
      .select('*, chapter_moments(id, moment_id, sort_order)')
      .eq('world_id', worldId)
      .order('sort_order', { ascending: true })
      .order('start_date', { ascending: false });
    if (error) throw error;
    return data;
  },

  async create(payload: Tables['life_chapters']['Insert']) {
    const { data, error } = await getNeonBrowserClient()
      .from('life_chapters')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(chapterId: string, updates: Tables['life_chapters']['Update']) {
    const { data, error } = await getNeonBrowserClient()
      .from('life_chapters')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', chapterId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async assignMoment(worldId: string, chapterId: string, momentId: string) {
    const { data, error } = await getNeonBrowserClient()
      .from('chapter_moments')
      .insert({ world_id: worldId, chapter_id: chapterId, moment_id: momentId })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async unassignMoment(chapterId: string, momentId: string) {
    const { error } = await getNeonBrowserClient()
      .from('chapter_moments')
      .delete()
      .eq('chapter_id', chapterId)
      .eq('moment_id', momentId);
    if (error) throw error;
  },

  async delete(chapterId: string) {
    const { error } = await getNeonBrowserClient()
      .from('life_chapters')
      .delete()
      .eq('id', chapterId);
    if (error) throw error;
  },
};

export const soundtrackRepo = {
  async listTracks(worldId: string, includeArchived = false) {
    const db = getNeonBrowserClient();
    let query = db
      .from('tracks')
      .select('*')
      .eq('world_id', worldId)
      .order('track_number', { ascending: true });

    if (!includeArchived) {
      query = query.is('archived_at', null);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getFeaturedTrack(worldId: string) {
    const { data, error } = await getNeonBrowserClient()
      .from('tracks')
      .select('*')
      .eq('world_id', worldId)
      .is('archived_at', null)
      .order('track_number', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async countTracks(worldId: string) {
    const { count, error } = await getNeonBrowserClient()
      .from('tracks')
      .select('id', { count: 'exact', head: true })
      .eq('world_id', worldId)
      .is('archived_at', null);
    if (error) throw error;
    return count ?? 0;
  },

  async createNextTrack(payload: {
    title: string | null;
    storage_path: string;
    mime_type: string;
    file_size: number;
    rights_confirmed: boolean;
  }) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .rpc('create_next_track', {
        p_title: payload.title,
        p_storage_path: payload.storage_path,
        p_mime_type: payload.mime_type ?? 'audio/mpeg',
        p_file_size: payload.file_size ?? 0,
        p_rights_confirmed: payload.rights_confirmed,
      })
      .single();

    if (error) throw error;
    return data;
  },

  async updateTrack(trackId: string, updates: Tables['tracks']['Update']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('tracks')
      .update(updates)
      .eq('id', trackId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async softDelete(trackId: string) {
    return setArchivedState('track', trackId);
  },

  async restore(trackId: string) {
    return setArchivedState('track', trackId, true);
  },
};

export const playlistsRepo = {
  async listByWorld(worldId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('playlists')
      .select(`
        *,
        playlist_tracks(
          id, sort_order,
          track:tracks(*)
        )
      `)
      .eq('world_id', worldId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async getById(playlistId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('playlists')
      .select(`
        *,
        playlist_tracks(
          id, sort_order,
          track:tracks(*)
        )
      `)
      .eq('id', playlistId)
      .single();

    if (error) throw error;
    return data;
  },

  async create(payload: Tables['playlists']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('playlists')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async addTrackToPlaylist(playlistId: string, trackId: string, sortOrder: number) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('playlist_tracks')
      .insert({
        playlist_id: playlistId,
        track_id: trackId,
        sort_order: sortOrder,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async removeTrackFromPlaylist(playlistId: string, trackId: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('playlist_tracks')
      .delete()
      .eq('playlist_id', playlistId)
      .eq('track_id', trackId);

    if (error) throw error;
  },

  async delete(playlistId: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('playlists')
      .delete()
      .eq('id', playlistId);

    if (error) throw error;
  },
};

export const peshtokRepo = {
  async listFeed(worldId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('peshtok_videos')
      .select(`
        *,
        video:videos(*)
      `)
      .eq('world_id', worldId)
      .order('published_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async countFeed(worldId: string) {
    const { count, error } = await getNeonBrowserClient()
      .from('peshtok_videos')
      .select('id', { count: 'exact', head: true })
      .eq('world_id', worldId);
    if (error) throw error;
    return count ?? 0;
  },

  async listComments(videoId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('comments')
      .select('*')
      .eq('video_id', videoId)
      .eq('is_simulated', false)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data;
  },

  async addComment(payload: Tables['comments']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('comments')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async createPeshTokVideo(payload: Tables['peshtok_videos']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('peshtok_videos')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async hasLiked(worldId: string, videoId: string): Promise<boolean> {
    const { data, error } = await getNeonBrowserClient()
      .from('likes')
      .select('id')
      .eq('world_id', worldId)
      .eq('video_id', videoId)
      .maybeSingle();

    if (error) throw error;
    return Boolean(data);
  },

  async setLike(videoId: string, liked: boolean): Promise<{ liked: boolean; count: number }> {
    const { data, error } = await getNeonBrowserClient()
      .rpc('set_peshtok_like', { p_video_id: videoId, p_liked: liked })
      .single();

    if (error) throw error;
    return { liked: data.liked, count: data.likes_count };
  },

  async deletePeshTokVideo(id: string) {
    const db = getNeonBrowserClient();
    const { error } = await db
      .from('peshtok_videos')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },
};

export const archiveRepo = {
  async listArchive(worldId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('archive_items')
      .select('*')
      .eq('world_id', worldId)
      .is('restored_at', null)
      .order('archived_at', { ascending: false });

    if (error) throw error;
    return data;
  },

  async restoreItem(archiveItemId: string, entityType: string, entityId: string) {
    if (!isArchiveEntityType(entityType)) {
      throw new Error('Unsupported archive entity type.');
    }

    const { data, error } = await getNeonBrowserClient().rpc(
      'restore_archived_world_entity',
      {
        p_archive_item_id: archiveItemId,
        p_entity_id: entityId,
        p_entity_type: entityType,
      }
    );

    if (error) throw error;
    return data;
  },

  async permanentlyDelete(archiveItemId: string, entityType: string, entityId: string) {
    if (!isArchiveEntityType(entityType)) {
      throw new Error('Unsupported archive entity type.');
    }

    const { data, error } = await getNeonBrowserClient().rpc(
      'purge_archived_world_entity',
      {
        p_archive_item_id: archiveItemId,
        p_entity_id: entityId,
        p_entity_type: entityType,
      }
    );

    if (error) throw error;
    return data;
  },
};

export const photosRepo = {
  async listByWorld(worldId: string, includeArchived = false) {
    const db = getNeonBrowserClient();
    let query = db
      .from('photos')
      .select('*')
      .eq('world_id', worldId)
      .order('created_at', { ascending: false });

    if (!includeArchived) {
      query = query.is('archived_at', null);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getById(photoId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('photos')
      .select('*')
      .eq('id', photoId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async create(payload: Tables['photos']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('photos')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async softDelete(photoId: string) {
    return setArchivedState('photo', photoId);
  },

  async restore(photoId: string) {
    return setArchivedState('photo', photoId, true);
  },
};

export const videosRepo = {
  async listByWorld(worldId: string, includeArchived = false) {
    const db = getNeonBrowserClient();
    let query = db
      .from('videos')
      .select('*')
      .eq('world_id', worldId)
      .order('created_at', { ascending: false });

    if (!includeArchived) {
      query = query.is('archived_at', null);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  },

  async getById(videoId: string) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async create(payload: Tables['videos']['Insert']) {
    const db = getNeonBrowserClient();
    const { data, error } = await db
      .from('videos')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async softDelete(videoId: string) {
    return setArchivedState('video', videoId);
  },

  async restore(videoId: string) {
    return setArchivedState('video', videoId, true);
  },
};
