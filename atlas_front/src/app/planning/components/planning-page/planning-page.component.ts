import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { addDaysIso, todayIso } from '../../../@core/utils/dates';
import { fmtDate, fmtNumber, isoWeek, loadColor, mondayOf, shortDate } from '../../../@core/utils/format';
import { Plan, PlanCell, PlanRow } from '../../model/plan';
import { PlanningService } from '../../service/planning.service';

/** Carga semanal: horas pendientes asignadas frente a capacidad real, por persona */
@Component({
  selector: 'app-planning-page',
  imports: [FormsModule, IconComponent, PageHeaderComponent],
  templateUrl: './planning-page.component.html',
  styleUrl: './planning-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanningPageComponent implements OnInit {
  from = signal(mondayOf(todayIso()));
  weeks = signal(6);
  plan = signal<Plan | null>(null);
  detail = signal<{ row: PlanRow; cell: PlanCell; label: string } | null>(null);

  fmtNumber = fmtNumber;
  loadColor = loadColor;
  weekOptions = [4, 6, 8, 12];

  columns = computed(() => {
    const p = this.plan();
    if (!p) {
      return [];
    }
    return [
      ...p.weeks.map((w) => ({ key: w, title: `Sem ${isoWeek(w)}`, sub: shortDate(w) })),
      { key: 'LATER', title: 'Más adelante', sub: '' },
      { key: 'NO_DATE', title: 'Sin fecha', sub: 'límite' },
    ];
  });

  range = computed(() => `${fmtDate(this.from())} – ${fmtDate(addDaysIso(this.from(), this.weeks() * 7 - 1))}`);

  constructor(private service: PlanningService) {}

  ngOnInit(): void {
    this.load();
  }

  move(weeks: number): void {
    this.from.set(addDaysIso(this.from(), weeks * 7));
    this.load();
  }

  today(): void {
    this.from.set(mondayOf(todayIso()));
    this.load();
  }

  load(): void {
    this.service.get(this.from(), this.weeks()).subscribe((p) => this.plan.set(p));
  }

  isWeek(cell: PlanCell): boolean {
    return cell.key !== 'LATER' && cell.key !== 'NO_DATE';
  }

  /** Color de la celda: por ocupación, o rojo si hay trabajo y no hay capacidad */
  color(row: PlanRow, cell: PlanCell): string | null {
    if (!this.isWeek(cell) || row.personId === null) {
      return null;
    }
    if (cell.occupancy === null) {
      return cell.assigned > 0 ? 'var(--color-danger)' : null;
    }
    return loadColor(cell.occupancy);
  }

  open(row: PlanRow, cell: PlanCell, index: number): void {
    if (cell.tasks.length) {
      const col = this.columns()[index];
      this.detail.set({ row, cell, label: `${col.title} ${col.sub}`.trim() });
    }
  }
}
