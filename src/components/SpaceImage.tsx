import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface SpaceImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SpaceImage({ src, alt, className = '' }: SpaceImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#1B2F4A] text-[#AAB4C3] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-7 h-7 text-[#7CC4FF] mb-1.5" strokeWidth={1.6} />
        <span className="text-xs font-medium text-[#AAB4C3] px-3 text-center truncate max-w-full">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
