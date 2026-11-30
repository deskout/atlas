import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { TabsComponent } from '../../../@core/components/tabs/tabs.component';
import { DialogService } from '../../../@core/services/dialog.service';
import { ToastService } from '../../../@core/services/toast.service';
import { fmtDate } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { GOAL_STATUS_LABELS, GoalStatus, LearningGoal, TrainingSuggestion } from '../../model/knowledge';
import { KnowledgeService } from '../../service/knowledge.service';
import { GoalDraft, GoalFormComponent } from '../goal-form/goal-form.component';
import { KNOWLEDGE_TABS } from '../skills-matrix/skills-matrix.component';

const STATUS_CLASS: Record<GoalStatus, string> = {
  INTERESTED: 'warn',
  IN_PROGRESS: 'info',
  DONE: 'ok',
  DISCARDED: '',
};

@Component({
  selector: 'app-training-page',
  imports: [IconComponent, PageHeaderComponent, TabsComponent, GoalFormComponent],
  templateUrl: './training-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrainingPageComponent implements OnInit {
  tabs = KNOWLEDGE_TABS;
  suggestions = signal<TrainingSuggestion[]>([]);
  goals = signal<LearningGoal[]>([]);
  filter = signal<string>('ACTIVE');
  form = signal<{ goal: LearningGoal | null; draft: GoalDraft | null } | undefined>(undefined);

  filters: [string, string][] = [
    ['ACTIVE', 'Activos'],
    ['DONE', 'Completados'],
    ['DISCARDED', 'Descartados'],
    ['', 'Todos'],
  ];
  statusLabels = GOAL_STATUS_LABELS;
  statusClass = STATUS_CLASS;
  fmtDate = fmtDate;

  constructor(
    private service: KnowledgeService,
    private dialogs: DialogService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.suggestions().subscribe((s) => this.suggestions.set(s));
    this.loadGoals();
  }

  loadGoals(): void {
    this.service.goals(this.filter() || null).subscribe((g) => this.goals.set(g));
  }

  setFilter(value: string): void {
    this.filter.set(value);
    this.loadGoals();
  }

  fromSuggestion(s: TrainingSuggestion): void {
    this.form.set({ goal: null, draft: { personId: s.learnerId, skillId: s.skillId, mentorId: s.mentorId } });
  }

  onSaved(goal: LearningGoal): void {
    this.form.set(undefined);
    this.toasts.success(
      goal.levelUpdated
        ? `Objetivo completado: ${goal.personName} pasa a nivel ${goal.targetLevel} en ${goal.skillName}.`
        : 'Objetivo guardado.',
    );
    this.load();
  }

  async remove(goal: LearningGoal): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: '¿Borrar este objetivo?',
      message: `${goal.personName} · ${goal.skillName}. Si ya no aplica, también puedes marcarlo como descartado.`,
      acceptText: 'Borrar',
      danger: true,
    });
    if (ok) {
      this.service.deleteGoal(goal.id!).subscribe({
        next: () => this.load(),
        error: (err) => this.toasts.error(errorMessage(err)),
      });
    }
  }
}
