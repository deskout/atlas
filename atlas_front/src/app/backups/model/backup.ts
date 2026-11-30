export interface BackupFile {
  name: string;
  size: number;
  createdAt: string;
}

export interface BackupStatus {
  /** Versión de pg_dump, o null si no está disponible */
  pgDump: string | null;
  everyHours: number;
  keep: number;
  files: BackupFile[];
  lastError: string | null;
  lastErrorAt: string | null;
  running: boolean;
}
