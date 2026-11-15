import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NeriTechIcon } from '@shared/components';
import { OportunidadeCrm, OportunidadeCrmLinha, OportunidadesCrmService, PublicoOportunidade } from './oportunidades-crm.service';

@Component({
  selector: 'app-cliente-crm',
  standalone: true,
  imports: [CommonModule, FormsModule, NeriTechIcon],
  templateUrl: './crm.html',
  styleUrl: './crm.scss',
})
export class Crm implements OnInit {
  private readonly api = inject(OportunidadesCrmService);
  private readonly router = inject(Router);

  opportunityTerm = '';
  opportunityCategory: 'todas' | PublicoOportunidade = 'todas';
  categoryOpen = false;
  readonly categoryOptions: { id: 'todas' | PublicoOportunidade; label: string }[] = [
    { id: 'todas', label: 'Todas as categorias' },
    { id: 'ANIVERSARIANTES', label: 'Aniversariantes' },
    { id: 'OS_SEM_MOVIMENTO', label: 'O.S. sem movimento' },
    { id: 'VENDAS_SEM_MOVIMENTO', label: 'Vendas sem movimento' },
    { id: 'PROXIMAS_REVISOES', label: 'Próximas revisões' },
    { id: 'SERVICOS_FUTUROS', label: 'Serviços futuros' },
  ];
  opportunities: OportunidadeCrm[] = [];
  selectedOpportunity?: OportunidadeCrm;
  opportunityRows: OportunidadeCrmLinha[] = [];
  loading = false;
  loadingRows = false;
  error = '';

  ngOnInit(): void { this.loadSummary(); }

  get filteredOpportunities(): OportunidadeCrm[] {
    const query = this.opportunityTerm.trim().toLocaleLowerCase('pt-BR');
    return this.opportunities.filter(item =>
      (this.opportunityCategory === 'todas' || item.id === this.opportunityCategory) &&
      item.nome.toLocaleLowerCase('pt-BR').includes(query));
  }

  get categoryLabel(): string { return this.categoryOptions.find(option => option.id === this.opportunityCategory)?.label || 'Todas as categorias'; }
  toggleCategories(): void { this.categoryOpen = !this.categoryOpen; }
  selectCategory(id: 'todas' | PublicoOportunidade): void { this.opportunityCategory = id; this.categoryOpen = false; }

  icon(id: PublicoOportunidade): string {
    return ({ ANIVERSARIANTES: 'gift', VENDAS_SEM_MOVIMENTO: 'shopping-cart', OS_SEM_MOVIMENTO: 'clipboard-list',
      PROXIMAS_REVISOES: 'calendar-event', SERVICOS_FUTUROS: 'tool' } as Record<PublicoOportunidade, string>)[id];
  }

  novaComunicacao(): void { void this.router.navigate(['/cliente/crm/campanhas'], { queryParams: { novo: 1 } }); }

  iniciarComunicacao(item: OportunidadeCrm): void {
    void this.router.navigate(['/cliente/crm/campanhas'], { queryParams: { novo: 1, publico: item.id } });
  }

  verLista(item: OportunidadeCrm): void {
    if (this.selectedOpportunity?.id === item.id) {
      this.selectedOpportunity = undefined;
      this.opportunityRows = [];
      return;
    }
    this.selectedOpportunity = item;
    this.opportunityRows = [];
    this.loadingRows = true;
    this.api.listar(item.id).subscribe({
      next: rows => { this.opportunityRows = rows; this.loadingRows = false; },
      error: () => { this.opportunityRows = []; this.loadingRows = false; this.error = 'Não foi possível carregar a lista desta oportunidade.'; },
    });
  }

  loadSummary(): void {
    this.loading = true;
    this.error = '';
    this.api.resumo().subscribe({
      next: rows => { this.opportunities = rows; this.loading = false; },
      error: () => { this.opportunities = []; this.loading = false; this.error = 'Não foi possível carregar as oportunidades. Tente novamente.'; },
    });
  }

  fecharLista(): void { this.selectedOpportunity = undefined; this.opportunityRows = []; }
}
