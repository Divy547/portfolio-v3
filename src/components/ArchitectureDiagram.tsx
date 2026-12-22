// Architecture drawn at build time from content/projects.json (nodes with a layer index, edges with
// labels). Layer 0 is closest to the user. Lines draw themselves when the figure enters the viewport.
type Node = { id: string; label: string; layer: number };
type Edge = { from: string; to: string; label?: string };

export function ArchitectureDiagram({ title, nodes, edges }: { title: string; nodes: Node[]; edges: Edge[] }) {
  const W = 760, ROW = 120, NW = 204, NH = 44, PAD = 36;
  const layers = [...new Set(nodes.map(n => n.layer))].sort((a, b) => a - b);
  const pos = new Map<string, { x: number; y: number }>();
  layers.forEach((layer, li) => {
    const row = nodes.filter(n => n.layer === layer);
    row.forEach((n, i) => pos.set(n.id, { x: ((i + 1) * W) / (row.length + 1), y: PAD + li * ROW + NH / 2 }));
  });
  const layerOf = new Map(nodes.map(n => [n.id, n.layer] as const));
  const groupKey = (e: Edge) => { const a = layerOf.get(e.from) ?? 0, b = layerOf.get(e.to) ?? 0; return `${Math.min(a, b)}-${Math.max(a, b)}`; };
  const groupSize = new Map<string, number>();
  edges.forEach(e => groupSize.set(groupKey(e), (groupSize.get(groupKey(e)) ?? 0) + 1));
  const groupSeen = new Map<string, number>();
  const labelIdx = new Map<number, number>();
  edges.forEach((e, i) => { const k = groupKey(e); const n = groupSeen.get(k) ?? 0; labelIdx.set(i, n); groupSeen.set(k, n + 1); });
  const H = PAD * 2 + (layers.length - 1) * ROW + NH;
  const id = `arch-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const desc = edges.map(e => `${nodes.find(n => n.id === e.from)?.label} to ${nodes.find(n => n.id === e.to)?.label}${e.label ? ` (${e.label})` : ''}`).join('; ');

  return (
    <figure className="arch" data-reveal="" tabIndex={0} aria-label={`Architecture of ${title}, scrolls sideways on small screens`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>{`Architecture of ${title}`}</title>
        <desc id={`${id}-d`}>{desc}</desc>
        <defs>
          <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
        </defs>
        {edges.map((e, i) => {
          const a = pos.get(e.from), b = pos.get(e.to);
          if (!a || !b) return null;
          const down = b.y >= a.y;
          const y1 = a.y + (a.y === b.y ? 0 : down ? NH / 2 : -NH / 2);
          const y2 = b.y + (a.y === b.y ? 0 : down ? -NH / 2 - 4 : NH / 2 + 4);
          const x1 = a.y === b.y ? a.x + (b.x > a.x ? NW / 2 : -NW / 2) : a.x;
          const x2 = a.y === b.y ? b.x + (b.x > a.x ? -NW / 2 - 4 : NW / 2 + 4) : b.x;
          const my = (y1 + y2) / 2;
          const d = a.y === b.y ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
          return (
            <g key={i} className="edge">
              <path d={d} pathLength={1} fill="none" stroke="currentColor" strokeWidth="1.4" markerEnd={`url(#${id}-arrow)`} style={{ transitionDelay: `${i * 90}ms` }} />
            </g>
          );
        })}
        {nodes.map(n => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} className="node" transform={`translate(${p.x - NW / 2} ${p.y - NH / 2})`}>
              <rect width={NW} height={NH} rx="8" />
              <text x={NW / 2} y={NH / 2 + 5} textAnchor="middle">{n.label}</text>
            </g>
          );
        })}
        {edges.map((e, i) => {
          const a = pos.get(e.from), b = pos.get(e.to);
          if (!a || !b || !e.label) return null;
          const la = layerOf.get(e.from) ?? 0, lb = layerOf.get(e.to) ?? 0;
          const same = a.y === b.y;
          const span = Math.abs(la - lb);
          const gk = groupKey(e);
          const idx = labelIdx.get(i) ?? 0;
          const stagger = (idx - ((groupSize.get(gk) ?? 1) - 1) / 2) * 16;
          const down = b.y >= a.y;
          const yEnd = b.y + (down ? -NH / 2 - 14 : NH / 2 + 18);
          const x = same ? (a.x + b.x) / 2 : span > 1 ? b.x : (a.x + b.x) / 2;
          const y = same ? a.y - NH / 2 - 8 : span > 1 ? yEnd : (a.y + b.y) / 2 + 4 + stagger;
          return <text key={`l${i}`} x={x} y={y} textAnchor="middle" className="edge-label">{e.label}</text>;
        })}
      </svg>
    </figure>
  );
}
