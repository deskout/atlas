/** Validador: detecta el tipo de dato por su forma y comprueba su control */
import {
  IBAN_LENGTHS,
  bankByBic,
  bankByCode,
  cardBrandOf,
  cccControl,
  ibanCheck,
  luhnValid,
} from './banking';
import { eanCheck } from './codes';
import {
  CIF_DIGIT_CONTROL,
  CIF_LETTER_CONTROL,
  NIE_PREFIX,
  cifControlDigit,
  cifControlLetter,
  dniLetter,
  nssControl,
} from './documents';
import { PROVINCES, provinceByCode } from './places';
import { cadastreControl, cupsControl } from './property';

export interface Validation {
  /** Lo que parece que es (DNI, IBAN…), o null si no se reconoce */
  type: string | null;
  valid: boolean;
  message: string;
}

const ok = (type: string, message = 'Correcto'): Validation => ({ type, valid: true, message });
const bad = (type: string, message: string): Validation => ({ type, valid: false, message });

/** DNI, NIE, NIF K/L/M o CIF de 9 caracteres ya normalizados; null si no tiene esa forma */
function validateNif(v: string): Validation | null {
  if (/^\d{8}[A-Z]$/.test(v)) {
    const expected = dniLetter(Number(v.slice(0, 8)));
    return v[8] === expected ? ok('DNI') : bad('DNI', `La letra debería ser ${expected}`);
  }
  if (/^[XYZ]\d{7}[A-Z]$/.test(v)) {
    const expected = dniLetter(Number(NIE_PREFIX[v[0]] + v.slice(1, 8)));
    return v[8] === expected ? ok('NIE') : bad('NIE', `La letra debería ser ${expected}`);
  }
  if (/^[KLM]\d{7}[A-Z]$/.test(v)) {
    const expected = dniLetter(Number(v.slice(1, 8)));
    return v[8] === expected ? ok('NIF') : bad('NIF', `La letra debería ser ${expected}`);
  }
  if (/^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(v)) {
    const control = cifControlDigit(v.slice(1, 8));
    const asLetter = cifControlLetter(control);
    const accepted = CIF_LETTER_CONTROL.includes(v[0])
      ? [asLetter]
      : CIF_DIGIT_CONTROL.includes(v[0])
        ? [String(control)]
        : [String(control), asLetter];
    const province = provinceByCode(v.slice(1, 3));
    return accepted.includes(v[8])
      ? ok('CIF', province ? `Correcto · registrado en ${province.name}` : 'Correcto')
      : bad('CIF', `El control debería ser ${accepted.join(' o ')}`);
  }
  return null;
}

export function validate(input: string): Validation {
  const raw = input.trim();
  if (!raw) return { type: null, valid: false, message: '' };

  if (/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(raw)) {
    const hex = raw.replace(/-/g, '');
    return ok('UUID', `Versión ${parseInt(hex[12], 16)}`);
  }

  const v = raw.toUpperCase().replace(/[\s\-./]/g, '');

  const nif = validateNif(v);
  if (nif) return nif;

  if (/^ES[0-9A-Z]\d{7}[0-9A-Z]$/.test(v)) {
    const inner = validateNif(v.slice(2));
    if (inner) {
      return inner.valid
        ? ok('NIF-IVA', `Correcto · ${inner.type} ${v.slice(2)}`)
        : bad('NIF-IVA', `${inner.type}: ${inner.message.toLowerCase()}`);
    }
  }

  if (/^[A-Z]{3}\d{6}$/.test(v)) return ok('Pasaporte', 'Formato correcto (el número no lleva control)');

  if (/^\d{4}[A-Z]{3}$/.test(v)) {
    return /^\d{4}[BCDFGHJKLMNPRSTVWXYZ]{3}$/.test(v)
      ? ok('Matrícula')
      : bad('Matrícula', 'Las matrículas no llevan vocales, Ñ ni Q');
  }

  // CUPS (antes que el IBAN: también encaja en su patrón)
  if (/^ES\d{16}[A-Z]{2}(\d[A-Z])?$/.test(v)) {
    const expected = cupsControl(v.slice(2, 18));
    return v.slice(18, 20) === expected ? ok('CUPS') : bad('CUPS', `Las letras de control deberían ser ${expected}`);
  }

  if (/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) {
    const country = v.slice(0, 2);
    const length = IBAN_LENGTHS[country];
    if (length && v.length !== length) return bad('IBAN', `Un IBAN de ${country} tiene ${length} caracteres`);
    const expected = ibanCheck(country, v.slice(4));
    if (v.slice(2, 4) !== expected) return bad('IBAN', `Los dígitos de control deberían ser ${expected}`);
    if (country === 'ES') {
      const ccc = v.slice(4);
      const dc = cccControl(ccc.slice(0, 4), ccc.slice(4, 8), ccc.slice(10));
      if (ccc.slice(8, 10) !== dc) return bad('IBAN', `El IBAN cuadra, pero el DC de la cuenta debería ser ${dc}`);
      const bank = bankByCode(ccc.slice(0, 4));
      return ok('IBAN', bank ? `Correcto · ${bank.name}` : 'Correcto');
    }
    return ok('IBAN');
  }

  if (/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v)) {
    const bank = bankByBic(v);
    return ok('BIC', bank ? `Formato correcto · ${bank.name}` : 'Formato correcto (país ' + v.slice(4, 6) + ')');
  }

  if (/^[0-9A-Z]{18}[A-Z]{2}$/.test(v) && /[A-Z]/.test(v.slice(0, 18))) {
    const expected = cadastreControl(v.slice(0, 18));
    return v.slice(18) === expected
      ? ok('Ref. catastral')
      : bad('Ref. catastral', `Las letras de control deberían ser ${expected}`);
  }

  if (/^\d{20}$/.test(v)) {
    const dc = cccControl(v.slice(0, 4), v.slice(4, 8), v.slice(10));
    return v.slice(8, 10) === dc ? ok('CCC') : bad('CCC', `El DC debería ser ${dc}`);
  }

  if (/^\d{12}$/.test(v)) {
    const expected = nssControl(v.slice(0, 2), v.slice(2, 10));
    const province = provinceByCode(v.slice(0, 2));
    if (v.slice(10) !== expected) return bad('NSS', `El control debería ser ${expected}`);
    return ok('NSS', province ? `Correcto · ${province.name}` : 'Correcto');
  }

  if (/^\d{13}$/.test(v) && eanCheck(v.slice(0, 12)) === Number(v[12])) {
    return ok('EAN-13', v.startsWith('84') ? 'Correcto · prefijo de España' : 'Correcto');
  }

  const phone = v.replace(/^(\+|00)34/, '');
  if (/^[6-9]\d{8}$/.test(phone)) {
    if (/^(6|7[1-4])/.test(phone)) return ok('Teléfono', 'Móvil');
    const province = PROVINCES.find((p) => p.phone.some((pre) => phone.startsWith(pre)));
    return ok('Teléfono', province ? `Fijo · ${province.name}` : 'Fijo o especial');
  }

  // 13 cifras: EAN-13 salvo que sea una Visa antigua (empieza por 4 y pasa Luhn)
  if (/^\d{13}$/.test(v) && !(v.startsWith('4') && luhnValid(v))) {
    return bad('EAN-13', `El dígito de control debería ser ${eanCheck(v.slice(0, 12))}`);
  }

  if (/^\d{13,19}$/.test(v)) {
    const brand = cardBrandOf(v);
    if (!luhnValid(v)) return bad('Tarjeta', 'No pasa el algoritmo de Luhn');
    return ok('Tarjeta', brand ? `Pasa Luhn · ${brand}` : 'Pasa el algoritmo de Luhn');
  }

  return { type: null, valid: false, message: 'No se reconoce el formato' };
}
