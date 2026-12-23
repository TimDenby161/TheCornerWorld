// Two copies of someone's mystery country record made into one, whichever way round they come and however often.
// Totals take the larger, never the sum, so nothing is counted twice.
export const BLANK = { day: 0, guesses: [], last: 0, streak: 0, best: 0, played: 0, won: 0 };
const PLACE = /^[A-Z0-9]{2,3}(-[A-Z0-9]{1,5})?$/;
export const isPlace = (id) => typeof id === "string" && PLACE.test(id);

// A record from a browser, checked; null if it isn't one
export function cleanPlay(p, today) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return null;
  const out = { ...BLANK };
  for (const k of ["day", "last", "streak", "best", "played", "won"]) {
    const n = p[k] ?? 0;
    if (!Number.isInteger(n) || n < 0 || n > 100000) return null;
    out[k] = n;
  }
  if (out.day > today + 1 || out.last > today + 1) return null; // a day ahead: the visitor's own midnight
  if (out.won > out.played || out.streak > out.best || out.best > out.won) return null;
  const guesses = p.guesses ?? [];
  if (!Array.isArray(guesses) || guesses.length > 6 || !guesses.every(isPlace)) return null;
  out.guesses = [...guesses];
  return out;
}

export function mergePlay(a, b) {
  const out = { ...BLANK };
  // Today's guesses: the later day's, or on the same day the fuller list
  const now = a.day !== b.day ? (a.day > b.day ? a : b) : a.guesses.length !== b.guesses.length ? (a.guesses.length > b.guesses.length ? a : b)
    : JSON.stringify(a.guesses) <= JSON.stringify(b.guesses) ? a : b;
  out.day = now.day;
  out.guesses = [...now.guesses];
  // The run: the one that ended last, carried back over the other where the two meet
  const [old, late] = a.last < b.last || (a.last === b.last && a.streak <= b.streak) ? [a, b] : [b, a];
  const start = (r) => r.last - r.streak + 1;
  out.last = late.last;
  out.streak = old.streak && late.streak && start(late) <= old.last + 1 && start(old) < start(late) ? late.last - start(old) + 1 : late.streak;
  out.best = Math.max(a.best, b.best, out.streak);
  out.won = Math.max(a.won, b.won, out.best);
  out.played = Math.max(a.played, b.played, out.won);
  return out;
}
