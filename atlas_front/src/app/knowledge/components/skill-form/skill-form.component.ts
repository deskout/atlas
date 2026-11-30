import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { Skill } from '../../model/knowledge';
import { KnowledgeService } from '../../service/knowledge.service';

@Component({
  selector: 'app-skill-form',
  imports: [FormsModule, IconComponent],
  template: `
    <div class="dialog-overlay" (click)="closed.emit()">
      <form class="dialog-box dialog-small form" role="dialog" aria-modal="true"
        (click)="$event.stopPropagation()" (ngSubmit)="submit()">
        <div class="form-head">
          <h2 class="dialog-title">{{ skill() ? 'Editar skill' : 'Nueva skill' }}</h2>
          <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Cerrar" (click)="closed.emit()">
            <app-icon name="x" [size]="18" />
          </button>
        </div>
        <div class="field">
          <label for="s-name">Nombre</label>
          <input id="s-name" class="input" name="name" maxlength="80" required autocomplete="off"
            [ngModel]="name()" (ngModelChange)="name.set($event)" />
        </div>
        <div class="field">
          <label for="s-cat">Categoría <span class="optional">(opcional)</span></label>
          <input id="s-cat" class="input" name="category" list="s-cats" placeholder="Backend, Frontend, Infra, Dominio…"
            [ngModel]="category()" (ngModelChange)="category.set($event)" />
          <datalist id="s-cats">
            @for (c of categories(); track c) {
              <option [value]="c"></option>
            }
          </datalist>
        </div>
        @if (error()) {
          <p class="form-error"><app-icon name="alert" [size]="15" /> {{ error() }}</p>
        }
        <div class="dialog-actions">
          @if (skill()) {
            <button type="button" class="btn btn-ghost danger-text" (click)="deleted.emit(skill()!)">
              <app-icon name="trash" [size]="15" /> Borrar
            </button>
            <span style="flex: 1"></span>
          }
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button type="submit" class="btn btn-primary" [disabled]="!name().trim() || submitting()">Guardar</button>
        </div>
      </form>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class SkillFormComponent implements OnInit {
  skill = input<Skill | null>(null);
  categories = input<string[]>([]);
  saved = output<void>();
  closed = output<void>();
  deleted = output<Skill>();

  name = signal('');
  category = signal('');
  submitting = signal(false);
  error = signal('');

  constructor(private service: KnowledgeService) {}

  ngOnInit(): void {
    this.name.set(this.skill()?.name ?? '');
    this.category.set(this.skill()?.category ?? '');
  }

  submit(): void {
    if (!this.name().trim() || this.submitting()) {
      return;
    }
    const data: Skill = { name: this.name().trim(), category: this.category().trim() || null };
    const existing = this.skill();
    this.submitting.set(true);
    (existing ? this.service.updateSkill(existing.id!, data) : this.service.createSkill(data)).subscribe({
      next: () => this.saved.emit(),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
