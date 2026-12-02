import { describe, expect, it } from 'vitest';
import {
  BANKS,
  belgianCheck,
  formatCard,
  formatCcc,
  generateCard,
  generateIban,
  ibanFromCcc,
  italianCin,
  luhnValid,
  portugueseNibCheck,
  ribKey,
} from './banking';
import { eanCheck, generateUuid } from './codes';
import { generateCif, generateNie, CIF_TYPES } from './documents';
import { ALL_KINDS, CATEGORIES, Opts, defaultOpts, effectiveOpts } from './kinds';
import { birthDate, generatePerson } from './people';
import { cadastreControl, DISTRIBUTORS, generateCups } from './property';
import { groupsOf4 } from './random';
import { validate } from './validate';

/** Generador pseudoaleatorio con semilla (mulberry32) para que los tests sean repetibles */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const times = (n: number, fn: () => void): void => {
  for (let i = 0; i < n; i++) fn();
};

describe('validate con valores conocidos', () => {
  it.each([
    ['12345678Z', 'DNI'],
    ['X1234567L', 'NIE'],
    ['B12345674', 'CIF'],
    ['ESB12345674', 'NIF-IVA'],
    ['ES 12345678Z', 'NIF-IVA'],
    ['ES91 2100 0418 4502 0005 1332', 'IBAN'],
    ['GB82 WEST 1234 5698 7654 32', 'IBAN'],
    ['DE89 3704 0044 0532 0130 00', 'IBAN'],
    ['FR14 2004 1010 0505 0001 3M02 606', 'IBAN'],
    ['IT60X0542811101000000123456', 'IBAN'],
    ['2100 0418 45 0200051332', 'CCC'],
    ['CAIXESBBXXX', 'BIC'],
    ['4111 1111 1111 1111', 'Tarjeta'],
    ['9872023 VH5797S 0001 WX', 'Ref. catastral'],
    ['4006381333931', 'EAN-13'],
    ['8412345678905', 'EAN-13'],
    ['1234 BCD', 'Matrícula'],
    ['PAA123456', 'Pasaporte'],
    ['+34 612 345 678', 'Teléfono'],
    ['91 123 45 67', 'Teléfono'],
    ['123e4567-e89b-42d3-a456-426614174000', 'UUID'],
  ])('%s es un %s correcto', (value, type) => {
    expect(validate(value)).toMatchObject({ type, valid: true });
  });

  it('dice qué letra debería tener un DNI mal', () => {
    expect(validate('12345678A')).toEqual({ type: 'DNI', valid: false, message: 'La letra debería ser Z' });
  });

  it.each([
    ['ES9221000418450200051332', 'IBAN'],
    ['P12345674', 'CIF'],
    ['1234 ABC', 'Matrícula'],
    ['9872023VH5797S0001WA', 'Ref. catastral'],
    ['8412345678906', 'EAN-13'],
    ['ESB12345675', 'NIF-IVA'],
  ])('%s es un %s incorrecto', (value, type) => {
    expect(validate(value)).toMatchObject({ type, valid: false });
  });

  it('reconoce el banco y la provincia', () => {
    expect(validate('ES9121000418450200051332').message).toContain('CaixaBank');
    expect(validate('91 123 45 67').message).toContain('Madrid');
    expect(validate('612345678').message).toBe('Móvil');
  });

  it('no reconoce texto cualquiera', () => {
    expect(validate('hola')).toMatchObject({ type: null, valid: false });
  });
});

describe('controles nacionales', () => {
  it('calcula los controles de IBAN extranjeros conocidos', () => {
    expect(ribKey('20041', '01005', '05000134026')).toBe('06'); // M = 4
    expect(italianCin('0542811101000000123456')).toBe('X');
    expect(portugueseNibCheck('0002012312345678901')).toBe('54');
    expect(belgianCheck('5390075470')).toBe('34');
  });

  it('calcula las letras de una referencia catastral conocida', () => {
    expect(cadastreControl('9872023VH5797S0001')).toBe('WX');
  });

  it('calcula el control EAN', () => {
    expect(eanCheck('400638133393')).toBe(1);
  });

  it('el IBAN de un CCC conocido es el esperado', () => {
    expect(ibanFromCcc('21000418450200051332')).toBe('ES9121000418450200051332');
  });
});

/** Qué debe reconocer el validador en lo que genera cada tipo (null: no se valida) */
const EXPECTED: Record<string, string | null> = {
  dni: 'DNI',
  nie: 'NIE',
  nif: 'NIF',
  cif: 'CIF',
  'nif-iva': 'NIF-IVA',
  nss: 'NSS',
  pasaporte: 'Pasaporte',
  iban: 'IBAN',
  'iban-extranjero': 'IBAN',
  ccc: 'CCC',
  bic: 'BIC',
  tarjeta: 'Tarjeta',
  persona: null,
  telefono: 'Teléfono',
  direccion: null,
  matricula: 'Matrícula',
  catastro: 'Ref. catastral',
  cups: 'CUPS',
  ean13: 'EAN-13',
  uuid: 'UUID',
};

describe('catálogo', () => {
  it('todos los tipos tienen id único y una expectativa en este test', () => {
    const ids = ALL_KINDS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(Object.keys(EXPECTED).sort());
    expect(CATEGORIES.every((c) => c.kinds.length > 0)).toBe(true);
  });

  it.each(ALL_KINDS.filter((k) => EXPECTED[k.id]).map((k) => [k.id, k] as const))(
    '%s genera valores válidos con todas sus opciones',
    (_, kind) => {
      const rng = seeded(7);
      // Opciones por defecto y, por cada opción, cada uno de sus valores
      const variants: Opts[] = [defaultOpts(kind)];
      for (const def of kind.options) {
        const values = def.type === 'check' ? [true, false] : (typeof def.choices === 'function' ? def.choices(defaultOpts(kind)) : def.choices).map((c) => c.value);
        values.forEach((v) => variants.push({ ...defaultOpts(kind), [def.key]: v }));
      }
      for (const opts of variants) {
        times(40, () => {
          const row = kind.generate(rng, effectiveOpts(kind, opts));
          expect(validate(row.fields[0].value), `${kind.id} ${JSON.stringify(opts)} ${row.fields[0].value}`).toMatchObject({
            type: EXPECTED[kind.id],
            valid: true,
          });
        });
      }
    },
  );

  it('corrige una opción que ya no existe (distribuidora de luz tras pasar a gas)', () => {
    const cups = ALL_KINDS.find((k) => k.id === 'cups')!;
    expect(effectiveOpts(cups, { supply: 'gas', distributor: '0021' })['distributor']).toBe('');
    expect(effectiveOpts(cups, { supply: 'gas', distributor: '0205' })['distributor']).toBe('0205');
  });
});

describe('generadores', () => {
  const rng = seeded(42);

  it('respeta la letra del NIE y del CIF', () => {
    expect(generateNie(rng, 'Y')).toMatch(/^Y\d{7}[A-Z]$/);
    for (const { letter } of CIF_TYPES) {
      expect(generateCif(rng, letter)[0]).toBe(letter);
    }
  });

  it('el IBAN usa el banco pedido', () => {
    expect(generateIban(rng, BANKS[0].code).slice(4, 8)).toBe(BANKS[0].code);
  });

  it('las tarjetas tienen el prefijo, la longitud y el CVV de su marca', () => {
    times(200, () => {
      const v = generateCard(rng, 'visa');
      expect(v.number).toMatch(/^4\d{15}$/);
      expect(v.cvv).toHaveLength(3);
      const m = generateCard(rng, 'mastercard');
      const p = Number(m.number.slice(0, 4));
      expect(/^5[1-5]/.test(m.number) || (p >= 2221 && p <= 2720)).toBe(true);
      expect(m.number).toHaveLength(16);
      const a = generateCard(rng, 'amex');
      expect(a.number).toMatch(/^3[47]\d{13}$/);
      expect(a.cvv).toHaveLength(4);
      expect([v, m, a].every((c) => luhnValid(c.number))).toBe(true);
    });
  });

  it('la caducidad de la tarjeta está entre 1 y 5 años en el futuro', () => {
    const [mm, yy] = generateCard(rng, 'visa', new Date(2026, 11, 2)).expiry.split('/').map(Number);
    expect(mm).toBeGreaterThanOrEqual(1);
    expect(mm).toBeLessThanOrEqual(12);
    expect(2000 + yy).toBeGreaterThanOrEqual(2027);
    expect(2000 + yy).toBeLessThanOrEqual(2031);
  });

  it('el CUPS con sufijo de frontera tiene 22 caracteres', () => {
    const gas = generateCups(rng, 'gas', DISTRIBUTORS.gas[0].code, true);
    expect(gas).toHaveLength(22);
    expect(gas.slice(2, 6)).toBe(DISTRIBUTORS.gas[0].code);
    expect(validate(gas)).toMatchObject({ type: 'CUPS', valid: true });
  });

  it('el UUID es de la versión 4 y variante RFC', () => {
    times(50, () => expect(generateUuid(rng)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/));
  });

  it('la fecha de nacimiento respeta la edad', () => {
    const now = new Date(2026, 11, 2);
    times(300, () => {
      const d = birthDate(rng, 18, 65, now);
      const age = now.getFullYear() - d.getFullYear() - (now < new Date(now.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(65);
    });
  });

  it('una persona es coherente y sus documentos son válidos', () => {
    times(100, () => {
      const p = generatePerson(rng, { sex: 'M', province: '28', document: 'nie' });
      expect(validate(p.document)).toMatchObject({ type: 'NIE', valid: true });
      expect(validate(p.nss)).toMatchObject({ type: 'NSS', valid: true });
      expect(p.nss.slice(0, 2)).toBe('28');
      expect(p.address.postalCode.slice(0, 2)).toBe('28');
      expect(p.address.city).toBe('Madrid');
      expect(validate(p.iban)).toMatchObject({ type: 'IBAN', valid: true });
      expect(validate(p.phone)).toMatchObject({ type: 'Teléfono', valid: true });
      expect(p.email).toMatch(/^[a-z0-9.]+@example\.(com|es|org)$/);
    });
  });
});

describe('formatos', () => {
  it('agrupa IBAN, tarjetas y CCC', () => {
    expect(groupsOf4('ES9121000418450200051332')).toBe('ES91 2100 0418 4502 0005 1332');
    expect(formatCard('4111111111111111')).toBe('4111 1111 1111 1111');
    expect(formatCard('378282246310005')).toBe('3782 822463 10005');
    expect(formatCcc('21000418450200051332')).toBe('2100 0418 45 0200051332');
  });
});
