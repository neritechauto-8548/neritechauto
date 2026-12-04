import { Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { Observable } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsModule } from 'ngx-permissions';

import { AgendamentoCalendarioResponse, AgendamentoService } from '../agendamento.service';

interface EventoCalendario {
  id: number;
  titulo: string;
  inicio: Date;
  termino: Date;
  agendamento: AgendamentoCalendarioResponse;
}

@Component({
  selector: 'app-calendario-agendamento',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, NgxPermissionsModule],
  templateUrl: './calendario-agendamento.html',
  styleUrls: ['./calendario-agendamento.scss'],
})
export class CalendarioAgendamento implements OnInit {
  private agendamentoService = inject(AgendamentoService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private router = inject(Router);

  @Input() embed = false;
  // Toolbar
  funcionarioOptions = ['TODOS'];
  funcionarioSelecionado = this.funcionarioOptions[0];

  mecanicoMap = new Map<number, string>();

  // Calendário
  hoje = new Date();
  corrente = new Date(this.hoje);
  viewMode: 'mes' | 'semana' | 'dia' = 'mes';

  eventos: EventoCalendario[] = [];
  carregando = false;
  erroCarregamento = '';

  // Popup de visualização
  mostrarDialogEvento = false;
  eventoSelecionado: EventoCalendario | null = null;
  rawEventoSelecionado: AgendamentoCalendarioResponse | null = null;

  ngOnInit() {
    this.carregarEventos();
  }

  carregarEventos() {
    if (this.carregando) return;
    this.carregando = true;
    this.erroCarregamento = '';
    let consulta: Observable<AgendamentoCalendarioResponse[]>;
    try {
      consulta = this.agendamentoService.listarParaCalendario();
    } catch {
      this.eventos = [];
      this.erroCarregamento = 'Não foi possível carregar os agendamentos. Tente novamente.';
      this.carregando = false;
      this.messageService.add({ severity: 'error', summary: 'Falha ao carregar agenda', detail: 'Não foi possível carregar os agendamentos. Tente novamente.' });
      return;
    }
    consulta.subscribe({
      next: agendamentos => {
        this.mecanicoMap = new Map(agendamentos.flatMap(a => {
          const responsavelId = a.mecanicoAlocadoId || a.mecanicoPreferidoId;
          return responsavelId && a.responsavelNome ? [[responsavelId, a.responsavelNome] as [number, string]] : [];
        }));
        const nomes = [...new Set(this.mecanicoMap.values())].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        this.funcionarioOptions = ['TODOS', ...nomes];
        if (!this.funcionarioOptions.includes(this.funcionarioSelecionado)) this.funcionarioSelecionado = 'TODOS';

        this.eventos = agendamentos.flatMap(a => {
          const dataParts = a.dataAgendamento.split('-');
          const horaInicioParts = a.horaInicio.split(':');
          const horaFimParts = a.horaFim.split(':');

          const inicio = new Date(
            Number(dataParts[0]),
            Number(dataParts[1]) - 1,
            Number(dataParts[2]),
            Number(horaInicioParts[0]),
            Number(horaInicioParts[1])
          );
          const termino = new Date(
            Number(dataParts[0]),
            Number(dataParts[1]) - 1,
            Number(dataParts[2]),
            Number(horaFimParts[0]),
            Number(horaFimParts[1])
          );

          if (Number.isNaN(inicio.getTime()) || Number.isNaN(termino.getTime())) return [];
          return [{
            id: a.id,
            titulo: `${a.tipoAgendamentoNome || 'Agendamento'}`,
            inicio,
            termino,
            agendamento: a
          }];
        });
        this.carregando = false;
      },
      error: () => {
        this.eventos = [];
        this.erroCarregamento = 'Não foi possível carregar os agendamentos. Tente novamente.';
        this.carregando = false;
        this.messageService.add({ severity: 'error', summary: 'Falha ao carregar agenda', detail: 'Não foi possível carregar os agendamentos. Tente novamente.' });
      },
    });
  }

  criarAgendamento(): void {
    this.router.navigate(['/agendamento/cadastro']);
  }

  calendarioGeral(): void {
    this.carregarEventos();
  }

  get tituloMes(): string {
    const meses = [
      'janeiro',
      'fevereiro',
      'março',
      'abril',
      'maio',
      'junho',
      'julho',
      'agosto',
      'setembro',
      'outubro',
      'novembro',
      'dezembro',
    ];
    if (this.viewMode === 'mes') {
      return `${meses[this.corrente.getMonth()]} ${this.corrente.getFullYear()}`;
    } else if (this.viewMode === 'semana') {
      const inicio = new Date(this.corrente);
      inicio.setDate(this.corrente.getDate() - this.corrente.getDay());
      const fim = new Date(inicio);
      fim.setDate(inicio.getDate() + 6);
      
      const formatDia = (d: Date) => d.getDate();
      const formatMes = (d: Date) => meses[d.getMonth()].substring(0, 3);
      
      if (inicio.getMonth() === fim.getMonth()) {
        return `${formatDia(inicio)} a ${formatDia(fim)} de ${meses[inicio.getMonth()]} de ${inicio.getFullYear()}`;
      } else if (inicio.getFullYear() === fim.getFullYear()) {
        return `${formatDia(inicio)} de ${formatMes(inicio)}. a ${formatDia(fim)} de ${formatMes(fim)}. de ${inicio.getFullYear()}`;
      } else {
        return `${formatDia(inicio)} de ${formatMes(inicio)}. de ${inicio.getFullYear()} a ${formatDia(fim)} de ${formatMes(fim)}. de ${fim.getFullYear()}`;
      }
    } else {
      const diasSemana = [
        'domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'
      ];
      return `${diasSemana[this.corrente.getDay()]} ${this.corrente.getDate()} de ${meses[this.corrente.getMonth()]} de ${this.corrente.getFullYear()}`;
    }
  }

  diasParaExibir(): Date[] {
    if (this.viewMode === 'mes') {
      const ano = this.corrente.getFullYear();
      const mes = this.corrente.getMonth();
      const primeiroDia = new Date(ano, mes, 1);
      const inicioGrid = new Date(primeiroDia);
      // Inicia no domingo da semana contendo o primeiro dia do mês
      inicioGrid.setDate(primeiroDia.getDate() - primeiroDia.getDay());

      const dias: Date[] = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(inicioGrid);
        d.setDate(inicioGrid.getDate() + i);
        dias.push(d);
      }
      return dias;
    } else if (this.viewMode === 'semana') {
      const diaDaSemana = this.corrente.getDay();
      const inicioSemana = new Date(this.corrente);
      inicioSemana.setDate(this.corrente.getDate() - diaDaSemana);

      const dias: Date[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(inicioSemana);
        d.setDate(inicioSemana.getDate() + i);
        dias.push(d);
      }
      return dias;
    } else {
      return [new Date(this.corrente)];
    }
  }

  diasDoMes(): Date[] {
    return this.diasParaExibir();
  }

  obterNomeDiaDaSemana(d: Date): string {
    const diasSemana = [
      'domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'
    ];
    return diasSemana[d.getDay()];
  }

  getStatusBadgeClass(status: string | undefined): string {
    if (!status) return 'bg-slate-100 text-slate-700';

    switch (status.toUpperCase()) {
      case 'AGENDADO': return 'bg-blue-50 text-blue-700 border border-blue-100';
      case 'CONFIRMADO': return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
      case 'EM_ANDAMENTO': return 'bg-sky-50 text-sky-700 border border-sky-100';
      case 'CONCLUIDO': return 'bg-emerald-50 text-emerald-700 border border-emerald-100';
      case 'REAGENDADO': return 'bg-amber-50 text-amber-700 border border-amber-100';
      case 'CANCELADO':
      case 'NAO_COMPARECEU': return 'bg-rose-50 text-rose-700 border border-rose-100';
      default: return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  }

  eventosDoDia(d: Date): EventoCalendario[] {
    let filteredList = this.eventos.filter(
      e =>
        e.inicio.getFullYear() === d.getFullYear() &&
        e.inicio.getMonth() === d.getMonth() &&
        e.inicio.getDate() === d.getDate()
    );

    if (this.funcionarioSelecionado && this.funcionarioSelecionado !== 'TODOS') {
      filteredList = filteredList.filter(e => {
        const allocatedMechanicId = e.agendamento.mecanicoAlocadoId || e.agendamento.mecanicoPreferidoId;
        if (!allocatedMechanicId) return false;
        
        const name = this.mecanicoMap.get(allocatedMechanicId);
        return name === this.funcionarioSelecionado;
      });
    }

    return filteredList;
  }

  abrirEvento(e: EventoCalendario): void {
    this.eventoSelecionado = e;
    this.rawEventoSelecionado = e.agendamento;
    this.mostrarDialogEvento = true;
  }

  hojeClick(): void {
    this.hoje = new Date();
    this.corrente = new Date(this.hoje);
  }

  anterior(): void {
    if (this.viewMode === 'mes') {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth() - 1, 1);
    } else if (this.viewMode === 'semana') {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth(), this.corrente.getDate() - 7);
    } else {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth(), this.corrente.getDate() - 1);
    }
  }

  proxima(): void {
    if (this.viewMode === 'mes') {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth() + 1, 1);
    } else if (this.viewMode === 'semana') {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth(), this.corrente.getDate() + 7);
    } else {
      this.corrente = new Date(this.corrente.getFullYear(), this.corrente.getMonth(), this.corrente.getDate() + 1);
    }
  }

  gravarAlteracoes(): void {
    if (!this.eventoSelecionado) return;
    this.router.navigate(['/agendamento/cadastro', { id: this.eventoSelecionado.id }]);
    this.mostrarDialogEvento = false;
  }

  criarOsParaAgendamentoSelecionado(): void {
    if (!this.eventoSelecionado) return;
    const a = this.eventoSelecionado.agendamento;
    if (a.veiculoId) {
      this.router.navigate(['/os/cadastro'], { queryParams: { veiculoId: a.veiculoId } });
    } else {
      this.router.navigate(['/os/cadastro'], { queryParams: { clienteId: a.clienteId } });
    }
    this.mostrarDialogEvento = false;
  }

  get podeCancelarEvento(): boolean {
    return ['AGENDADO', 'CONFIRMADO', 'REAGENDADO'].includes(this.eventoSelecionado?.agendamento.status || '');
  }

  cancelarAgendamento(): void {
    if (!this.eventoSelecionado) return;
    if (!this.podeCancelarEvento) return;
    const selecionado = this.eventoSelecionado;
    this.confirmationService.confirm({
      title: 'Cancelar agendamento',
      message: `Deseja cancelar o agendamento de ${this.rawEventoSelecionado?.clienteNome || 'este cliente'}? O registro será mantido no histórico com status CANCELADO.`,
      confirmText: 'Cancelar agendamento',
      cancelText: 'Manter agendamento',
      type: 'danger',
      icon: 'warning',
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.agendamentoService.cancelar(selecionado.id).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Agendamento cancelado', detail: 'O registro foi mantido no histórico com status CANCELADO.' });
          this.mostrarDialogEvento = false;
          this.carregarEventos();
        },
        error: error => this.messageService.add({
          severity: 'error', summary: 'Não foi possível cancelar',
          detail: error?.error?.message || 'Atualize a agenda e tente novamente.'
        })
      });
    });
  }
}
