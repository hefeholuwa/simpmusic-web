"use client";

import { useEffect, useState } from "react";
import { Music } from "lucide-react";

export function toArtworkSrc(url?: string): string {
  if (!url) return "";
  if (url.startsWith("/api/artwork")) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return `/api/artwork?url=${encodeURIComponent(url)}`;
  }
  return url;
}

interface ArtworkImageProps {
  src?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
  eager?: boolean;
}

export default function ArtworkImage({
  src,
  alt,
  className = "",
  iconClassName = "w-5 h-5 text-zinc-500",
  eager = false,
}: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);
  const proxiedSrc = toArtworkSrc(src);

  useEffect(() => {
    setFailed(false);
  }, [proxiedSrc]);

  if (!proxiedSrc || failed) {
    return (
      <div
        aria-label={alt}
        className={`flex items-center justify-center bg-zinc-800/80 ${className}`}
      >
        <Music className={iconClassName} />
      </div>
    );
  }

  return (
    <img
      src={proxiedSrc}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
