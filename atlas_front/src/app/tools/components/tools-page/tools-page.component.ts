import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../../@core/components/page-header/page-header.component';
import { IconComponent } from '../../../@core/components/icon/icon.component';
import { SpotlightDirective } from '../../../@core/directives/spotlight.directive';
import { TOOLS } from '../../tools';

/** Portal de herramientas: una tarjeta por cada una */
@Component({
  selector: 'app-tools-page',
  imports: [RouterLink, PageHeaderComponent, IconComponent, SpotlightDirective],
  templateUrl: './tools-page.component.html',
  styleUrl: './tools-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolsPageComponent {
  tools = TOOLS;
}
