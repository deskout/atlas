import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IconComponent } from '../../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../../@core/components/page-header/page-header.component';
import { ToastService } from '../../../../@core/services/toast.service';
import {
  ALL_KINDS,
  CATEGORIES,
  Category,
  Kind,
  OptionDef,
  Opts,
  Row,
  categoryOf,
  choicesOf,
  effectiveOpts,
} from '../../model/kinds';
import { validate } from '../../model/validate';

const MAX_COUNT = 100;
const PATH = '/herramientas/datos-prueba';

/**
 * Datos de prueba: genera datos con su control correcto, por categorías y tipos, y valida los
 * que se peguen. No guarda nada: se genera todo en el navegador. El tipo abierto va en
 * ?tipo=… para poder enlazarlo.
 */
@Component({
  selector: 'app-test-data-page',
  imports: [IconComponent, PageHeaderComponent],
  templateUrl: './test-data-page.component.html',
  styleUrl: './test-data-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestDataPageComponent {
  /** ?tipo=iban (solo para abrir directamente un tipo) */
  tipo = input<string>();

  private toasts = inject(ToastService);
  private location = inject(Location);

  readonly categories = CATEGORIES;

  /** El elegido en esta visita; si no hay, el del enlace; si no, el primero */
  private picked = signal<Kind | null>(null);
  kind = computed(() => this.picked() ?? ALL_KINDS.find((k) => k.id === this.tipo()) ?? ALL_KINDS[0]);
  category = computed(() => categoryOf(this.kind()));

  /** Último tipo abierto de cada categoría, para volver a él al cambiar de categoría */
  private lastInCategory = new Map<string, Kind>();

  /** Opciones elegidas de cada tipo (se conservan al cambiar de tipo) */
  private chosen = signal<Record<string, Opts>>({});
  opts = computed(() => effectiveOpts(this.kind(), this.chosen()[this.kind().id] ?? {}));

  count = signal(10);

  /** Se incrementa con «Generar otros» para repetir con las mismas opciones */
  private round = signal(0);

  rows = computed<Row[]>(() => {
    this.round();
    const kind = this.kind();
    const opts = this.opts();
    return Array.from({ length: this.count() }, () => kind.generate(Math.random, opts));
  });

  columns = computed(() => this.rows()[0]?.fields ?? []);

  validation = signal('');
  result = computed(() => validate(this.validation()));

  selectCategory(category: Category): void {
    this.selectKind(this.lastInCategory.get(category.id) ?? category.kinds[0]);
  }

  selectKind(kind: Kind): void {
    this.picked.set(kind);
    this.lastInCategory.set(categoryOf(kind).id, kind);
    // Sin navegar: cambia la URL para poder enlazar el tipo, sin la transición de página
    this.location.replaceState(PATH, `tipo=${kind.id}`);
  }

  choices(def: OptionDef) {
    return choicesOf(def, this.opts());
  }

  setOpt(key: string, value: string | boolean): void {
    const id = this.kind().id;
    this.chosen.update((all) => ({ ...all, [id]: { ...all[id], [key]: value } }));
  }

  regenerate(): void {
    this.round.update((r) => r + 1);
  }

  setCount(value: string): void {
    const n = Math.round(Number(value));
    this.count.set(Number.isFinite(n) ? Math.min(MAX_COUNT, Math.max(1, n)) : 1);
  }

  async copy(value: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.toasts.success(`${label} copiado.`);
    } catch {
      this.toasts.error('No se ha podido copiar al portapapeles.');
    }
  }

  /**
   * Una línea por fila con los campos separados por tabulador, para pegar en columnas de una
   * hoja de cálculo. En las tablas va con la cabecera.
   */
  copyAll(): void {
    const lines = this.rows().map((r) => r.fields.map((f) => f.value).join('\t'));
    if (this.kind().table) lines.unshift(this.columns().map((c) => c.label).join('\t'));
    const n = this.rows().length;
    this.copy(lines.join('\n'), n === 1 ? '1 resultado' : `${n} resultados`);
  }

  copyJson(): void {
    const objects = this.rows().map((r) => Object.fromEntries(r.fields.map((f) => [f.key, f.value])));
    this.copy(JSON.stringify(objects, null, 2), 'JSON');
  }
}
