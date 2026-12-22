// <picture> from a pre-sized image set (cinematic-assets writes <base>-<width>.<fmt>).
// `media` restricts the sources to a media query; when it does not match, the browser falls back
// to a 1x1 transparent GIF and downloads nothing (used for the gated static hero).
import type { ImageSet } from '@/lib/content';

const MIME = { avif: 'image/avif', webp: 'image/webp', jpg: 'image/jpeg' } as const;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function Picture({ set, alt, sizes = '100vw', priority = false, media, className, imgClassName }: {
  set: ImageSet; alt: string; sizes?: string; priority?: boolean; media?: string; className?: string; imgClassName?: string;
}) {
  const srcSet = (fmt: keyof typeof MIME) => set.widths.map(w => `${set.base}-${w}.${fmt} ${w}w`).join(', ');
  const largest = set.widths[set.widths.length - 1];
  const fallbackFmt = set.formats.includes('jpg') ? 'jpg' : set.formats[set.formats.length - 1];
  return (
    <picture className={className}>
      {(['avif', 'webp', 'jpg'] as const).filter(f => set.formats.includes(f)).map(f => (
        <source key={f} type={MIME[f]} srcSet={srcSet(f)} sizes={sizes} media={media} />
      ))}
      <img
        className={imgClassName}
        src={media ? BLANK : `${set.base}-${largest}.${fallbackFmt}`}
        alt={alt}
        width={set.width}
        height={set.height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
      />
    </picture>
  );
}
