import { HttpErrorResponse } from '@angular/common/http';

/** Mensaje legible de un error del backend (que ya viene en castellano). */
export function errorMessage(error: unknown, fallback = 'Algo ha fallado.'): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No se puede conectar con el servidor.';
    }
    return error.error?.message ?? fallback;
  }
  return fallback;
}
