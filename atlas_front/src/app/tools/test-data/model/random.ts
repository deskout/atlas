/** Devuelve un número en [0, 1). Se inyecta para que los tests sean repetibles. */
export type Rng = () => number;

export const randInt = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

export const digits = (rng: Rng, n: number): string =>
  Array.from({ length: n }, () => randInt(rng, 0, 9)).join('');

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[randInt(rng, 0, list.length - 1)];

export const chars = (rng: Rng, alphabet: string, n: number): string =>
  Array.from({ length: n }, () => alphabet[randInt(rng, 0, alphabet.length - 1)]).join('');

export const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Resto de un número muy largo (en texto) entre m, sin BigInt para no depender del target */
export const modString = (num: string, m: number): number =>
  [...num].reduce((rest, d) => (rest * 10 + Number(d)) % m, 0);

/** Agrupa de 4 en 4 (IBAN, tarjetas) */
export const groupsOf4 = (s: string): string => s.replace(/(.{4})(?=.)/g, '$1 ');
