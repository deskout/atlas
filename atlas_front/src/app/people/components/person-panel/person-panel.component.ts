import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { addDaysIso, todayIso } from '../../../@core/utils/dates';
import { fmtDate, fmtHours, join } from '../../../@core/utils/format';
import { Absence, ABSENCE_STATUS_LABELS, KIND_LABELS, carryOverYear } from '../../../absences/model/absence';
import { AbsencesService } from '../../../absences/service/absences.service';
import { LEVEL_LABELS } from '../../../knowledge/model/knowledge';
import { KnowledgeService } from '../../../knowledge/service/knowledge.service';
import { MOODS, OneOnOne } from '../../../one-on-ones/model/one-on-one';
import { RemindersService } from '../../../reminders/service/reminders.service';
import { OneOnOnesService } from '../../../one-on-ones/service/one-on-ones.service';
import { PRIORITY_LABELS, TASK_STATUS_LABELS, Task, taskKey } from '../../../tasks/model/task';
import { TasksService } from '../../../tasks/service/tasks.service';
import { Person } from '../../model/person';

interface Detail {
  tasks: Task[];
  absences: Absence[];
  skills: { name: string; level: number }[];
  lastOneOnOne: OneOnOne | null;
}

/** Ficha lateral de una persona: trabajo actual, ausencias, conocimiento y último 1:1 (las de grupos, solo sus datos). */
@Component({
  selector: 'app-person-panel',
  imports: [IconComponent, RouterLink],
  templateUrl: './person-panel.component.html',
  styleUrl: './person-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class PersonPanelComponent {
  person = input.required<Person>();
  closed = output<void>();
  edit = output<Person>();

  detail = signal<Detail | null>(null);

  statusLabels = TASK_STATUS_LABELS;
  priorityLabels = PRIORITY_LABELS;
  kindLabels = KIND_LABELS;
  absenceStatusLabels = ABSENCE_STATUS_LABELS;
  levelLabels = LEVEL_LABELS;
  moods = MOODS;
  taskKey = taskKey;
  fmtDate = fmtDate;
  carryOverYear = carryOverYear;
  year = new Date().getFullYear();
  fmtHours = fmtHours;
  join = join;

  constructor(
    tasksService: TasksService,
    absencesService: AbsencesService,
    knowledgeService: KnowledgeService,
    oneOnOnesService: OneOnOnesService,
    private reminders: RemindersService,
  ) {
    effect(() => {
      const person = this.person();
      const id = person.id!;
      this.detail.set(null);
      if (person.groupId !== null) {
        // Personas de grupos informativos: sin trabajo, ausencias, skills ni 1:1
        return;
      }
      const today = todayIso();
      forkJoin({
        tasks: tasksService.getAll({ assigneeId: id, onlyOpen: true }),
        absences: absencesService.getBetween(today, addDaysIso(today, 365)),
        matrix: knowledgeService.matrix(),
        oneOnOnes: oneOnOnesService.getByPerson(id),
      }).subscribe(({ tasks, absences, matrix, oneOnOnes }) => {
        const names = new Map(matrix.skills.map((s) => [s.id, s.name]));
        this.detail.set({
          tasks,
          absences: absences.filter((a) => a.personId === id && a.status !== 'REJECTED'),
          skills: matrix.levels
            .filter((l) => l.personId === id)
            .map((l) => ({ name: names.get(l.skillId) ?? '', level: l.level }))
            .sort((a, b) => b.level - a.level),
          lastOneOnOne: oneOnOnes.find((o) => !o.evaluation) ?? null,
        });
      });
    });
  }

  /** Recordatorio enlazado a esta persona */
  remind(p: Person): void {
    this.reminders.openNew({ personId: p.id, linkLabel: p.name });
  }
}
