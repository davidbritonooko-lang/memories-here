'use client';

import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { useMusic } from '@/engines/music';
import type { PeshTokVideo } from '@/types';
import { CommentsDrawer } from './CommentsDrawer';

export interface PeshTokVideoCardProps {
  item: PeshTokVideo;
  videoUrl: string;
  thumbnailUrl?: string | null;
  worldId: string;
  currentUserName: string;
  isActive: boolean;
}

export function PeshTokVideoCard({
  item,
  videoUrl,
  thumbnailUrl,
  worldId,
  currentUserName,
  isActive,
}: PeshTokVideoCardProps) {
  const { engine } = useMusic();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [commentsCount, setCommentsCount] = useState(item.comments_count || 0);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);

  // Autoplay / Pause when active in view
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive) {
      video.play().catch(() => {});
      engine.duck();
    } else {
      video.pause();
    }

    return () => {
      if (isActive) {
        engine.unduck();
      }
    };
  }, [isActive, engine]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
      engine.unduck();
    } else {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
      engine.duck();
    }
  };

  return (
    <div className="relative w-full max-w-sm sm:max-w-md h-[80vh] sm:h-[84vh] mx-auto rounded-3xl overflow-hidden bg-black shadow-2xl snap-center shrink-0 select-none">
      {/* Video Element */}
      <video
        ref={videoRef}
        src={videoUrl}
        poster={thumbnailUrl || undefined}
        loop
        playsInline
        muted={isMuted}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={togglePlay}
        className="w-full h-full object-cover cursor-pointer"
      />

      {/* Play / Pause Center Overlay Indicator */}
      {!isPlaying && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-auto cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white">
            <Sparkles className="w-8 h-8 opacity-80" />
          </div>
        </div>
      )}

      {/* Right-Hand Action Bar */}
      <div className="absolute right-3 bottom-20 flex flex-col items-center gap-4 z-20">
        {/* Comment Button */}
        <button
          type="button"
          aria-label="Open notes"
          onClick={() => setIsCommentsOpen(true)}
          className="flex flex-col items-center gap-1 group"
        >
          <div className="p-3 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white transition-transform active:scale-90">
            <MessageCircle className="w-6 h-6" />
          </div>
          <span className="text-[11px] font-semibold text-white drop-shadow">
            {commentsCount}
          </span>
        </button>

        {/* Mute / Unmute Button */}
        <button
          type="button"
          aria-label={isMuted ? 'Unmute video' : 'Mute video'}
          onClick={() => setIsMuted((prev) => !prev)}
          className="p-3 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white transition-transform active:scale-90"
        >
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Bottom Creator & Caption Info */}
      <div className="absolute bottom-4 left-4 right-16 flex flex-col gap-1.5 z-20 text-white drop-shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-accent flex items-center justify-center text-xs font-bold text-white shadow-sm">
            {currentUserName ? currentUserName.charAt(0).toUpperCase()  : 'U'}
          </div>
          <span className="text-sm font-semibold tracking-wide">
            @{currentUserName || 'user'}
          </span>
        </div>

        {item.caption && (
          <p className="text-xs sm:text-sm line-clamp-2 text-white/90 font-light">
            {item.caption}
          </p>
        )}
      </div>

      {/* Bottom Gradient Fade */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

      {/* Private video notes */}
      <CommentsDrawer
        isOpen={isCommentsOpen}
        onClose={() => setIsCommentsOpen(false)}
        videoId={item.id}
        worldId={worldId}
        currentUserName={currentUserName}
        onCommentAdded={() => setCommentsCount((count) => count + 1)}
      />
    </div>
  );
}
