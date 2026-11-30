import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../@core/components/page-header/page-header.component';
import { SpotlightDirective } from '../@core/directives/spotlight.directive';
import { daysUntil } from '../@core/utils/dates';
import { fmtHours, fmtNumber, shortDate } from '../@core/utils/format';
import { KIND_COLORS, KIND_LABELS } from '../absences/model/absence';
import { PRIORITY_LABELS, taskKey } from '../tasks/model/task';
import { Dashboard } from './model/dashboard';
import { DashboardService } from './service/dashboard.service';

@Component({
  selector: 'app-dashboard',
  imports: [IconComponent, PageHeaderComponent, SpotlightDirective, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  data = signal<Dashboard | null>(null);

  kindLabels = KIND_LABELS;
  kindColors = KIND_COLORS;
  priorityLabels = PRIORITY_LABELS;
  taskKey = taskKey;
  shortDate = shortDate;
  fmtHours = fmtHours;
  fmtNumber = fmtNumber;

  greeting = new Date().getHours() < 14 ? 'Buenos días' : 'Buenas tardes';

  constructor(private dashboardService: DashboardService) {}

  ngOnInit(): void {
    this.dashboardService.get().subscribe((d) => this.data.set(d));
  }

  /** "Vencida hace 2 días", "Vence hoy", "Vence en 3 días" */
  dueText(iso: string): { text: string; late: boolean } {
    const days = daysUntil(iso);
    if (days < 0) {
      return { text: `Vencida hace ${-days} ${days === -1 ? 'día' : 'días'}`, late: true };
    }
    if (days === 0) {
      return { text: 'Vence hoy', late: true };
    }
    return { text: `Vence en ${days} ${days === 1 ? 'día' : 'días'}`, late: false };
  }
}
