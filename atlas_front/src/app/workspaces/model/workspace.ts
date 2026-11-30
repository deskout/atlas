/** Un espacio de trabajo: todos los datos de Atlas de un cliente (banca, seguros…) */
export interface Workspace {
  id: number;
  name: string;
  dbName: string;
  brainFolder: string;
  /** El abierto ahora */
  current: boolean;
  /** Usa la BD principal (la de los festivos): no se puede borrar */
  main: boolean;
  createdAt: string;
  lastOpenedAt: string | null;
}
