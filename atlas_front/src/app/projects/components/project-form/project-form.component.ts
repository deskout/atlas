import { ChangeDetectionStrategy, Component, OnInit, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { errorMessage } from '../../../@core/utils/http-error';
import { PROJECT_STATUS_LABELS, Project, ProjectStatus } from '../../model/project';
import { ProjectsService } from '../../service/projects.service';

@Component({
  selector: 'app-project-form',
  imports: [FormsModule, IconComponent],
  templateUrl: './project-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class ProjectFormComponent implements OnInit {
  project = input<Project | null>(null);
  saved = output<Project>();
  closed = output<void>();
  deleted = output<Project>();

  statuses = Object.entries(PROJECT_STATUS_LABELS) as [ProjectStatus, string][];

  code = signal('');
  name = signal('');
  status = signal<ProjectStatus>('ACTIVE');
  startDate = signal('');
  endDate = signal('');
  description = signal('');

  submitting = signal(false);
  error = signal('');

  constructor(private service: ProjectsService) {}

  ngOnInit(): void {
    const p = this.project();
    if (p) {
      this.code.set(p.code);
      this.name.set(p.name);
      this.status.set(p.status);
      this.startDate.set(p.startDate ?? '');
      this.endDate.set(p.endDate ?? '');
      this.description.set(p.description);
    }
  }

  submit(): void {
    if (!this.code().trim() || !this.name().trim() || this.submitting()) {
      return;
    }
    const data: Project = {
      code: this.code().trim().toUpperCase(),
      name: this.name().trim(),
      status: this.status(),
      startDate: this.startDate() || null,
      endDate: this.endDate() || null,
      description: this.description(),
    };
    const existing = this.project();
    this.submitting.set(true);
    this.error.set('');
    (existing ? this.service.update(existing.id!, data) : this.service.create(data)).subscribe({
      next: (p) => this.saved.emit(p),
      error: (err) => {
        this.submitting.set(false);
        this.error.set(errorMessage(err, 'No se ha podido guardar.'));
      },
    });
  }
}
