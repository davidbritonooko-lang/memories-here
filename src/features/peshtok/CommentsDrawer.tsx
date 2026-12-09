'use client';

import React, { useState, useEffect } from 'react';
import { Send } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { peshtokRepo } from '@/lib/neon/db';
import type { Comment } from '@/types';
import { formatMomentDate } from '@/features/moments/utils';
import { useToast } from '@/components/ui/toast';

export interface CommentsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  worldId: string;
  currentUserName: string;
  onCommentAdded?: () => void;
}

export function CommentsDrawer({
  isOpen,
  onClose,
  videoId,
  worldId,
  currentUserName,
  onCommentAdded,
}: CommentsDrawerProps) {
  const { showToast } = useToast();
  const [commentsState, setCommentsState] = useState<{
    videoId: string;
    comments: Comment[];
    status: 'loading' | 'loaded';
  }>({ videoId: '', comments: [], status: 'loading' });
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const loadComments = async () => {
      try {
        const data = await peshtokRepo.listComments(videoId);
        if (!cancelled) {
          setCommentsState({
            videoId,
            comments: (data || []) as unknown as Comment[],
            status: 'loaded',
          });
        }
      } catch {
        if (!cancelled) {
          setCommentsState({ videoId, comments: [], status: 'loaded' });
          showToast("Couldn't load notes.", 'error');
        }
      }
    };

    void loadComments();
    return () => {
      cancelled = true;
    };
  }, [isOpen, videoId, showToast]);

  const comments = commentsState.videoId === videoId ? commentsState.comments : [];
  const isLoading = commentsState.videoId !== videoId || commentsState.status === 'loading';

  const appendComment = (comment: Comment) => {
    setCommentsState((previous) => ({
      videoId,
      comments: previous.videoId === videoId
        ? [...previous.comments, comment]
        : [comment],
      status: 'loaded',
    }));
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    if (!worldId) {
      showToast('Your private space is unavailable. Reconnect and try again.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      const created = await peshtokRepo.addComment({
        world_id: worldId,
        video_id: videoId,
        author_name: currentUserName || 'Me',
        content: newCommentText.trim(),
      });

      appendComment(created as unknown as Comment);
      onCommentAdded?.();
      setNewCommentText('');
    } catch {
      showToast("Couldn't save your note.", 'error');
    } finally {
      setIsSubmitting(false);
    }
  };


  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Notes (${comments.length})`}
      description="Private notes to keep context with this video."
    >
      <div className="flex flex-col gap-4 max-h-[60vh]">
        {/* Comments List */}
        <div className="flex flex-col gap-3 overflow-y-auto max-h-80 pr-1">
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Spinner size="md" />
            </div>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-text">
              <p className="text-xs">No notes yet.</p>
            </div>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="flex items-start gap-3 p-3 rounded-2xl bg-surface border border-border/60"
              >
                <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center text-accent text-xs font-semibold shrink-0">
                  {comment.author_name.charAt(0).toUpperCase()}
                </div>

                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-primary-text">
                      {comment.author_name}
                    </span>
                    <span className="text-[10px] text-muted-text ml-auto">
                      {formatMomentDate(comment.created_at, 'short')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-secondary-text leading-relaxed">
                    {comment.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Bar */}
        <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-2 border-t border-border">
          <Input
            placeholder="Add a note about this video..."
            value={newCommentText}
            onChange={(e) => setNewCommentText(e.target.value)}
            className="flex-1 text-xs"
          />

          <Button type="submit" size="sm" disabled={isSubmitting || !newCommentText.trim() || !worldId}>
            {isSubmitting ? <Spinner size="sm" /> : <Send className="w-4 h-4" />}
          </Button>

        </form>
      </div>
    </Sheet>
  );
}
