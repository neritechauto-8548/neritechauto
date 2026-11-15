import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';

import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { NgxPermissionsService } from 'ngx-permissions';
import { ConfirmationService } from '@shared/services/confirmation.service';

import { VeiculoService } from './veiculo.service';
import { ClientesNav } from '../../cliente/clientes-nav';
import { CadastroVeiculo } from '../cadastro-veiculo/cadastro-veiculo';
import { environment } from '@env/environment';
import { VeiculoResponse, StatusVeiculo } from '../models/veiculo.models';

@Component({
  selector: 'veiculo',
  standalone: true,
  templateUrl: './veiculo.html',
  styleUrls: ['./veiculo.scss'],
  imports: [
    CommonModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    TooltipModule,
    ToastModule,
    SkeletonModule,
    RouterModule,
    ClientesNav,
    CadastroVeiculo,
  ],
  providers: [MessageService]
})
export class Veiculo implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly veiculoService = inject(VeiculoService);
  private readonly messageService = inject(MessageService);
  private readonly permissionsService = inject(NgxPermissionsService);
  private readonly confirmationService = inject(ConfirmationService);

  // Estado
  loading = false;
  error: string | null = null;
  searchTerm = '';
  readonly isUxPreview = environment.uxPreview;
  filterOpen = false;
  cadastroOpen = false;
  cadastroEdicaoId: number | null = null;
  excluindoVeiculoId: number | null = null;
  draftCliente = '';
  draftMarca = '';
  draftModelo = '';
  draftPlaca = '';
  filterCliente = '';
  filterMarca = '';
  filterModelo = '';
  filterPlaca = '';
  get canCreateVehicle(): boolean { return this.isUxPreview || !!this.permissionsService.getPermission('VEICULO_CRIAR'); }
  get podeExcluirVeiculo(): boolean { return !this.isUxPreview && !!this.permissionsService.getPermission('VEICULO_EXCLUIR'); }
  openCreate(): void {
    if (this.canCreateVehicle) { this.cadastroEdicaoId = null; this.cadastroOpen = true; }
  }
  onCreated(): void { this.cadastroOpen = false; this.cadastroEdicaoId = null; this.loadVehicles(this.filterByCustomerId); }
  baixarRelatorio(): void {
    const escapar = (valor: unknown): string => `"${String(valor ?? '').replaceAll('"', '""')}"`;
    const linhas = [
      ['Modelo do veículo', 'Placa', 'Marca', 'Ano de fabricação', 'Ano do modelo', 'Cliente'],
      ...this.filtered.map(veiculo => [veiculo.modeloNome, veiculo.placa, veiculo.marcaNome,
        veiculo.anoFabricacao, veiculo.anoModelo, veiculo.clienteNome]),
    ];
    const conteudo = '\uFEFF' + linhas.map(linha => linha.map(escapar).join(';')).join('\r\n');
    const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = endereco;
    link.download = 'relatorio-veiculos.csv';
    link.click();
    URL.revokeObjectURL(endereco);
  }
  applyFilter(): void {
    this.filterCliente = this.draftCliente.trim().toLocaleLowerCase('pt-BR');
    this.filterMarca = this.draftMarca.trim().toLocaleLowerCase('pt-BR');
    this.filterModelo = this.draftModelo.trim().toLocaleLowerCase('pt-BR');
    this.filterPlaca = this.draftPlaca.trim().toLocaleLowerCase('pt-BR');
    this.first = 0; this.visibleCount = 10; this.filterOpen = false;
  }
  resetFilters(): void {
    this.draftCliente = this.draftMarca = this.draftModelo = this.draftPlaca = '';
    this.filterCliente = this.filterMarca = this.filterModelo = this.filterPlaca = '';
    this.first = 0; this.visibleCount = 10;
  }
  filterByCustomerId?: number;

  // Dados
  vehicles: VeiculoResponse[] = [];

  // Paginação
  rows = 10;
  first = 0;
  visibleCount = 10;

  get totalRecords() {
    return this.filtered.length;
  }

  get currentPage() {
    return Math.floor(this.first / this.rows) + 1;
  }

  jumpPageInput = '';

  get rangeStart() {
    return this.totalRecords === 0 ? 0 : this.first + 1;
  }

  get rangeEnd() {
    return Math.min(this.first + this.rows, this.totalRecords);
  }

  ngOnInit() {
    const clienteIdParam = this.route.snapshot.queryParamMap.get('clienteId');
    const clienteId = clienteIdParam ? Number(clienteIdParam) : null;
    this.filterByCustomerId = Number.isFinite(clienteId) && clienteId !== null ? clienteId : undefined;
    this.loadVehicles(this.filterByCustomerId);
  }

  loadVehicles(clienteId?: number) {
    this.loading = true;
    this.error = null;
    this.veiculoService.list(clienteId).subscribe({
      next: (res: any) => {
        let list: VeiculoResponse[] = [];
        if (Array.isArray(res)) {
          list = res;
        } else if (res && Array.isArray(res.content)) {
          list = res.content;
        } else if (res && Array.isArray(res.items)) {
          list = res.items;
        } else if (res && res.data && Array.isArray(res.data)) {
          list = res.data;
        }
        this.vehicles = list;
        this.visibleCount=10;
        this.loading = false;
      },
      error: (err) => {
        console.error('Erro ao carregar veículos:', err);
        this.error = 'Erro ao carregar veículos. Tente novamente.';
        this.loading = false;
      }
    });
  }

  // Filtrados
  get filtered() {
    const term = this.searchTerm.trim().toLowerCase();
    const source = Array.isArray(this.vehicles) ? this.vehicles : [];

    return source.filter(v => {
      const fields = [v.placa, v.marcaNome, v.modeloNome, v.clienteNome, v.chassi].map(x => String(x || '').toLocaleLowerCase('pt-BR'));
      const keyword = !term || fields.some(value => value.includes(term));
      return keyword && (!this.filterCliente || fields[3].includes(this.filterCliente)) &&
        (!this.filterMarca || fields[1].includes(this.filterMarca)) &&
        (!this.filterModelo || fields[2].includes(this.filterModelo)) &&
        (!this.filterPlaca || fields[0].includes(this.filterPlaca));
    });
  }

  get pagedData() {
    const data = Array.isArray(this.filtered) ? this.filtered : [];
    return data.slice(0, this.visibleCount);
  }

  onSearch() {
    this.first = 0;
    this.visibleCount = 10;
  }
  loadMore(): void {
    this.visibleCount = Math.min(this.totalRecords, this.visibleCount + 10);
  }

  goPrev() {
    this.first = Math.max(0, this.first - this.rows);
  }

  goNext() {
    if (this.first + this.rows < this.totalRecords) {
      this.first = this.first + this.rows;
    }
  }

  jumpToPage() {
    const page = Number(this.jumpPageInput);
    if (!isNaN(page) && page >= 1) {
      const maxPage = Math.max(1, Math.ceil(this.totalRecords / this.rows));
      const clamped = Math.min(page, maxPage);
      this.first = (clamped - 1) * this.rows;
    }
  }

  excluirVeiculo(veiculo: VeiculoResponse): void {
    if (!this.podeExcluirVeiculo || this.excluindoVeiculoId !== null) return;
    this.confirmationService.confirm({
      title: 'Excluir veículo',
      message: `Deseja excluir o veículo “${veiculo.modeloNome || veiculo.placa}”?`,
      confirmText: 'Excluir veículo', cancelText: 'Cancelar', type: 'danger', icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.excluindoVeiculoId = veiculo.id;
      this.veiculoService.delete(veiculo.id).subscribe({
        next: () => {
          this.excluindoVeiculoId = null;
          this.messageService.add({ severity: 'success', summary: 'Veículo excluído', detail: 'Veículo removido do cadastro.' });
          this.loadVehicles(this.filterByCustomerId);
        },
        error: () => {
          this.excluindoVeiculoId = null;
          this.messageService.add({ severity: 'error', summary: 'Não foi possível excluir', detail: 'Verifique se o veículo possui vínculos e tente novamente.' });
        }
      });
    });
  }

  cadastrarVeiculo() {
    if (!this.canCreateVehicle) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Seu perfil não possui permissão para realizar esta operação.'
      });
      return;
    }
    this.openCreate();
  }

  editarVeiculo(veiculo: VeiculoResponse) {
    if (!this.permissionsService.getPermission('VEICULO_EDITAR')) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Seu perfil não possui permissão para realizar esta operação.'
      });
      return;
    }
    this.cadastroEdicaoId = veiculo.id;
    this.cadastroOpen = true;
  }

  // Helpers
  getStatusBadgeClass(status: StatusVeiculo | string | undefined | null): string {
    if (!status) return 'nt-badge nt-badge--neutral';

    switch (status) {
      case StatusVeiculo.ATIVO:
      case 'ATIVO': return 'nt-badge nt-badge--success';
      case StatusVeiculo.INATIVO:
      case 'INATIVO': return 'nt-badge nt-badge--neutral';
      case StatusVeiculo.VENDIDO:
      case 'VENDIDO': return 'nt-badge nt-badge--info';
      case StatusVeiculo.SINISTRO:
      case 'SINISTRO':
      case StatusVeiculo.BLOQUEADO:
      case 'BLOQUEADO': return 'nt-badge nt-badge--danger';
      default: return 'nt-badge nt-badge--neutral';
    }
  }

  formatPlaca(placa: string): string {
    return placa || '';
  }

}
