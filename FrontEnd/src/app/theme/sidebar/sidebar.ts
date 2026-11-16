import { Component, EventEmitter, Input, Output, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Sidemenu } from '../sidemenu/sidemenu';
import { SettingsService } from '@core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  encapsulation: ViewEncapsulation.None,
  imports: [CommonModule, MatTooltipModule, Sidemenu],
})
export class Sidebar {
  public readonly settings = inject(SettingsService);
  private readonly router = inject(Router);

  abrirCheckIn(): void { void this.router.navigate(['/recepcao/check-in']); }
  abrirCheckOut(): void { void this.router.navigate(['/os']); }

  @Input() showToggle = true;
  @Input() showUser = true;
  @Input() showHeader = true;
  @Input() toggleChecked = false;

  @Output() toggleCollapsed = new EventEmitter<void>();
  @Output() closeSidenav = new EventEmitter<void>();
}
