import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, EMPTY, expand, finalize, reduce, Subject } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';

import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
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
    SkeletonModule,
    RouterModule,
    ClientesNav,
    CadastroVeiculo,
  ],
})
export class Veiculo implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly veiculoService = inject(VeiculoService);
  private readonly messageService = inject(MessageService);
  private readonly permissionsService = inject(NgxPermissionsService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly buscaAlterada = new Subject<void>();
  private requisicao = 0;

  // Estado
  loading = false;
  error: string | null = null;
  searchTerm = '';
  ordem = 'recentes';
  exportando = false;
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
  onCreated(): void {
    if (this.cadastroEdicaoId === null) this.first = 0;
    this.cadastroOpen = false;
    this.cadastroEdicaoId = null;
    this.loadVehicles();
  }
  baixarRelatorio(): void {
    if (this.isUxPreview) {
      this.exportarLinhas(this.filtered);
      return;
    }
    if (this.exportando) return;
    this.exportando = true;
    const filtros = this.parametros();
    this.veiculoService.paginar(filtros, 0, 100).pipe(
      expand(res => res.number + 1 < res.totalPages
        ? this.veiculoService.paginar(filtros, res.number + 1, 100) : EMPTY),
      reduce((dados, res) => { dados.push(...res.content); return dados; }, [] as VeiculoResponse[]),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportando = false),
    ).subscribe({
      next: dados => this.exportarLinhas(dados),
      error: () => this.messageService.add({ severity: 'error', summary: 'Relatório indisponível', detail: 'Tente exportar novamente.' }),
    });
  }

  private exportarLinhas(veiculos: VeiculoResponse[]): void {
    const escapar = (valor: unknown): string => `"${String(valor ?? '').replaceAll('"', '""')}"`;
    const linhas = [
      ['Modelo do veículo', 'Placa', 'Marca', 'Ano de fabricação', 'Ano do modelo', 'Cliente'],
      ...veiculos.map(veiculo => [veiculo.modeloNome, veiculo.placa, veiculo.marcaNome,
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
    this.first = 0;
    this.filterOpen = false;
    if (!this.isUxPreview) this.loadVehicles();
  }
  resetFilters(): void {
    this.draftCliente = this.draftMarca = this.draftModelo = this.draftPlaca = '';
    this.filterCliente = this.filterMarca = this.filterModelo = this.filterPlaca = '';
    this.first = 0;
    if (!this.isUxPreview) this.loadVehicles();
  }
  filterByCustomerId?: number;

  // Dados
  vehicles: VeiculoResponse[] = [];
  totalApi = 0;

  // Paginação
  rows = 10;
  first = 0;

  get totalRecords() {
    return this.isUxPreview ? this.filtered.length : this.totalApi;
  }

  get currentPage() {
    return Math.floor(this.first / this.rows) + 1;
  }

  get rangeStart() {
    return this.totalRecords === 0 ? 0 : this.first + 1;
  }

  get rangeEnd() {
    return Math.min(this.first + this.rows, this.totalRecords);
  }

  ngOnInit(): void {
    const clienteId = Number(this.route.snapshot.queryParamMap.get('clienteId'));
    this.filterByCustomerId = Number.isSafeInteger(clienteId) && clienteId > 0 ? clienteId : undefined;
    this.buscaAlterada.pipe(debounceTime(250), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadVehicles());
    this.loadVehicles();
  }

  private parametros(clienteId = this.filterByCustomerId) {
    return {
      clienteId,
      busca: this.searchTerm.trim(),
      cliente: this.filterCliente,
      marca: this.filterMarca,
      modelo: this.filterModelo,
      placa: this.filterPlaca,
      ordem: this.ordem,
    };
  }

  loadVehicles(clienteId = this.filterByCustomerId): void {
    this.loading = true;
    this.error = null;
    if (this.isUxPreview) {
      this.veiculoService.list(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(vehicles => {
        this.vehicles = vehicles;
        this.loading = false;
      });
      return;
    }
    const requisicao = ++this.requisicao;
    this.veiculoService.paginar(this.parametros(clienteId), this.currentPage - 1, this.rows)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          if (requisicao !== this.requisicao) return;
          this.totalApi = res.totalElements;
          if (this.first > 0 && this.first >= this.totalApi) {
            this.first = Math.max(0, Math.floor((this.totalApi - 1) / this.rows) * this.rows);
            this.loadVehicles(clienteId);
            return;
          }
          this.vehicles = res.content;
          this.loading = false;
        },
        error: () => {
          if (requisicao !== this.requisicao) return;
          this.vehicles = [];
          this.totalApi = 0;
          this.error = 'Erro ao carregar veículos. Tente novamente.';
          this.loading = false;
        },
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

  get pagedData(): VeiculoResponse[] {
    return this.isUxPreview ? this.filtered.slice(this.first, this.first + this.rows) : this.vehicles;
  }

  onSearch(): void {
    this.first = 0;
    if (this.isUxPreview) return;
    this.requisicao++;
    this.loading = true;
    this.buscaAlterada.next();
  }

  alterarOrdenacao(): void {
    this.first = 0;
    if (!this.isUxPreview) this.loadVehicles();
  }

  goPrev(): void {
    if (this.loading || this.first === 0) return;
    this.first -= this.rows;
    if (!this.isUxPreview) this.loadVehicles();
  }

  goNext(): void {
    if (this.loading || this.rangeEnd >= this.totalRecords) return;
    this.first += this.rows;
    if (!this.isUxPreview) this.loadVehicles();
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
