/** Vehículos y vivienda: matrículas, referencias catastrales y CUPS de luz y gas */
import { mod23Letter } from './documents';
import { PROVINCES } from './places';
import { Rng, UPPER, chars, digits, modString, pick, randInt } from './random';

/* ---------- Matrícula ---------- */

/** Las letras de las matrículas actuales: sin vocales, ni Ñ ni Q */
export const PLATE_LETTERS = 'BCDFGHJKLMNPRSTVWXYZ';

/** Formato nacional desde 2000: 4 dígitos y 3 consonantes (0000 BCD) */
export function generatePlate(rng: Rng): string {
  return digits(rng, 4) + chars(rng, PLATE_LETTERS, 3);
}

/* ---------- Referencia catastral ---------- */

const CADASTRE_WEIGHTS = [13, 15, 12, 5, 4, 17, 9, 21, 3, 7, 1];
const CADASTRE_LETTERS = 'MQWERTYUIOPASDFGHJKLBZX';

function cadastreValue(c: string): number {
  if (c >= '0' && c <= '9') return Number(c);
  if (c === 'Ñ') return 15;
  // A=1 … N=14, O=16 … Z=27 (la Ñ ocupa el 15)
  return c <= 'N' ? c.charCodeAt(0) - 64 : c.charCodeAt(0) - 63;
}

const cadastreLetter = (eleven: string): string =>
  CADASTRE_LETTERS[[...eleven].reduce((sum, c, i) => sum + cadastreValue(c) * CADASTRE_WEIGHTS[i], 0) % 23];

/** Las dos letras de control sobre los 18 primeros caracteres */
export function cadastreControl(first18: string): string {
  const cargo = first18.slice(14, 18);
  return cadastreLetter(first18.slice(0, 7) + cargo) + cadastreLetter(first18.slice(7, 14) + cargo);
}

export type CadastreKind = 'urbana' | 'rustica';

/**
 * 20 caracteres. Urbana: finca (7), hoja del plano (7), cargo (4) y control (2).
 * Rústica: provincia (2), municipio (3), sector (1), polígono (3), parcela (5), cargo (4) y control (2).
 */
export function generateCadastre(rng: Rng, kind?: CadastreKind): string {
  const first18 =
    (kind ?? (rng() < 0.8 ? 'urbana' : 'rustica')) === 'urbana'
      ? digits(rng, 7) + chars(rng, UPPER, 2) + digits(rng, 4) + chars(rng, UPPER, 1) +
        String(randInt(rng, 1, 60)).padStart(4, '0')
      : pick(rng, PROVINCES).code + String(randInt(rng, 1, 300)).padStart(3, '0') + 'A' +
        String(randInt(rng, 1, 60)).padStart(3, '0') + String(randInt(rng, 1, 500)).padStart(5, '0') + '0000';
  return first18 + cadastreControl(first18);
}

export const formatCadastre = (ref: string): string =>
  `${ref.slice(0, 7)} ${ref.slice(7, 14)} ${ref.slice(14, 18)} ${ref.slice(18)}`;

/* ---------- CUPS (luz y gas) ---------- */

export type Supply = 'electricidad' | 'gas';

export const DISTRIBUTORS: Record<Supply, { code: string; name: string }[]> = {
  electricidad: [
    { code: '0021', name: 'i-DE (Iberdrola)' },
    { code: '0022', name: 'UFD (Naturgy)' },
    { code: '0031', name: 'e-distribución (Endesa)' },
    { code: '0026', name: 'EDP' },
    { code: '0027', name: 'Viesgo' },
  ],
  gas: [
    { code: '0220', name: 'Nedgia (Naturgy)' },
    { code: '0201', name: 'Nortegas' },
    { code: '0205', name: 'Redexis' },
    { code: '0234', name: 'Madrileña Red de Gas' },
  ],
};

/** Las dos letras de control del CUPS: el número de 16 cifras mod 529, en base 23 */
export function cupsControl(sixteen: string): string {
  const r = modString(sixteen, 529);
  return mod23Letter(Math.floor(r / 23)) + mod23Letter(r % 23);
}

/** ES + distribuidora (4) + 12 dígitos + 2 letras de control, y opcionalmente el sufijo de frontera */
export function generateCups(rng: Rng, supply?: Supply, distributor?: string, border = false): string {
  const d = distributor || pick(rng, DISTRIBUTORS[supply ?? 'electricidad']).code;
  const sixteen = d + digits(rng, 12);
  return 'ES' + sixteen + cupsControl(sixteen) + (border ? randInt(rng, 0, 9) + 'F' : '');
}
