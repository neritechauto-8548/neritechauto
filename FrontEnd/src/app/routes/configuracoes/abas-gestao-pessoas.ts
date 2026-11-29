import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-abas-gestao-pessoas',
  imports: [MatIconModule, RouterLink, RouterLinkActive],
  styles: [`
    :host { display: block; }
    a { color: #334155; }
    a:hover { background: #f8fafc; }
    a[aria-current='page'] { background: #dbeafe; color: #1e3a8a; }
    :host-context(html.theme-dark) nav {
      background: #262626 !important;
      border-color: #454545 !important;
      box-shadow: 0 1px 3px #0006 !important;
    }
    :host-context(html.theme-dark) a { color: #cbd5e1 !important; }
    :host-context(html.theme-dark) a:hover { background: #303030 !important; color: #f3f4f6 !important; }
    :host-context(html.theme-dark) a[aria-current='page'] {
      background: #283956 !important;
      color: #c3d4ff !important;
    }
    :host-context(html.theme-dark) a:focus-visible {
      outline: 2px solid #c3d4ff;
      outline-offset: 2px;
    }
  `],
  template: `
    <nav class="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
      aria-label="Gestão de pessoas">
      @for (aba of abas; track aba.rota) {
        <a [routerLink]="aba.rota" routerLinkActive="font-medium"
          [routerLinkActiveOptions]="opcoesAtiva" ariaCurrentWhenActive="page"
          class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm no-underline">
          <mat-icon class="!h-[18px] !w-[18px] !text-[18px]" aria-hidden="true">{{ aba.icone }}</mat-icon>
          {{ aba.titulo }}
        </a>
      }
    </nav>
  `,
})
export class AbasGestaoPessoas {
  readonly abas = [
    { rota: '/configuracoes/colaboradores', titulo: 'Funcionários', icone: 'groups' },
    { rota: '/configuracoes/cargos', titulo: 'Cargos', icone: 'work_outline' },
    { rota: '/configuracoes/epis', titulo: 'EPIs', icone: 'shield' },
    { rota: '/financeiro/comissoes', titulo: 'Comissões', icone: 'percent' },
  ];

  readonly opcoesAtiva: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
