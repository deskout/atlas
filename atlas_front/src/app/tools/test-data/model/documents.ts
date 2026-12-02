/** Documentos de identidad y fiscales españoles, con sus controles */
import { PROVINCES } from './places';
import { Rng, UPPER, chars, digits, pick } from './random';

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const CIF_CONTROL_LETTERS = 'JABCDEFGHI';

/* ---------- DNI, NIE y NIF de personas físicas (K, L, M) ---------- */

export const dniLetter = (num: number): string => DNI_LETTERS[num % 23];

/** Letras base 23 del DNI (se reutilizan en el CUPS) */
export const mod23Letter = (n: number): string => DNI_LETTERS[n];

export function generateDni(rng: Rng): string {
  const num = digits(rng, 8);
  return num + dniLetter(Number(num));
}

export const NIE_PREFIX: Record<string, string> = { X: '0', Y: '1', Z: '2' };

export function generateNie(rng: Rng, prefix?: 'X' | 'Y' | 'Z'): string {
  const p = prefix ?? pick(rng, ['X', 'Y', 'Z'] as const);
  const num = digits(rng, 7);
  return p + num + dniLetter(Number(NIE_PREFIX[p] + num));
}

export const NIF_SPECIAL = [
  { letter: 'K', label: 'K · españoles menores de 14 años' },
  { letter: 'L', label: 'L · españoles residentes en el extranjero' },
  { letter: 'M', label: 'M · extranjeros sin NIE' },
] as const;

export type NifSpecialLetter = (typeof NIF_SPECIAL)[number]['letter'];

/** NIF de persona física que empieza por K, L o M: la letra final se calcula sobre los 7 dígitos */
export function generateNifSpecial(rng: Rng, letter?: NifSpecialLetter): string {
  const l = letter ?? pick(rng, NIF_SPECIAL).letter;
  const num = digits(rng, 7);
  return l + num + dniLetter(Number(num));
}

/* ---------- CIF (NIF de personas jurídicas) ---------- */

export const CIF_TYPES = [
  { letter: 'A', label: 'A · Sociedad anónima' },
  { letter: 'B', label: 'B · Sociedad limitada' },
  { letter: 'C', label: 'C · Sociedad colectiva' },
  { letter: 'D', label: 'D · Sociedad comanditaria' },
  { letter: 'E', label: 'E · Comunidad de bienes' },
  { letter: 'F', label: 'F · Sociedad cooperativa' },
  { letter: 'G', label: 'G · Asociación o fundación' },
  { letter: 'H', label: 'H · Comunidad de propietarios' },
  { letter: 'J', label: 'J · Sociedad civil' },
  { letter: 'N', label: 'N · Entidad extranjera' },
  { letter: 'P', label: 'P · Corporación local' },
  { letter: 'Q', label: 'Q · Organismo público' },
  { letter: 'R', label: 'R · Congregación religiosa' },
  { letter: 'S', label: 'S · Órgano de la Administración' },
  { letter: 'U', label: 'U · Unión temporal de empresas' },
  { letter: 'V', label: 'V · Otros tipos' },
  { letter: 'W', label: 'W · Establecimiento permanente de no residente' },
] as const;

export type CifLetter = (typeof CIF_TYPES)[number]['letter'];

/** Con estas el control es siempre letra; con estas otras, siempre número; el resto admite los dos */
export const CIF_LETTER_CONTROL = 'NPQRSW';
export const CIF_DIGIT_CONTROL = 'ABEH';

/** Dígito de control (0-9) de los 7 dígitos centrales de un CIF */
export function cifControlDigit(num: string): number {
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const d = Number(num[i]);
    if (i % 2 === 1) {
      sum += d;
    } else {
      const twice = d * 2;
      sum += Math.floor(twice / 10) + (twice % 10);
    }
  }
  return (10 - (sum % 10)) % 10;
}

export const cifControlLetter = (digit: number): string => CIF_CONTROL_LETTERS[digit];

export function generateCif(rng: Rng, letter?: CifLetter): string {
  const l = letter ?? pick(rng, CIF_TYPES).letter;
  // Los dos primeros dígitos son el código de provincia
  const num = pick(rng, PROVINCES).code + digits(rng, 5);
  const control = cifControlDigit(num);
  const useLetter = CIF_LETTER_CONTROL.includes(l) || (!CIF_DIGIT_CONTROL.includes(l) && rng() < 0.5);
  return l + num + (useLetter ? cifControlLetter(control) : String(control));
}

/* ---------- NIF-IVA (operadores intracomunitarios) ---------- */

export type VatBase = 'cif' | 'dni' | 'nie';

/** ES + el NIF tal cual (CIF, DNI o NIE) */
export function generateVat(rng: Rng, base?: VatBase): string {
  switch (base ?? pick(rng, ['cif', 'cif', 'dni', 'nie'] as const)) {
    case 'cif':
      return 'ES' + generateCif(rng);
    case 'dni':
      return 'ES' + generateDni(rng);
    case 'nie':
      return 'ES' + generateNie(rng);
  }
}

/* ---------- Número de la Seguridad Social ---------- */

/**
 * Control del NSS: (provincia + número) mod 97. Si el número es menor de 10.000.000 se suma
 * provincia × 10.000.000 en vez de concatenar (es como lo calcula la TGSS).
 */
export function nssControl(province: string, number: string): string {
  const n = Number(number);
  const base = n < 10_000_000 ? n + Number(province) * 10_000_000 : Number(province + number);
  return String(base % 97).padStart(2, '0');
}

/** 12 dígitos: provincia (2), número (8) y control (2) */
export function generateNss(rng: Rng, province?: string): string {
  const p = province ?? pick(rng, PROVINCES).code;
  const number = digits(rng, 8);
  return p + number + nssControl(p, number);
}

export const formatNss = (nss: string): string => `${nss.slice(0, 2)} ${nss.slice(2, 10)} ${nss.slice(10)}`;

/* ---------- Pasaporte ---------- */

/** Pasaporte español: 3 letras y 6 dígitos. El número no lleva control (solo la zona MRZ). */
export function generatePassport(rng: Rng): string {
  return chars(rng, UPPER, 3) + digits(rng, 6);
}

