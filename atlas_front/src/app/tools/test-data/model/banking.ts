/** Datos bancarios: CCC, IBAN (de España y otros países), BIC y tarjetas */
import { Rng, UPPER, digits, groupsOf4, modString, pick, randInt } from './random';

/** Bancos españoles con su código de entidad y su BIC (SWIFT) */
export const BANKS = [
  { code: '0049', name: 'Santander', bic: 'BSCHESMMXXX' },
  { code: '0182', name: 'BBVA', bic: 'BBVAESMMXXX' },
  { code: '2100', name: 'CaixaBank', bic: 'CAIXESBBXXX' },
  { code: '0081', name: 'Sabadell', bic: 'BSABESBBXXX' },
  { code: '0128', name: 'Bankinter', bic: 'BKBKESMMXXX' },
  { code: '1465', name: 'ING', bic: 'INGDESMMXXX' },
  { code: '0073', name: 'Openbank', bic: 'OPENESMMXXX' },
  { code: '2103', name: 'Unicaja', bic: 'UCJAES2MXXX' },
  { code: '2085', name: 'Ibercaja', bic: 'CAZRES2ZXXX' },
  { code: '2080', name: 'Abanca', bic: 'CAGLESMMXXX' },
  { code: '2095', name: 'Kutxabank', bic: 'BASKES2BXXX' },
  { code: '3058', name: 'Cajamar', bic: 'CCRIES2AXXX' },
] as const;

export const bankByCode = (code: string) => BANKS.find((b) => b.code === code);
export const bankByBic = (bic: string) => BANKS.find((b) => b.bic.startsWith(bic.slice(0, 8)));

/* ---------- CCC ---------- */

const CCC_WEIGHTS = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];

/** Un dígito de control del CCC sobre 10 cifras */
function cccDigit(ten: string): number {
  const sum = CCC_WEIGHTS.reduce((acc, w, i) => acc + w * Number(ten[i]), 0);
  const d = 11 - (sum % 11);
  return d === 11 ? 0 : d === 10 ? 1 : d;
}

/** Los dos dígitos de control (DC) de entidad + oficina + cuenta */
export function cccControl(bank: string, branch: string, account: string): string {
  return `${cccDigit('00' + bank + branch)}${cccDigit(account)}`;
}

/** CCC de 20 dígitos: entidad (4), oficina (4), DC (2) y cuenta (10) */
export function generateCcc(rng: Rng, bank?: string): string {
  const b = bank ?? pick(rng, BANKS).code;
  const branch = digits(rng, 4);
  const account = digits(rng, 10);
  return b + branch + cccControl(b, branch, account) + account;
}

export const formatCcc = (ccc: string): string =>
  `${ccc.slice(0, 4)} ${ccc.slice(4, 8)} ${ccc.slice(8, 10)} ${ccc.slice(10)}`;

/* ---------- IBAN ---------- */

/** Letra → número (A=10 … Z=35), para el mod 97 del IBAN */
const alnumDigits = (s: string): string =>
  [...s.toUpperCase()].map((c) => (c >= 'A' && c <= 'Z' ? String(c.charCodeAt(0) - 55) : c)).join('');

export function ibanCheck(country: string, bban: string): string {
  const rest = modString(alnumDigits(bban + country + '00'), 97);
  return String(98 - rest).padStart(2, '0');
}

export const makeIban = (country: string, bban: string): string => country + ibanCheck(country, bban) + bban;

export const ibanFromCcc = (ccc: string): string => makeIban('ES', ccc);

export function generateIban(rng: Rng, bank?: string): string {
  return ibanFromCcc(generateCcc(rng, bank));
}

/* ---------- IBAN de otros países (con su control nacional cuando lo tienen) ---------- */

/** Clave RIB francesa: banco (5), oficina (5) y cuenta (11) */
export function ribKey(bank: string, branch: string, account: string): string {
  const sum = 89 * modString(bank, 97) + 15 * modString(branch, 97) + 3 * modString(account, 97);
  return String(97 - (sum % 97)).padStart(2, '0');
}

const CIN_ODD = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];

/** CIN italiano: una letra sobre ABI (5) + CAB (5) + cuenta (12) */
export function italianCin(bban22: string): string {
  let sum = 0;
  [...bban22.toUpperCase()].forEach((c, i) => {
    const v = c >= 'A' && c <= 'Z' ? c.charCodeAt(0) - 65 : Number(c);
    sum += i % 2 === 0 ? CIN_ODD[v] : v;
  });
  return UPPER[sum % 26];
}

/** Control del NIB portugués: banco (4) + oficina (4) + cuenta (11) */
export const portugueseNibCheck = (nineteen: string): string =>
  String(98 - modString(nineteen + '00', 97)).padStart(2, '0');

/** Control belga: los 10 primeros dígitos mod 97 (0 → 97) */
export const belgianCheck = (ten: string): string => String(modString(ten, 97) || 97).padStart(2, '0');

export interface Country {
  code: string;
  name: string;
  bban: (rng: Rng) => string;
}

export const COUNTRIES: Country[] = [
  { code: 'DE', name: 'Alemania', bban: (rng) => digits(rng, 18) },
  { code: 'BE', name: 'Bélgica', bban: (rng) => { const t = digits(rng, 10); return t + belgianCheck(t); } },
  {
    code: 'FR',
    name: 'Francia',
    bban: (rng) => {
      const bank = digits(rng, 5);
      const branch = digits(rng, 5);
      const account = digits(rng, 11);
      return bank + branch + account + ribKey(bank, branch, account);
    },
  },
  { code: 'IE', name: 'Irlanda', bban: (rng) => pick(rng, ['AIBK', 'BOFI']) + digits(rng, 14) },
  {
    code: 'IT',
    name: 'Italia',
    bban: (rng) => {
      const rest = digits(rng, 22);
      return italianCin(rest) + rest;
    },
  },
  { code: 'NL', name: 'Países Bajos', bban: (rng) => pick(rng, ['ABNA', 'INGB', 'RABO', 'SNSB']) + digits(rng, 10) },
  {
    code: 'PT',
    name: 'Portugal',
    bban: (rng) => {
      const n = digits(rng, 19);
      return n + portugueseNibCheck(n);
    },
  },
  { code: 'GB', name: 'Reino Unido', bban: (rng) => pick(rng, ['NWBK', 'BARC', 'LOYD', 'HBUK']) + digits(rng, 14) },
];

export function generateForeignIban(rng: Rng, country?: string): string {
  const c = COUNTRIES.find((x) => x.code === country) ?? pick(rng, COUNTRIES);
  return makeIban(c.code, c.bban(rng));
}

/** Longitud del IBAN de cada país conocido (para el validador) */
export const IBAN_LENGTHS: Record<string, number> = {
  ES: 24, DE: 22, BE: 16, FR: 27, IE: 22, IT: 27, NL: 18, PT: 25, GB: 22,
};

/* ---------- BIC ---------- */

/** BIC de un banco español (de la lista), con 11 caracteres o con los 8 primeros */
export function generateBic(rng: Rng, bank?: string, short = false): string {
  const bic = (bankByCode(bank ?? '') ?? pick(rng, BANKS)).bic;
  return short ? bic.slice(0, 8) : bic;
}

/* ---------- Tarjetas ---------- */

export type CardBrand = 'visa' | 'mastercard' | 'amex';

export const CARD_BRANDS: { id: CardBrand; label: string }[] = [
  { id: 'visa', label: 'Visa' },
  { id: 'mastercard', label: 'Mastercard' },
  { id: 'amex', label: 'American Express' },
];

export interface Card {
  number: string;
  brand: CardBrand;
  /** MM/AA */
  expiry: string;
  cvv: string;
}

/** Dígito que completa un número para que pase Luhn */
export function luhnDigit(partial: string): number {
  let sum = 0;
  // Desde la derecha, el que irá junto al de control se dobla
  for (let i = partial.length - 1, double = true; i >= 0; i--, double = !double) {
    let d = Number(partial[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return (10 - (sum % 10)) % 10;
}

export function luhnValid(num: string): boolean {
  return /^\d{2,}$/.test(num) && luhnDigit(num.slice(0, -1)) === Number(num.at(-1));
}

function cardPrefix(rng: Rng, brand: CardBrand): string {
  switch (brand) {
    case 'visa':
      return '4';
    case 'amex':
      return pick(rng, ['34', '37']);
    case 'mastercard':
      // 51-55 o el rango nuevo 2221-2720
      return rng() < 0.7 ? String(randInt(rng, 51, 55)) : String(randInt(rng, 2221, 2720));
  }
}

export function generateCard(rng: Rng, brand?: CardBrand, now = new Date()): Card {
  const b = brand ?? pick(rng, CARD_BRANDS).id;
  const length = b === 'amex' ? 15 : 16;
  const prefix = cardPrefix(rng, b);
  const body = prefix + digits(rng, length - 1 - prefix.length);
  // Caduca entre 1 y 5 años desde hoy
  const expiry = new Date(now.getFullYear(), now.getMonth() + randInt(rng, 12, 60), 1);
  return {
    number: body + luhnDigit(body),
    brand: b,
    expiry:
      String(expiry.getMonth() + 1).padStart(2, '0') + '/' + String(expiry.getFullYear() % 100).padStart(2, '0'),
    cvv: digits(rng, b === 'amex' ? 4 : 3),
  };
}

export function formatCard(num: string): string {
  // Amex: 4-6-5
  return num.length === 15 ? `${num.slice(0, 4)} ${num.slice(4, 10)} ${num.slice(10)}` : groupsOf4(num);
}

/** Marca por el prefijo (para el validador) */
export function cardBrandOf(num: string): string | null {
  if (/^4/.test(num)) return 'Visa';
  if (/^3[47]/.test(num)) return 'American Express';
  const p4 = Number(num.slice(0, 4));
  if (/^5[1-5]/.test(num) || (p4 >= 2221 && p4 <= 2720)) return 'Mastercard';
  return null;
}
