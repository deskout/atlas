/** Códigos genéricos: EAN-13 y UUID */
import { Rng, digits, randInt } from './random';

/** Dígito de control EAN: pesos 1 y 3 alternos desde la izquierda */
export function eanCheck(twelve: string): number {
  const sum = [...twelve].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10;
}

/** EAN-13. Con prefijo, empieza por él (84 = España). */
export function generateEan13(rng: Rng, prefix = ''): string {
  const twelve = prefix + digits(rng, 12 - prefix.length);
  return twelve + eanCheck(twelve);
}

/** UUID versión 4 (aleatorio), con el generador inyectado para poder probarlo */
export function generateUuid(rng: Rng): string {
  const hex = Array.from({ length: 32 }, () => randInt(rng, 0, 15).toString(16));
  hex[12] = '4';
  hex[16] = (8 + randInt(rng, 0, 3)).toString(16);
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
