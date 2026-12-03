import { ChangeDetectionStrategy, Component, OnInit, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import {
  GOAL_STATUS_LABELS,
  GoalStatus,
  LEVEL_LABELS,
  LearningGoal,
  MentorCandidate,
  Skill,
} from '../../model/knowledge';
import { KnowledgeService } from '../../service/knowledge.service';

export interface GoalDraft {
  personId: number;
  skillId: number;
  mentorId: number | null;
}

/** Objetivo de formación. Propone como mentor a quien más sabe y menos mentorías lleva. */
@Component({
  selector: 'app-goal-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './goal-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class GoalFormComponent implements OnInit {
  goal = input<LearningGoal | null>(null);
  draft = input<GoalDraft | null>(null);
  saved = output<LearningGoal>();
  closed = output<void>();

  statuses = Object.entries(GOAL_STATUS_LABELS) as [GoalStatus, string][];
  levels = Object.entries(LEVEL_LABELS).map(([k, v]) => ({ value: Number(k), label: v }));
  levelLabels = LEVEL_LABELS;

  people = signal<Person[]>([]);
  /** Los superiores no salen en Conocimiento (salvo que el objetivo ya fuera suyo) */
  selectablePeople = computed(() => this.people().filter((p) => !p.superior || p.id === this.person()));
  skills = signal<Skill[]>([]);
  mentors = signal<MentorCandidate[]>([]);
  currentLevel = signal(0);

  person = signal<number | null>(null);
  skill = signal<number | null>(null);
  mentor = signal<number | null>(null);
  target = signal(3);
  status = signal<GoalStatus>('INTERESTED');
  dueDate = signal('');
  notes = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(
    private service: KnowledgeService,
    peopleService: PeopleService,
  ) {
    peopleService.getAll().subscribe((p) => this.people.set(p));
    service.skills().subscribe((s) => this.skills.set(s));
  }

  ngOnInit(): void {
    const g = this.goal();
    const d = this.draft();
    if (g) {
      this.person.set(g.personId);
      this.skill.set(g.skillId);
      this.mentor.set(g.mentorId);
      this.target.set(g.targetLevel);
      this.status.set(g.status);
      this.dueDate.set(g.dueDate ?? '');
      this.notes.set(g.notes);
      this.loadMentors(false);
    } else if (d) {
      this.person.set(d.personId);
      this.skill.set(d.skillId);
      this.mentor.set(d.mentorId);
      this.loadMentors(false);
    }
  }

  /** Al cambiar persona o skill se recalculan los candidatos (y, si se pide, se propone el primero) */
  loadMentors(suggest = true): void {
    const [pid, sid] = [this.person(), this.skill()];
    if (!sid) {
      this.mentors.set([]);
      return;
    }
    this.service.mentors(sid, pid).subscribe((m) => {
      this.mentors.set(m);
      if (suggest) {
        this.mentor.set(m[0]?.personId ?? null);
      }
    });
    this.service.matrix().subscribe((matrix) => {
      const lvl = matrix.levels.find((l) => l.personId === pid && l.skillId === sid)?.level ?? 0;
      this.currentLevel.set(lvl);
      if (!this.goal() && this.target() <= lvl) {
        this.target.set(Math.min(5, lvl + 1));
      }
    });
  }

  /** El mentor guardado puede no dominar ya la skill: se enseña igualmente */
  mentorMissing(): boolean {
    const m = this.mentor();
    return !!m && !this.mentors().some((c) => c.personId === m);
  }

  mentorName(id: number): string {
    return this.people().find((p) => p.id === id)?.name ?? 'Otra persona';
  }

  submit(): void {
    const [pid, sid] = [this.person(), this.skill()];
    if (!pid || !sid || this.submitting()) {
      return;
    }
    const data: LearningGoal = {
      personId: pid,
      skillId: sid,
      mentorId: this.mentor(),
      targetLevel: Number(this.target()),
      status: this.status(),
      dueDate: this.dueDate() || null,
      notes: this.notes(),
    };
    const existing = this.goal();
    this.submitting.set(true);
    (existing ? this.service.updateGoal(existing.id!, data) : this.service.createGoal(data)).subscribe({
      next: (g) => this.saved.emit(g),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
