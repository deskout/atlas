import { IconName } from '../@core/components/icon/icons';

/** Una herramienta del portal. Para añadir otra: su entrada aquí y su ruta bajo /herramientas. */
export interface Tool {
  path: string;
  name: string;
  description: string;
  icon: IconName;
  /** Color de la tarjeta (CSS) */
  color: string;
}

export const TOOLS: Tool[] = [
  {
    path: '/herramientas/diagramas',
    name: 'Diagramas',
    description:
      'Diagramas de flujo: rectángulos, elipses, flechas y líneas continuas o discontinuas que se enganchan a las figuras.',
    icon: 'workflow',
    color: '#fb7185',
  },
  {
    path: '/herramientas/datos-prueba',
    name: 'Datos de prueba',
    description:
      'Documentos, datos bancarios, personas, matrículas, catastro, CUPS y códigos con su control correcto, y un validador que detecta el tipo.',
    icon: 'idCard',
    color: '#38bdf8',
  },
];
