import { ChangeDetectionStrategy, Component } from '@angular/core';
import { DialogService } from '../../services/dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class ConfirmDialogComponent {
  constructor(public dialogService: DialogService) {}

  onEscape(): void {
    this.dialogService.activeConfirm()?.resolve(false);
  }
}
