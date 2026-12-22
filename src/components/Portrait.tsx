// The portrait is part of the wall: the wall draws it disc by disc, from a small map of light and
// dark (scripts/portrait-discs.py made it from the photo) in the theme's own inks, and it answers the cursor like everything else. The photo is not shipped, and the map holds no more detail than the discs show.
// The two pictures are the same drawing, for reduced motion, no JavaScript and no WebGL; otherwise they never load.
import { WallStill } from './wall/WallStill';

export function Portrait({ alt }: { alt: string }) {
  return (
    <figure className="portrait" role="img" aria-label={alt} data-reveal="" data-pic="halo" data-map="/media/portrait/tone.webp">
      <WallStill pic="halo" />
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, already sized */}
      {(['dark', 'light'] as const).map(t => <img key={t} className={`portrait-${t}`} src={`/media/portrait/${t}.webp`} alt="" width={1080} height={1440} loading="lazy" decoding="async" />)}
    </figure>
  );
}
