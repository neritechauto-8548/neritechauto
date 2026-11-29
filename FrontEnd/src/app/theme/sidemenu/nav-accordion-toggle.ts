import { Directive, Input, inject } from '@angular/core';
import { NavAccordionItem } from './nav-accordion-item';

@Directive({
  selector: '[navAccordionToggle]',
  exportAs: 'navAccordionToggle',
  host: {
    '(click)': 'onClick()',
  },
})
export class NavAccordionToggle {
  @Input() keepExpanded = false;

  private readonly navItem = inject(NavAccordionItem);

  onClick() {
    if (this.keepExpanded) {
      this.navItem.expanded = true;
    } else {
      this.navItem.toggle();
    }
  }
}
