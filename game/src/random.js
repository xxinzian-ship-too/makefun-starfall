// A tiny seeded RNG (mulberry32) so a world can be rebuilt exactly from its seed.
// Screenshots pass ?seed= to get the same system every time; a normal game seeds from the clock.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from the URL (?seed=7), or from the clock when none is given. */
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && raw !== '' && Number.isFinite(Number(raw))) return Number(raw) >>> 0;
  return (Date.now() % 2147483647) >>> 0;
}
