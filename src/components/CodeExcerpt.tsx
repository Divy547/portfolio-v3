// Real code from the repo, highlighted at BUILD time (zero client JS), linked to the exact lines
// at a pinned commit so the excerpt is verifiable.
import { codeToHtml } from 'shiki';

export async function CodeExcerpt({ repo, path, commit, lang, startLine, endLine, snippet, why }: {
  repo: string; path: string; commit: string; lang: string; startLine: number; endLine: number; snippet: string; why: string;
}) {
  let html: string;
  try {
    html = await codeToHtml(snippet, { lang, themes: { dark: 'github-dark-dimmed', light: 'github-light' }, defaultColor: false });
  } catch {
    html = await codeToHtml(snippet, { lang: 'text', themes: { dark: 'github-dark-dimmed', light: 'github-light' }, defaultColor: false });
  }
  const href = `https://github.com/${repo}/blob/${commit}/${path}#L${startLine}-L${endLine}`;
  return (
    <figure className="code" data-reveal="">
      <figcaption>
        <a className="mono" href={href}>{path}:{startLine}-{endLine} @ {commit.slice(0, 7)}</a>
        <p>{why}</p>
      </figcaption>
      <div className="code-body" dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
