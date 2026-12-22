// Home. Every viewer-facing string comes from content/*.json. The wall behind is told what to do by data-pic and
// data-clear on the elements themselves (see components/wall/engine.ts).
import { getSite, getProjects, resumeHref, siteUrl, skillRows, wallThemes } from '@/lib/content';
import { Wall } from '@/components/wall/Wall';
import { WallStill } from '@/components/wall/WallStill';
import type { PicId } from '@/components/wall/pics';
import { WallHero } from '@/components/WallHero';
import { ProjectList } from '@/components/ProjectList';
import { ProjectShapes } from '@/components/ProjectShapes';
import { skillsArg } from '@/lib/board';
import { Portrait } from '@/components/Portrait';
import { Contact } from '@/components/Contact';
import { Resume } from '@/components/Resume';
import { Flip } from '@/components/Flip';

const EXPERIENCE_PICS = ['load', 'fanout', 'merge'] as const;

export default function Home() {
  const site = getSite();
  const projects = getProjects().filter(p => p.flagship);
  const { core, work, skills, experience, why, contact } = site.sections;
  const resume = resumeHref(), download = resume ? <Resume href={resume} label={site.resume.label} still={<WallStill pic="download" />} /> : null;
  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: site.person.name, jobTitle: site.person.role, url: siteUrl(),
    sameAs: site.footer.links.map(l => l.href).filter(h => h.startsWith('http')),
  };
  const board = { rows: skillRows(site), projects: projects.map(p => ({ slug: p.slug, title: p.title })) };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, '\\u003c') }} />
      <Wall fixed colors={wallThemes(site)} />
      <WallHero heightVh={site.hero.heightVh} bands={site.hero.bands} settle={site.hero.settle} staticCopy={site.hero.static} resume={download} />

      <section id="work" className="section work" aria-labelledby="work-h">
        <ProjectList
          items={projects.map(p => ({ slug: p.slug, title: p.title, oneLiner: p.oneLiner, links: p.links }))}
          heading={<Flip id="work-h" className="display">{work.heading}</Flip>}
          intro={work.body?.[0] ?? null}
        />
      </section>

      <section id="core" className="section core one-screen" aria-labelledby="core-h">
        <Portrait alt={core.portraitAlt} />
        <div className="core-copy" data-clear="">
          <Flip id="core-h" className="display">{core.heading}</Flip>
          <div data-reveal="">{core.body?.map((p, i) => <p key={i}>{p}</p>)}</div>
        </div>
      </section>

      {skills ? (
        <section id="skills" className="section skills one-screen" aria-labelledby="skills-h">
          <header data-clear="">
            <Flip id="skills-h" className="display">{skills.heading}</Flip>
            {skills.note ? <p data-reveal="">{skills.note}</p> : null}
          </header>
          <ProjectShapes {...board} still={<WallStill pic="dial" arg={skillsArg(board, 'p0')} />} />
        </section>
      ) : null}

      <section id="experience" className="section experience" aria-labelledby="exp-h">
        <header data-clear=""><Flip id="exp-h" className="display">{experience.heading}</Flip></header>
        <ol className="jobs">
          {experience.items.map((it, i) => (
            <li key={it.org}>
              <div className="job-pic" data-pic={EXPERIENCE_PICS[i]}>{EXPERIENCE_PICS[i] ? <WallStill pic={EXPERIENCE_PICS[i]} /> : null}</div>
              <div className="job-copy" data-clear="" data-reveal="">
                <h3>{it.org}</h3>
                <p className="muted">{it.role}, {it.period}</p>
                <ul>{it.points.map((pt, j) => <li key={j}>{pt}</li>)}</ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="why" className="section why" aria-labelledby="why-h">
        <header data-clear="">
          <Flip id="why-h" className="display">{why.heading}</Flip>
          {why.body?.map((p, i) => <p key={i} data-reveal="">{p}</p>)}
        </header>
        <ul className="reasons">
          {why.reasons.map(r => (
            <li key={r.figure}>
              <div className="why-pic" data-pic={r.figure}><WallStill pic={r.figure as PicId} /></div>
              <div className="why-copy" data-clear="" data-reveal="">
                <h3>{r.heading}</h3>
                <p>{r.body}</p>
                <a href={r.link.href} {...(/^https?:/.test(r.link.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{r.link.label}</a>
              </div>
            </li>
          ))}
        </ul>
        <div className="tools">
          <div className="tools-pic" data-pic="loop"><WallStill pic="loop" /></div>
          <div className="why-copy" data-clear="" data-reveal="">
            <h3>{why.tools.heading}</h3>
            <p>{why.tools.body}</p>
            <dl>
              {why.tools.items.map(it => (
                <div key={it.name}><dt>{it.name}</dt><dd>{it.text}{it.link ? <> <a href={it.link.href} target="_blank" rel="noopener noreferrer">{it.link.label}</a></> : null}</dd></div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <Contact heading={<Flip id="contact-h" className="display">{contact.heading}</Flip>} lines={contact.body ?? []} address={contact.address ?? ''}
        main={contact.cta} actions={contact.actions ?? []} resume={download} still={<WallStill pic="signal" />} />
    </>
  );
}
