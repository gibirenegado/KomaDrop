import { useEffect, useState } from 'react';
import { BookOpen, Film, Layers } from 'lucide-react';
import { MediaType } from '../types';
import { getTypeAccent } from '../utils/scheduler';

interface CoverArtworkProps {
  title: string;
  type: MediaType;
  coverUrl?: string;
  className?: string;
}

export function CoverArtwork({
  title,
  type,
  coverUrl,
  className = '',
}: CoverArtworkProps) {
  const [hasError, setHasError] = useState(false);
  const accent = getTypeAccent(type);

  useEffect(() => {
    setHasError(false);
  }, [coverUrl]);

  const showImage = Boolean(coverUrl && !hasError);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${accent.gradient} select-none ${className}`}
    >
      {showImage ? (
        <img
          src={coverUrl}
          alt={`${title} cover art`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center">
          <div
            className={`mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 ${accent.text}`}
          >
            {type === 'Anime' ? (
              <Film className="h-5 w-5" aria-hidden="true" />
            ) : type === 'Manhwa' ? (
              <Layers className="h-5 w-5" aria-hidden="true" />
            ) : (
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <span className="line-clamp-2 text-xs font-medium text-slate-200/90">
            {title}
          </span>
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D14]/60 via-transparent to-transparent"
        aria-hidden="true"
      />
    </div>
  );
}
