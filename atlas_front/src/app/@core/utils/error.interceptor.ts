import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { errorMessage } from './http-error';

/**
 * Los errores de carga (GET) se avisan con un toast; los de guardado los enseña cada formulario.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toasts = inject(ToastService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (req.method === 'GET' && error instanceof HttpErrorResponse) {
        toasts.error(errorMessage(error, 'No se han podido cargar los datos.'));
      }
      return throwError(() => error);
    }),
  );
};
