/** Personas ficticias: nombre, teléfono, dirección… coherentes entre sí */
import { generateIban } from './banking';
import { generateDni, generateNie, generateNss } from './documents';
import { PROVINCES, Province, provinceByCode } from './places';
import { Rng, digits, pick, randInt } from './random';

const MEN = [
  'Antonio', 'José', 'Manuel', 'Francisco', 'David', 'Juan', 'Javier', 'Daniel', 'José Antonio',
  'Francisco Javier', 'José Luis', 'Carlos', 'Jesús', 'Alejandro', 'Miguel', 'José Manuel', 'Rafael',
  'Pablo', 'Pedro', 'Ángel', 'Sergio', 'Fernando', 'Jorge', 'Luis', 'Alberto', 'Álvaro', 'Adrián',
  'Diego', 'Raúl', 'Iván', 'Rubén', 'Enrique', 'Óscar', 'Ramón', 'Andrés', 'Hugo', 'Mario', 'Marcos',
  'Lucas', 'Martín',
];

const WOMEN = [
  'María Carmen', 'María', 'Carmen', 'Ana María', 'Laura', 'María Pilar', 'Josefa', 'Isabel',
  'María Dolores', 'Lucía', 'Ana', 'Cristina', 'Marta', 'Elena', 'Sara', 'Paula', 'Raquel', 'Rosa María',
  'Pilar', 'Manuela', 'Beatriz', 'Julia', 'Irene', 'Alba', 'Silvia', 'Patricia', 'Nuria', 'Andrea',
  'Sofía', 'Claudia', 'Teresa', 'Mercedes', 'Rocío', 'Sonia', 'Eva', 'Natalia', 'Alicia', 'Inés',
  'Carla', 'Noelia',
];

const SURNAMES = [
  'García', 'Rodríguez', 'González', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez',
  'Martín', 'Jiménez', 'Hernández', 'Ruiz', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Gutiérrez',
  'Alonso', 'Navarro', 'Torres', 'Domínguez', 'Ramos', 'Vázquez', 'Ramírez', 'Gil', 'Serrano', 'Morales',
  'Molina', 'Blanco', 'Suárez', 'Castro', 'Ortega', 'Delgado', 'Ortiz', 'Marín', 'Rubio', 'Núñez',
  'Medina', 'Sanz', 'Castillo', 'Iglesias', 'Cortés', 'Garrido', 'Santos', 'Guerrero', 'Lozano', 'Cano',
  'Prieto', 'Méndez', 'Cruz', 'Flores', 'Herrera', 'Peña', 'León', 'Márquez', 'Cabrera', 'Gallego', 'Calvo',
];

const STREET_TYPES = ['Calle', 'Calle', 'Calle', 'Avenida', 'Plaza', 'Paseo', 'Ronda', 'Camino'];

const STREETS = [
  'Mayor', 'Real', 'de la Constitución', 'Nueva', 'del Sol', 'de la Iglesia', 'San Juan', 'del Carmen',
  'de Cervantes', 'de Goya', 'de Velázquez', 'de la Paz', 'de Alcalá', 'del Mar', 'de los Olivos',
  'de la Estación', 'de Santa Ana', 'del Pilar', 'de Colón', 'de la Libertad', 'de las Flores',
  'de Antonio Machado', 'de Rosalía de Castro', 'de Blas de Lezo', 'del Doctor Fleming', 'de Ramón y Cajal',
];

/** Dominios reservados para pruebas (RFC 2606): un email de prueba nunca llega a nadie */
const EMAIL_DOMAINS = ['example.com', 'example.es', 'example.org'];

export type Sex = 'H' | 'M';

/* ---------- Teléfono ---------- */

export type PhoneKind = 'movil' | 'fijo';

/** Móvil: 6 + 8 cifras o 71-74 + 7 cifras. Fijo: prefijo de la provincia y el resto hasta 9 cifras. */
export function generatePhone(rng: Rng, kind?: PhoneKind, province?: string): string {
  if ((kind ?? (rng() < 0.75 ? 'movil' : 'fijo')) === 'movil') {
    return rng() < 0.85 ? '6' + digits(rng, 8) : '7' + randInt(rng, 1, 4) + digits(rng, 7);
  }
  const p = provinceByCode(province ?? '') ?? pick(rng, PROVINCES);
  const prefix = pick(rng, p.phone);
  // Tras el prefijo no empieza por 0 ni 1
  return prefix + randInt(rng, 2, 9) + digits(rng, 9 - prefix.length - 1);
}

export function formatPhone(phone: string, spaces: boolean, international: boolean): string {
  const body = spaces ? `${phone.slice(0, 3)} ${phone.slice(3, 6)} ${phone.slice(6)}` : phone;
  return international ? (spaces ? '+34 ' : '+34') + body : body;
}

/* ---------- Dirección ---------- */

export interface Address {
  street: string;
  postalCode: string;
  city: string;
  province: string;
}

export function generateAddress(rng: Rng, province?: string): Address {
  const p: Province = provinceByCode(province ?? '') ?? pick(rng, PROVINCES);
  const floor = rng() < 0.7 ? `, ${randInt(rng, 1, 8)}º ${pick(rng, ['A', 'B', 'C', 'D', 'Izda.', 'Dcha.'])}` : '';
  return {
    street: `${pick(rng, STREET_TYPES)} ${pick(rng, STREETS)}, ${randInt(rng, 1, 180)}${floor}`,
    // Códigos postales de la capital: PP001 … PP050
    postalCode: p.code + '0' + String(randInt(rng, 1, 50)).padStart(2, '0'),
    city: p.capital,
    province: p.name,
  };
}

/* ---------- Persona ---------- */

export const AGE_RANGES = [
  { id: 'adulto', label: 'Adulto (18-65)', min: 18, max: 65 },
  { id: 'mayor', label: 'Mayor (66-95)', min: 66, max: 95 },
  { id: 'menor', label: 'Menor (0-17)', min: 0, max: 17 },
  { id: 'todas', label: 'Cualquiera (0-95)', min: 0, max: 95 },
] as const;

export type AgeRange = (typeof AGE_RANGES)[number]['id'];

/** Fecha de nacimiento con edad entre min y max años (cumplidos hoy) */
export function birthDate(rng: Rng, minAge: number, maxAge: number, now = new Date()): Date {
  const latest = new Date(now.getFullYear() - minAge, now.getMonth(), now.getDate());
  const earliest = new Date(now.getFullYear() - maxAge - 1, now.getMonth(), now.getDate() + 1);
  const days = Math.round((latest.getTime() - earliest.getTime()) / 86_400_000);
  const d = new Date(earliest);
  d.setDate(d.getDate() + randInt(rng, 0, days));
  return d;
}

export const formatDate = (d: Date): string =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/** Quita tildes y espacios para el email */
const slug = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ñ/g, 'n')
    .replace(/[^a-z]+/g, '');

export interface Person {
  name: string;
  surname1: string;
  surname2: string;
  sex: Sex;
  birthDate: string;
  document: string;
  email: string;
  phone: string;
  address: Address;
  nss: string;
  iban: string;
}

export interface PersonOptions {
  sex?: Sex;
  age?: AgeRange;
  document?: 'dni' | 'nie';
  province?: string;
}

export function generatePerson(rng: Rng, opts: PersonOptions = {}, now = new Date()): Person {
  const sex = opts.sex ?? (rng() < 0.5 ? 'H' : 'M');
  const name = pick(rng, sex === 'H' ? MEN : WOMEN);
  const surname1 = pick(rng, SURNAMES);
  const surname2 = pick(rng, SURNAMES);
  const range = AGE_RANGES.find((r) => r.id === (opts.age ?? 'adulto'))!;
  const province = opts.province || pick(rng, PROVINCES).code;
  const user =
    pick(rng, [
      `${slug(name)}.${slug(surname1)}`,
      `${slug(name)[0]}${slug(surname1)}${slug(surname2)[0]}`,
      `${slug(name)}${slug(surname1)}`,
    ]) + (rng() < 0.5 ? randInt(rng, 1, 99) : '');
  return {
    name,
    surname1,
    surname2,
    sex,
    birthDate: formatDate(birthDate(rng, range.min, range.max, now)),
    document: (opts.document ?? (rng() < 0.9 ? 'dni' : 'nie')) === 'dni' ? generateDni(rng) : generateNie(rng),
    email: `${user}@${pick(rng, EMAIL_DOMAINS)}`,
    phone: generatePhone(rng, 'movil'),
    address: generateAddress(rng, province),
    nss: generateNss(rng, province),
    iban: generateIban(rng),
  };
}
