import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';

export interface NameDialogConfig {
  title: string;
  name: string;
  /** Carpeta inicial; si "folders" es null no se puede elegir */
  folder: string;
  folders: string[] | null;
  acceptText: string;
  submit: (name: string, folder: string) => Observable<unknown>;
}

/** Pide un nombre (y opcionalmente una carpeta): nota nueva, carpeta nueva, renombrar, mover. */
@Component({
  selector: 'app-name-dialog',
  imports: [FormsModule, IconComponent],
  template: `
    <div class="dialog-overlay" (click)="closed.emit()">
      <form
        class="dialog-box dialog-small form"
        role="dialog"
        aria-modal="true"
        (click)="$event.stopPropagation()"
        (keydown.escape)="closed.emit()"
        (ngSubmit)="submit()"
      >
        <div class="form-head">
          <h2 class="dialog-title">{{ config().title }}</h2>
          <button
            class="btn btn-ghost btn-sm btn-icon"
            type="button"
            aria-label="Cerrar"
            (click)="closed.emit()"
          >
            <app-icon name="x" [size]="18" />
          </button>
        </div>

        <div class="field">
          <label for="bn-name">Nombre</label>
          <input
            #nameInput
            id="bn-name"
            class="input"
            name="name"
            maxlength="120"
            required
            autocomplete="off"
            [ngModel]="name()"
            (ngModelChange)="name.set($event); error.set('')"
          />
        </div>

        @if (config().folders; as folders) {
          <div class="field">
            <label for="bn-folder">Carpeta</label>
            <select
              id="bn-folder"
              class="input"
              name="folder"
              [ngModel]="folder()"
              (ngModelChange)="folder.set($event)"
            >
              @for (f of folders; track f) {
                <option [value]="f">{{ f || '(raíz)' }}</option>
              }
            </select>
          </div>
        }

        @if (error()) {
          <p class="error"><app-icon name="alert" [size]="14" /> {{ error() }}</p>
        }

        <div class="dialog-actions">
          <button class="btn btn-ghost" type="button" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" type="submit" [disabled]="busy() || !name().trim()">
            {{ config().acceptText }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: `
    .field {
      margin-bottom: 14px;
    }

    .error {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: -4px 0 14px;
      font-size: 13.5px;
      color: var(--color-danger);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NameDialogComponent implements AfterViewInit {
  config = input.required<NameDialogConfig>();
  closed = output<void>();
  done = output<unknown>();

  name = signal('');
  folder = signal('');
  busy = signal(false);
  error = signal('');

  private nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');

  ngAfterViewInit(): void {
    this.name.set(this.config().name);
    this.folder.set(this.config().folder);
    setTimeout(() => this.nameInput().nativeElement.select());
  }

  submit(): void {
    if (this.busy() || !this.name().trim()) {
      return;
    }
    this.busy.set(true);
    this.config()
      .submit(this.name().trim(), this.folder())
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.done.emit(result);
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(errorMessage(err));
        },
      });
  }
}
