export type Row = { name: string; in: string[]; makes: string[] };
export type Board = { rows: Row[]; projects: { slug: string; title: string }[] };
/** One text per row, "1" used, "m" made for others, "0" not used, then what is chosen. Read by the wall. */
export const skillsArg = ({ rows, projects }: Board, pick: string) => `${rows.map(r => projects.map(p => (r.in.includes(p.slug) ? '1' : r.makes.includes(p.slug) ? 'm' : '0')).join('')).join('|')};${pick}`;
