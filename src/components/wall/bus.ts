// The one shared value between the opening and the wall: how far the opening has been scrolled (0 to 1).
// A plain object, so a scroll frame costs no React render.
export const bus = { heroP: 0 };
