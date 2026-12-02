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
];
