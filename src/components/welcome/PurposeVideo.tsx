import { useState } from 'react';
import type { VideoSource } from '../../lib/purposeVideo';

interface PurposeVideoProps {
  video: VideoSource;
  /** Accessible name of the player. */
  title: string;
  className?: string;
}

/**
 * Plays the purpose video: YouTube and Vimeo in their own embedded player,
 * a video file in the browser's player. Nothing autoplays. If a video file
 * turns out to be broken, the player hides itself instead of showing an error.
 */
export function PurposeVideo({ video, title, className = '' }: PurposeVideoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === video.src) return null;

  return (
    <div className={`aspect-video w-full overflow-hidden rounded-[24px] bg-black ${className}`}>
      {video.kind === 'embed' ? (
        <iframe
          src={video.src}
          title={title}
          className="h-full w-full border-0"
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <video
          src={video.src}
          title={title}
          aria-label={title}
          className="h-full w-full"
          controls
          playsInline
          preload="metadata"
          onError={() => setFailedSrc(video.src)}
        />
      )}
    </div>
  );
}
