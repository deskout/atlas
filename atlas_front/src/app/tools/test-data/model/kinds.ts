/**
 * Catálogo de la herramienta: categorías, tipos de dato y sus opciones. La pantalla lo pinta
 * tal cual, así que para añadir un tipo basta con su entrada aquí.
 */
import { IconName } from '../../../@core/components/icon/icons';
import {
  BANKS,
  CARD_BRANDS,
  COUNTRIES,
  CardBrand,
  formatCard,
  formatCcc,
  generateBic,
  generateCard,
  generateCcc,
  generateForeignIban,
  generateIban,
} from './banking';
import { generateEan13, generateUuid } from './codes';
import {
  CIF_TYPES,
  CifLetter,
  NIF_SPECIAL,
  NifSpecialLetter,
  VatBase,
  formatNss,
  generateCif,
  generateDni,
  generateNie,
  generateNifSpecial,
  generateNss,
  generatePassport,
  generateVat,
} from './documents';
import {
  AGE_RANGES,
  AgeRange,
  PhoneKind,
  Sex,
  formatPhone,
  generateAddress,
  generatePerson,
  generatePhone,
} from './people';
import { PROVINCES } from './places';
import {
  CadastreKind,
  DISTRIBUTORS,
  Supply,
  formatCadastre,
  generateCadastre,
  generateCups,
  generatePlate,
} from './property';
import { Rng, groupsOf4 } from './random';

export interface Choice {
  value: string;
  label: string;
}

export type Opts = Record<string, string | boolean>;

export type OptionDef =
  | {
      type: 'select' | 'segmented';
      key: string;
      label: string;
      /** Puede depender de otras opciones (las distribuidoras según el suministro) */
      choices: Choice[] | ((opts: Opts) => Choice[]);
      default: string;
    }
  | { type: 'check'; key: string; label: string; default: boolean; title?: string };

export interface Field {
  /** Clave para el JSON */
  key: string;
  label: string;
  value: string;
}

export interface Row {
  fields: Field[];
  /** Etiqueta junto al valor (la marca de la tarjeta) */
  tag?: string;
}

export interface Kind {
  id: string;
  label: string;
  hint: string;
  options: OptionDef[];
  /** Se muestra como tabla, con un campo por columna (personas, direcciones) */
  table?: boolean;
  generate: (rng: Rng, opts: Opts) => Row;
}

export interface Category {
  id: string;
  label: string;
  icon: IconName;
  kinds: Kind[];
}

/* ---------- Ayudas ---------- */

const RANDOM = { value: '', label: 'Aleatorio' };
const RANDOM_F = { value: '', label: 'Aleatoria' };
const SPACES: OptionDef = { type: 'check', key: 'sep', label: 'Con espacios', default: true };
const PROVINCE_CHOICES: Choice[] = [RANDOM_F, ...PROVINCES.map((p) => ({ value: p.code, label: p.name }))];
const BANK_CHOICES: Choice[] = [RANDOM, ...BANKS.map((b) => ({ value: b.code, label: `${b.code} · ${b.name}` }))];

const one = (key: string, label: string, value: string, tag?: string): Row => ({
  fields: [{ key, label, value }],
  tag,
});

const str = (o: Opts, key: string): string => String(o[key] ?? '');

/* ---------- Catálogo ---------- */

export const CATEGORIES: Category[] = [
  {
    id: 'documentos',
    label: 'Documentos',
    icon: 'idCard',
    kinds: [
      {
        id: 'dni',
        label: 'DNI',
        hint: '8 dígitos y la letra de control (mod 23).',
        options: [],
        generate: (rng) => one('dni', 'DNI', generateDni(rng)),
      },
      {
        id: 'nie',
        label: 'NIE',
        hint: 'X, Y o Z, 7 dígitos y la letra de control.',
        options: [
          {
            type: 'select',
            key: 'letter',
            label: 'Letra inicial',
            default: '',
            choices: [RANDOM_F, ...['X', 'Y', 'Z'].map((l) => ({ value: l, label: l }))],
          },
        ],
        generate: (rng, o) => one('nie', 'NIE', generateNie(rng, (str(o, 'letter') || undefined) as 'X' | undefined)),
      },
      {
        id: 'nif',
        label: 'NIF K·L·M',
        hint: 'NIF de personas físicas sin DNI ni NIE: K, L o M, 7 dígitos y letra.',
        options: [
          {
            type: 'select',
            key: 'letter',
            label: 'Tipo',
            default: '',
            choices: [RANDOM, ...NIF_SPECIAL.map((t) => ({ value: t.letter, label: t.label }))],
          },
        ],
        generate: (rng, o) =>
          one('nif', 'NIF', generateNifSpecial(rng, (str(o, 'letter') || undefined) as NifSpecialLetter)),
      },
      {
        id: 'cif',
        label: 'CIF',
        hint: 'Tipo de entidad, provincia (2), 5 dígitos y control (número o letra según el tipo).',
        options: [
          {
            type: 'select',
            key: 'letter',
            label: 'Tipo de entidad',
            default: '',
            choices: [RANDOM, ...CIF_TYPES.map((t) => ({ value: t.letter, label: t.label }))],
          },
        ],
        generate: (rng, o) => one('cif', 'CIF', generateCif(rng, (str(o, 'letter') || undefined) as CifLetter)),
      },
      {
        id: 'nif-iva',
        label: 'NIF-IVA',
        hint: 'NIF de operador intracomunitario (VIES): ES y el CIF, DNI o NIE.',
        options: [
          {
            type: 'select',
            key: 'base',
            label: 'A partir de',
            default: '',
            choices: [
              RANDOM,
              { value: 'cif', label: 'CIF (empresa)' },
              { value: 'dni', label: 'DNI (autónomo)' },
              { value: 'nie', label: 'NIE (autónomo extranjero)' },
            ],
          },
        ],
        generate: (rng, o) => one('nifIva', 'NIF-IVA', generateVat(rng, (str(o, 'base') || undefined) as VatBase)),
      },
      {
        id: 'nss',
        label: 'NSS',
        hint: 'Número de la Seguridad Social: provincia (2), número (8) y control (2, mod 97).',
        options: [
          { type: 'select', key: 'province', label: 'Provincia', default: '', choices: PROVINCE_CHOICES },
          SPACES,
        ],
        generate: (rng, o) => {
          const nss = generateNss(rng, str(o, 'province') || undefined);
          return one('nss', 'NSS', o['sep'] ? formatNss(nss) : nss);
        },
      },
      {
        id: 'pasaporte',
        label: 'Pasaporte',
        hint: 'Pasaporte español: 3 letras y 6 dígitos. El número no lleva dígito de control.',
        options: [],
        generate: (rng) => one('pasaporte', 'Pasaporte', generatePassport(rng)),
      },
    ],
  },
  {
    id: 'bancarios',
    label: 'Datos bancarios',
    icon: 'wallet',
    kinds: [
      {
        id: 'iban',
        label: 'IBAN',
        hint: 'IBAN español de 24 caracteres: ES, control (mod 97) y el CCC. Con su BIC.',
        options: [{ type: 'select', key: 'bank', label: 'Banco', default: '', choices: BANK_CHOICES }, SPACES],
        generate: (rng, o) => {
          const iban = generateIban(rng, str(o, 'bank') || undefined);
          return {
            fields: [
              { key: 'iban', label: 'IBAN', value: o['sep'] ? groupsOf4(iban) : iban },
              { key: 'bic', label: 'BIC', value: generateBic(rng, iban.slice(4, 8)) },
            ],
          };
        },
      },
      {
        id: 'iban-extranjero',
        label: 'IBAN extranjero',
        hint: 'IBAN de otros países de la zona SEPA, con su control nacional cuando lo tienen (FR, IT, PT, BE).',
        options: [
          {
            type: 'select',
            key: 'country',
            label: 'País',
            default: '',
            choices: [RANDOM, ...COUNTRIES.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))],
          },
          SPACES,
        ],
        generate: (rng, o) => {
          const iban = generateForeignIban(rng, str(o, 'country') || undefined);
          return one('iban', 'IBAN', o['sep'] ? groupsOf4(iban) : iban, COUNTRIES.find((c) => c.code === iban.slice(0, 2))?.name);
        },
      },
      {
        id: 'ccc',
        label: 'CCC',
        hint: 'Entidad (4), oficina (4), dígitos de control (2) y cuenta (10).',
        options: [{ type: 'select', key: 'bank', label: 'Banco', default: '', choices: BANK_CHOICES }, SPACES],
        generate: (rng, o) => {
          const ccc = generateCcc(rng, str(o, 'bank') || undefined);
          return one('ccc', 'CCC', o['sep'] ? formatCcc(ccc) : ccc);
        },
      },
      {
        id: 'bic',
        label: 'BIC',
        hint: 'BIC (SWIFT) real de bancos españoles: 8 caracteres, u 11 con la oficina (XXX = central).',
        options: [
          { type: 'select', key: 'bank', label: 'Banco', default: '', choices: BANK_CHOICES },
          { type: 'check', key: 'short', label: 'Solo 8 caracteres', default: false },
        ],
        generate: (rng, o) => {
          const bic = generateBic(rng, str(o, 'bank') || undefined, !!o['short']);
          return one('bic', 'BIC', bic, BANKS.find((b) => b.bic.startsWith(bic.slice(0, 8)))?.name);
        },
      },
      {
        id: 'tarjeta',
        label: 'Tarjeta',
        hint: 'Número que pasa Luhn, con caducidad futura y CVV.',
        options: [
          {
            type: 'select',
            key: 'brand',
            label: 'Marca',
            default: '',
            choices: [RANDOM_F, ...CARD_BRANDS.map((b) => ({ value: b.id, label: b.label }))],
          },
          SPACES,
        ],
        generate: (rng, o) => {
          const card = generateCard(rng, (str(o, 'brand') || undefined) as CardBrand);
          return {
            fields: [
              { key: 'numero', label: 'Número', value: o['sep'] ? formatCard(card.number) : card.number },
              { key: 'caducidad', label: 'Caducidad', value: card.expiry },
              { key: 'cvv', label: 'CVV', value: card.cvv },
            ],
            tag: CARD_BRANDS.find((b) => b.id === card.brand)!.label,
          };
        },
      },
    ],
  },
  {
    id: 'personas',
    label: 'Personas',
    icon: 'users',
    kinds: [
      {
        id: 'persona',
        label: 'Persona',
        hint: 'Persona ficticia con todo coherente: el NSS y la dirección son de la misma provincia, y el email usa dominios reservados para pruebas.',
        table: true,
        options: [
          {
            type: 'segmented',
            key: 'sex',
            label: 'Sexo',
            default: '',
            choices: [
              { value: '', label: 'Ambos' },
              { value: 'M', label: 'Mujer' },
              { value: 'H', label: 'Hombre' },
            ],
          },
          {
            type: 'select',
            key: 'age',
            label: 'Edad',
            default: 'adulto',
            choices: AGE_RANGES.map((r) => ({ value: r.id, label: r.label })),
          },
          {
            type: 'select',
            key: 'document',
            label: 'Documento',
            default: '',
            choices: [
              { value: '', label: 'DNI o NIE' },
              { value: 'dni', label: 'DNI' },
              { value: 'nie', label: 'NIE' },
            ],
          },
          { type: 'select', key: 'province', label: 'Provincia', default: '', choices: PROVINCE_CHOICES },
        ],
        generate: (rng, o) => {
          const p = generatePerson(rng, {
            sex: (str(o, 'sex') || undefined) as Sex,
            age: str(o, 'age') as AgeRange,
            document: (str(o, 'document') || undefined) as 'dni',
            province: str(o, 'province') || undefined,
          });
          return {
            fields: [
              { key: 'nombre', label: 'Nombre', value: p.name },
              { key: 'apellido1', label: 'Primer apellido', value: p.surname1 },
              { key: 'apellido2', label: 'Segundo apellido', value: p.surname2 },
              { key: 'sexo', label: 'Sexo', value: p.sex },
              { key: 'fechaNacimiento', label: 'Nacimiento', value: p.birthDate },
              { key: 'documento', label: 'DNI/NIE', value: p.document },
              { key: 'email', label: 'Email', value: p.email },
              { key: 'telefono', label: 'Teléfono', value: p.phone },
              { key: 'direccion', label: 'Dirección', value: p.address.street },
              { key: 'codigoPostal', label: 'CP', value: p.address.postalCode },
              { key: 'municipio', label: 'Municipio', value: p.address.city },
              { key: 'provincia', label: 'Provincia', value: p.address.province },
              { key: 'nss', label: 'NSS', value: p.nss },
              { key: 'iban', label: 'IBAN', value: p.iban },
            ],
          };
        },
      },
      {
        id: 'telefono',
        label: 'Teléfono',
        hint: 'Móviles (6xx y 71x-74x) y fijos con el prefijo de su provincia.',
        options: [
          {
            type: 'segmented',
            key: 'kind',
            label: 'Tipo',
            default: 'movil',
            choices: [
              { value: 'movil', label: 'Móvil' },
              { value: 'fijo', label: 'Fijo' },
              { value: '', label: 'Ambos' },
            ],
          },
          { type: 'select', key: 'province', label: 'Provincia (fijos)', default: '', choices: PROVINCE_CHOICES },
          SPACES,
          { type: 'check', key: 'intl', label: 'Con +34', default: false },
        ],
        generate: (rng, o) => {
          const phone = generatePhone(rng, (str(o, 'kind') || undefined) as PhoneKind, str(o, 'province') || undefined);
          return one('telefono', 'Teléfono', formatPhone(phone, !!o['sep'], !!o['intl']));
        },
      },
      {
        id: 'direccion',
        label: 'Dirección',
        hint: 'Calle, código postal de la capital, municipio y provincia.',
        table: true,
        options: [{ type: 'select', key: 'province', label: 'Provincia', default: '', choices: PROVINCE_CHOICES }],
        generate: (rng, o) => {
          const a = generateAddress(rng, str(o, 'province') || undefined);
          return {
            fields: [
              { key: 'direccion', label: 'Dirección', value: a.street },
              { key: 'codigoPostal', label: 'CP', value: a.postalCode },
              { key: 'municipio', label: 'Municipio', value: a.city },
              { key: 'provincia', label: 'Provincia', value: a.province },
            ],
          };
        },
      },
    ],
  },
  {
    id: 'vehiculos-vivienda',
    label: 'Vehículos y vivienda',
    icon: 'car',
    kinds: [
      {
        id: 'matricula',
        label: 'Matrícula',
        hint: 'Formato actual: 4 dígitos y 3 consonantes (sin vocales, Ñ ni Q). No lleva control.',
        options: [SPACES],
        generate: (rng, o) => {
          const plate = generatePlate(rng);
          return one('matricula', 'Matrícula', o['sep'] ? `${plate.slice(0, 4)} ${plate.slice(4)}` : plate);
        },
      },
      {
        id: 'catastro',
        label: 'Ref. catastral',
        hint: '20 caracteres con 2 letras de control. Urbana: finca, hoja del plano y cargo. Rústica: provincia, municipio, polígono y parcela.',
        options: [
          {
            type: 'segmented',
            key: 'kind',
            label: 'Tipo',
            default: 'urbana',
            choices: [
              { value: 'urbana', label: 'Urbana' },
              { value: 'rustica', label: 'Rústica' },
            ],
          },
          SPACES,
        ],
        generate: (rng, o) => {
          const ref = generateCadastre(rng, str(o, 'kind') as CadastreKind);
          return one('referenciaCatastral', 'Ref. catastral', o['sep'] ? formatCadastre(ref) : ref);
        },
      },
      {
        id: 'cups',
        label: 'CUPS',
        hint: 'Código de suministro de luz o gas: ES, distribuidora (4), 12 dígitos y 2 letras de control.',
        options: [
          {
            type: 'segmented',
            key: 'supply',
            label: 'Suministro',
            default: 'electricidad',
            choices: [
              { value: 'electricidad', label: 'Luz' },
              { value: 'gas', label: 'Gas' },
            ],
          },
          {
            type: 'select',
            key: 'distributor',
            label: 'Distribuidora',
            default: '',
            choices: (o) => [
              RANDOM_F,
              ...DISTRIBUTORS[(str(o, 'supply') || 'electricidad') as Supply].map((d) => ({
                value: d.code,
                label: `${d.code} · ${d.name}`,
              })),
            ],
          },
          {
            type: 'check',
            key: 'border',
            label: 'Sufijo de frontera',
            default: false,
            title: 'Dos caracteres más (número y letra), como en los puntos frontera',
          },
        ],
        generate: (rng, o) =>
          one(
            'cups',
            'CUPS',
            generateCups(rng, str(o, 'supply') as Supply, str(o, 'distributor') || undefined, !!o['border']),
          ),
      },
    ],
  },
  {
    id: 'codigos',
    label: 'Códigos',
    icon: 'barcode',
    kinds: [
      {
        id: 'ean13',
        label: 'EAN-13',
        hint: 'Código de barras de producto: 12 dígitos y el de control (pesos 1 y 3).',
        options: [
          {
            type: 'select',
            key: 'prefix',
            label: 'Prefijo',
            default: '84',
            choices: [
              { value: '84', label: '84 · España' },
              { value: '', label: 'Aleatorio' },
            ],
          },
        ],
        generate: (rng, o) => one('ean13', 'EAN-13', generateEan13(rng, str(o, 'prefix'))),
      },
      {
        id: 'uuid',
        label: 'UUID',
        hint: 'UUID versión 4 (aleatorio).',
        options: [
          { type: 'check', key: 'upper', label: 'Mayúsculas', default: false },
          { type: 'check', key: 'hyphens', label: 'Con guiones', default: true },
        ],
        generate: (rng, o) => {
          let uuid = generateUuid(rng);
          if (!o['hyphens']) uuid = uuid.replace(/-/g, '');
          return one('uuid', 'UUID', o['upper'] ? uuid.toUpperCase() : uuid);
        },
      },
    ],
  },
];

export const ALL_KINDS: Kind[] = CATEGORIES.flatMap((c) => c.kinds);

export const categoryOf = (kind: Kind): Category => CATEGORIES.find((c) => c.kinds.includes(kind))!;

/** Las opciones de un tipo con sus valores por defecto */
export const defaultOpts = (kind: Kind): Opts =>
  Object.fromEntries(kind.options.map((o) => [o.key, o.default]));

export const choicesOf = (def: OptionDef, opts: Opts): Choice[] =>
  def.type === 'check' ? [] : typeof def.choices === 'function' ? def.choices(opts) : def.choices;

/**
 * Las opciones elegidas, corregidas: si una elección ya no existe (la distribuidora de luz
 * tras pasar a gas) vuelve a su valor por defecto.
 */
export function effectiveOpts(kind: Kind, chosen: Opts): Opts {
  const opts: Opts = { ...defaultOpts(kind), ...chosen };
  for (const def of kind.options) {
    if (def.type !== 'check' && !choicesOf(def, opts).some((c) => c.value === opts[def.key])) {
      opts[def.key] = def.default;
    }
  }
  return opts;
}
