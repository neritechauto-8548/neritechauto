import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class BreadcrumbStateService {
  private readonly dynamicEtapas = new BehaviorSubject<string[] | null>(null);
  readonly dynamicEtapas$ = this.dynamicEtapas.asObservable();

  definirEtapas(etapas: string[]): void {
    this.dynamicEtapas.next(etapas.filter(etapa => !!etapa.trim()));
  }

  limparEtapas(): void {
    this.dynamicEtapas.next(null);
  }
}
