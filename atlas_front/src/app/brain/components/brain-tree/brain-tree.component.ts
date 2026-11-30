import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { BrainNode, TreeItem } from '../../model/brain';
import { BrainStore } from '../../service/brain-store.service';

/** Árbol de carpetas y notas (se pinta a sí mismo para las subcarpetas). */
@Component({
  selector: 'app-brain-tree',
  imports: [IconComponent, RouterLink],
  templateUrl: './brain-tree.component.html',
  styleUrl: './brain-tree.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrainTreeComponent {
  items = input.required<TreeItem[]>();
  depth = input(0);
  /** Texto si la carpeta está vacía */
  emptyText = input('Vacía');

  store = inject(BrainStore);

  children(node: BrainNode): TreeItem[] {
    return (node.children ?? []).map((child) => ({ node: child }));
  }

  count(node: BrainNode): number {
    return (node.children ?? []).reduce(
      (sum, c) => sum + (c.type === 'NOTE' ? 1 : this.count(c)),
      0,
    );
  }
}
