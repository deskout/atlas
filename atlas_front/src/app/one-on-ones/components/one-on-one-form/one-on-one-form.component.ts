import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { todayIso } from '../../../@core/utils/dates';
import { fmtDate } from '../../../@core/utils/format';
import { errorMessage } from '../../../@core/utils/http-error';
import { Person } from '../../../people/model/person';
import { PeopleService } from '../../../people/service/people.service';
import { ASSESSMENT, AssessmentKey, MOODS, OneOnOne } from '../../model/one-on-one';
import { OneOnOnesService } from '../../service/one-on-ones.service';

/** Diálogo de un 1:1. Enseña los acuerdos del anterior para repasarlos. */
@Component({
  selector: 'app-one-on-one-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './one-on-one-form.component.html',
  styles: '.mood-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class OneOnOneFormComponent implements OnInit {
  item = input<OneOnOne | null>(null);
  personId = input<number | null>(null);
  saved = output<OneOnOne>();
  closed = output<void>();

  assessmentFields = ASSESSMENT;
  moods = Object.entries(MOODS).map(([k, v]) => ({ value: Number(k), ...v }));
  people = signal<Person[]>([]);

  person = signal<number | null>(null);
  day = signal(todayIso());
  evaluation = signal(false);
  mood = signal<number | null>(null);
  topics = signal('');
  agreements = signal('');
  assessment = signal<Record<AssessmentKey, string>>(emptyAssessment());
  privateNotes = signal('');
  previous = signal<OneOnOne | null | undefined>(undefined);

  submitting = signal(false);
  error = signal('');
  fmtDate = fmtDate;

  constructor(
    private service: OneOnOnesService,
    peopleService: PeopleService,
  ) {
    peopleService.getAll().subscribe((p) => this.people.set(p));
  }

  ngOnInit(): void {
    const o = this.item();
    if (o) {
      this.person.set(o.personId);
      this.day.set(o.day);
      this.evaluation.set(o.evaluation);
      this.mood.set(o.mood);
      this.topics.set(o.topics);
      this.agreements.set(o.agreements);
      this.assessment.set({
        quality: o.quality ?? '',
        efficiency: o.efficiency ?? '',
        deadlines: o.deadlines ?? '',
        improvements: o.improvements ?? '',
        strengths: o.strengths ?? '',
      });
      this.privateNotes.set(o.privateNotes);
    } else {
      this.person.set(this.personId());
    }
    this.loadPrevious();
  }

  setAssessment(key: AssessmentKey, value: string): void {
    this.assessment.update((a) => ({ ...a, [key]: value }));
  }

  loadPrevious(): void {
    const pid = this.person();
    if (!pid || !this.day()) {
      this.previous.set(undefined);
      return;
    }
    this.service.previous(pid, this.day(), this.item()?.id).subscribe((p) => this.previous.set(p));
  }

  submit(): void {
    const pid = this.person();
    if (!pid || !this.day() || this.submitting()) {
      return;
    }
    const data: OneOnOne = {
      personId: pid,
      day: this.day(),
      evaluation: this.evaluation(),
      mood: this.mood(),
      topics: this.topics(),
      agreements: this.agreements(),
      ...this.assessment(),
      privateNotes: this.privateNotes(),
    };
    const existing = this.item();
    this.submitting.set(true);
    this.error.set('');
    (existing ? this.service.update(existing.id!, data) : this.service.create(data)).subscribe({
      next: (o) => this.saved.emit(o),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}

function emptyAssessment(): Record<AssessmentKey, string> {
  return { quality: '', efficiency: '', deadlines: '', improvements: '', strengths: '' };
}
