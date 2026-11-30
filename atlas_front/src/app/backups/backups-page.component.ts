import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { IconComponent } from '../@core/components/icon/icon.component';
import { PageHeaderComponent } from '../@core/components/page-header/page-header.component';
import { ToastService } from '../@core/services/toast.service';
import { relativeDate } from '../@core/utils/dates';
import { errorMessage } from '../@core/utils/http-error';
import { BackupStatus } from './model/backup';
import { BackupsService } from './service/backups.service';

@Component({
  selector: 'app-backups-page',
  imports: [IconComponent, PageHeaderComponent],
  templateUrl: './backups-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackupsPageComponent implements OnInit {
  status = signal<BackupStatus | null>(null);
  running = signal(false);
  relativeDate = relativeDate;

  constructor(
    private service: BackupsService,
    private toasts: ToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.service.status().subscribe((s) => this.status.set(s));
  }

  run(): void {
    this.running.set(true);
    this.service.run().subscribe({
      next: (f) => {
        this.running.set(false);
        this.toasts.success(`Backup guardado: ${f.name}`);
        this.load();
      },
      error: (err) => {
        this.running.set(false);
        this.toasts.error(errorMessage(err));
        this.load();
      },
    });
  }

  size(bytes: number): string {
    return bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  localTime(iso: string): string {
    return new Date(iso).toLocaleString('es');
  }
}
