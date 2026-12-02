/**
 * Provincias con su código INE (el de los códigos postales, el NSS y los CIF), su capital y
 * sus prefijos de teléfono fijo.
 */
export interface Province {
  code: string;
  name: string;
  capital: string;
  phone: string[];
}

export const PROVINCES: Province[] = [
  { code: '01', name: 'Álava', capital: 'Vitoria-Gasteiz', phone: ['945'] },
  { code: '02', name: 'Albacete', capital: 'Albacete', phone: ['967'] },
  { code: '03', name: 'Alicante', capital: 'Alicante', phone: ['965', '966'] },
  { code: '04', name: 'Almería', capital: 'Almería', phone: ['950'] },
  { code: '05', name: 'Ávila', capital: 'Ávila', phone: ['920'] },
  { code: '06', name: 'Badajoz', capital: 'Badajoz', phone: ['924'] },
  { code: '07', name: 'Illes Balears', capital: 'Palma', phone: ['971'] },
  { code: '08', name: 'Barcelona', capital: 'Barcelona', phone: ['93'] },
  { code: '09', name: 'Burgos', capital: 'Burgos', phone: ['947'] },
  { code: '10', name: 'Cáceres', capital: 'Cáceres', phone: ['927'] },
  { code: '11', name: 'Cádiz', capital: 'Cádiz', phone: ['956'] },
  { code: '12', name: 'Castellón', capital: 'Castellón de la Plana', phone: ['964'] },
  { code: '13', name: 'Ciudad Real', capital: 'Ciudad Real', phone: ['926'] },
  { code: '14', name: 'Córdoba', capital: 'Córdoba', phone: ['957'] },
  { code: '15', name: 'A Coruña', capital: 'A Coruña', phone: ['981'] },
  { code: '16', name: 'Cuenca', capital: 'Cuenca', phone: ['969'] },
  { code: '17', name: 'Girona', capital: 'Girona', phone: ['972'] },
  { code: '18', name: 'Granada', capital: 'Granada', phone: ['958'] },
  { code: '19', name: 'Guadalajara', capital: 'Guadalajara', phone: ['949'] },
  { code: '20', name: 'Gipuzkoa', capital: 'Donostia-San Sebastián', phone: ['943'] },
  { code: '21', name: 'Huelva', capital: 'Huelva', phone: ['959'] },
  { code: '22', name: 'Huesca', capital: 'Huesca', phone: ['974'] },
  { code: '23', name: 'Jaén', capital: 'Jaén', phone: ['953'] },
  { code: '24', name: 'León', capital: 'León', phone: ['987'] },
  { code: '25', name: 'Lleida', capital: 'Lleida', phone: ['973'] },
  { code: '26', name: 'La Rioja', capital: 'Logroño', phone: ['941'] },
  { code: '27', name: 'Lugo', capital: 'Lugo', phone: ['982'] },
  { code: '28', name: 'Madrid', capital: 'Madrid', phone: ['91'] },
  { code: '29', name: 'Málaga', capital: 'Málaga', phone: ['952'] },
  { code: '30', name: 'Murcia', capital: 'Murcia', phone: ['968'] },
  { code: '31', name: 'Navarra', capital: 'Pamplona', phone: ['948'] },
  { code: '32', name: 'Ourense', capital: 'Ourense', phone: ['988'] },
  { code: '33', name: 'Asturias', capital: 'Oviedo', phone: ['985'] },
  { code: '34', name: 'Palencia', capital: 'Palencia', phone: ['979'] },
  { code: '35', name: 'Las Palmas', capital: 'Las Palmas de Gran Canaria', phone: ['928'] },
  { code: '36', name: 'Pontevedra', capital: 'Pontevedra', phone: ['986'] },
  { code: '37', name: 'Salamanca', capital: 'Salamanca', phone: ['923'] },
  { code: '38', name: 'Santa Cruz de Tenerife', capital: 'Santa Cruz de Tenerife', phone: ['922'] },
  { code: '39', name: 'Cantabria', capital: 'Santander', phone: ['942'] },
  { code: '40', name: 'Segovia', capital: 'Segovia', phone: ['921'] },
  { code: '41', name: 'Sevilla', capital: 'Sevilla', phone: ['954', '955'] },
  { code: '42', name: 'Soria', capital: 'Soria', phone: ['975'] },
  { code: '43', name: 'Tarragona', capital: 'Tarragona', phone: ['977'] },
  { code: '44', name: 'Teruel', capital: 'Teruel', phone: ['978'] },
  { code: '45', name: 'Toledo', capital: 'Toledo', phone: ['925'] },
  { code: '46', name: 'Valencia', capital: 'València', phone: ['96'] },
  { code: '47', name: 'Valladolid', capital: 'Valladolid', phone: ['983'] },
  { code: '48', name: 'Bizkaia', capital: 'Bilbao', phone: ['94'] },
  { code: '49', name: 'Zamora', capital: 'Zamora', phone: ['980'] },
  { code: '50', name: 'Zaragoza', capital: 'Zaragoza', phone: ['976'] },
  { code: '51', name: 'Ceuta', capital: 'Ceuta', phone: ['956'] },
  { code: '52', name: 'Melilla', capital: 'Melilla', phone: ['952'] },
];

export const provinceByCode = (code: string): Province | undefined =>
  PROVINCES.find((p) => p.code === code);
