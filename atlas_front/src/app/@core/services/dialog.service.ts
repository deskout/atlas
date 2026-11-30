import { Injectable, signal } from '@angular/core';

export interface ConfirmDialogData {
  title: string;
  message: string;
  acceptText?: string;
  cancelText?: string;
  /** Pinta el botón de aceptar en rojo (borrados) */
  danger?: boolean;
}

interface ActiveConfirm extends ConfirmDialogData {
  resolve: (result: boolean) => void;
}

/**
 * Sustituye a window.confirm() por un pop-up propio de la app. ConfirmDialogComponent
 * (montado una única vez en el shell) lee el estado de aquí y se muestra solo.
 */
@Injectable({ providedIn: 'root' })
export class DialogService {
  activeConfirm = signal<ActiveConfirm | null>(null);

  confirm(data: ConfirmDialogData): Promise<boolean> {
    return new Promise((resolve) => {
      this.activeConfirm.set({
        ...data,
        resolve: (result: boolean) => {
          this.activeConfirm.set(null);
          resolve(result);
        },
      });
    });
  }
}
