// Case study. Every claim renders with its source label; numbers come only from content that passed verify-data.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSite, getProjects, getSnapshot, getManifest, strataFor, imageById, videoById, wallThemes, type Source } from '@/lib/content';
import { ArchitectureDiagram } from '@/components/ArchitectureDiagram';
import { CodeExcerpt } from '@/components/CodeExcerpt';
import { Flip } from '@/components/Flip';
import { Picture } from '@/components/Picture';
import { Wall } from '@/components/wall/Wall';
import { WallStill } from '@/components/wall/WallStill';
import type { PicId } from '@/components/wall/pics';

export const dynamicParams = false;
export function generateStaticParams() {
  return getProjects().filter(p => p.flagship && p.caseStudy).map(p => ({ slug: p.slug }));
}

type Params = { params: Promise<{ slug: string }> };
const find = async ({ params }: Params) => {
  const { slug } = await params;
  return getProjects().find(p => p.slug === slug && p.caseStudy);
};

export async function generateMetadata(props: Params): Promise<Metadata> {
  const p = await find(props);
  if (!p) return {};
  return { title: p.title, description: p.oneLiner, alternates: { canonical: `/work/${p.slug}/` } };
}

const SOURCE_LABEL: Record<Source, string> = { repo: 'from the code', 'you-said': 'in my words', measured: 'measured', resume: 'from my resume' };
const Src = ({ s }: { s: Source }) => <span className="src">{SOURCE_LABEL[s]}</span>;

export default async function CaseStudy(props: Params) {
  const p = await find(props);
  if (!p || !p.caseStudy) notFound();
  const cs = p.caseStudy;
  const m = getManifest();
  const all = getProjects().filter(x => x.flagship && x.caseStudy);
  const next = all[(all.findIndex(x => x.slug === p.slug) + 1) % all.length];
  const strata = strataFor(p, getSnapshot());

  return (
    <article className="case">
      <header className="case-head">
        <Wall colors={wallThemes(getSite())} />
        <div className="case-pic" data-pic={p.slug}><WallStill pic={p.slug as PicId} /></div>
        <div className="case-title" data-clear="">
          <Link className="back" href="/#work">All projects</Link>
          <h1 className="display">{p.title}</h1>
          <p className="lede">{p.oneLiner}</p>
          <p className="case-links">
            {p.links.live ? <a className="btn" href={p.links.live}>{/npmjs/.test(p.links.live) ? 'See it on npm' : 'Open the live demo'}</a> : null}
            {p.links.repo ? <a className="btn ghost" href={p.links.repo}>Read the code</a> : <span className="private">The code is private. I can walk you through it.</span>}
          </p>
        </div>
      </header>

      <section className="layer" aria-labelledby="l-interface">
        <Flip id="l-interface" className="display">What it does</Flip>
        <div className="prose">
          <p>{cs.interface.summary}</p>
          <p className="muted">{cs.interface.audience}</p>
          {strata.rows.length ? (
            <ul className="langs" aria-label={strata.kind === 'verified' ? 'Languages in the repo' : 'Built with'}>
              {strata.rows.map(r => strata.kind === 'verified'
                ? <li key={r.name} data-lang={r.name} data-pct={r.pct.toFixed(1)} data-strata-repo={strata.repo}>{r.name} {r.pct.toFixed(1)}%</li>
                : <li key={r.name} data-lang={r.name}>{r.name}</li>)}
            </ul>
          ) : null}
        </div>
        {p.media.length ? (
          <div className="media-row">
            {p.media.map(md => {
              if (md.kind === 'image') {
                const img = imageById(m, md.id);
                return img ? <Picture key={md.id} set={img} alt={md.alt} sizes="(min-width: 1000px) 900px, 100vw" /> : null;
              }
              const v = videoById(m, md.id);
              return v ? <video key={md.id} src={v.src} poster={v.poster ?? undefined} controls preload="none" playsInline aria-label={md.alt} /> : null;
            })}
          </div>
        ) : null}
      </section>

      <section className="layer" aria-labelledby="l-logic">
        <Flip id="l-logic" className="display">How it is built, and why</Flip>
        <ArchitectureDiagram title={p.title} nodes={cs.logic.architecture.nodes} edges={cs.logic.architecture.edges} />
        <ol className="decisions">
          {cs.logic.decisions.map((d, i) => (
            <li key={i} data-reveal="">
              <h3>{d.decision}</h3>
              <dl>
                <div><dt>Instead of</dt><dd>{d.alternatives.join('. ')}</dd></div>
                <div><dt>Why</dt><dd>{d.why}</dd></div>
                <div><dt>What it costs</dt><dd>{d.cost}</dd></div>
              </dl>
            </li>
          ))}
        </ol>
      </section>

      <section className="layer" aria-labelledby="l-memory">
        <Flip id="l-memory" className="display">Data and state</Flip>
        <div className="prose"><p>{cs.memory.dataModel}</p><p>{cs.memory.stateFlow}</p></div>
      </section>

      <section className="layer" aria-labelledby="l-metal">
        <Flip id="l-metal" className="display">Where it runs, and what broke</Flip>
        <div className="prose"><p>{cs.metal.infra}</p><p>{cs.metal.performance}</p></div>
        {cs.metal.hardestBug ? (
          <div className="bug" data-reveal="">
            <h3>The hardest bug</h3>
            <dl>
              <div><dt>What happened</dt><dd>{cs.metal.hardestBug.symptom}</dd></div>
              <div><dt>Why</dt><dd>{cs.metal.hardestBug.rootCause}</dd></div>
              <div><dt>The fix</dt><dd>{cs.metal.hardestBug.fix}</dd></div>
            </dl>
          </div>
        ) : null}
        {p.repo ? cs.code.map(c => <CodeExcerpt key={`${c.path}-${c.startLine}`} repo={p.repo!} {...c} />) : null}
      </section>

      <section className="layer" aria-labelledby="l-core">
        <Flip id="l-core" className="display">Where it stands</Flip>
        {cs.core.outcomes.length ? (
          <dl className="outcomes">
            {cs.core.outcomes.map((o, i) => (
              <div key={i} data-reveal="">
                <dt>{o.claim} <Src s={o.source} /></dt>
                <dd>{o.value}{o.evidence ? <span className="evidence">{o.evidence}</span> : null}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="prose"><p>{cs.core.retrospective}</p></div>
        <p className="case-next"><Link className="btn" href={`/work/${next.slug}/`}>Next: {next.title}</Link> <Link className="btn ghost" href="/#contact">Contact me</Link></p>
      </section>
    </article>
  );
}
