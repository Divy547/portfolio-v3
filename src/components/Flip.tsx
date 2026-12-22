// A heading whose words turn over like discs when it comes into view. Plain text in the HTML; the motion is CSS.
import type { CSSProperties } from 'react';

export function Flip({ as: Tag = 'h2', id, className = '', children }: { as?: 'h1' | 'h2' | 'h3'; id?: string; className?: string; children: string }) {
  const words = children.split(' ');
  return (
    <Tag id={id} className={`flip ${className}`} data-reveal="">
      {words.map((w, i) => <span key={i}><span className="w" style={{ '--i': i } as CSSProperties}>{w}</span>{i < words.length - 1 ? ' ' : ''}</span>)}
    </Tag>
  );
}
