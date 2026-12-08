'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  IconArrowRight as ArrowRight,
  IconCalendarEvent as CalendarDays,
  IconCar as CarFront,
  IconFileText as FileText,
  IconHistory as History,
  IconPhone as Phone,
  IconRefresh as Refresh,
  IconShieldCheck as ShieldCheck,
  IconTool as Wrench,
} from '@tabler/icons-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';
import type {
  PortalAgendamentoCompromisso,
  PortalOrcamentosPagina,
  PortalServicoAndamento,
  PortalUltimoServico,
  PortalVeiculosPagina,
} from '@/lib/portal-contract';

type ResultadoResumo<T> =
  | { estado: 'carregando' }
  | { estado: 'erro' }
  | { estado: 'pronto'; valor: T };

type ResumoInicio = {
  veiculos: ResultadoResumo<number>;
  compromissos: ResultadoResumo<PortalAgendamentoCompromisso[]>;
  servicos: ResultadoResumo<PortalServicoAndamento[]>;
  ultimoServico: ResultadoResumo<PortalUltimoServico | null>;
  orcamentos: ResultadoResumo<number>;
};

type ResultadoRequisicao<T> = ResultadoResumo<T> | { estado: 'sessao-expirada' };

const resumoCarregando: ResumoInicio = {
  veiculos: { estado: 'carregando' },
  compromissos: { estado: 'carregando' },
  servicos: { estado: 'carregando' },
  ultimoServico: { estado: 'carregando' },
  orcamentos: { estado: 'carregando' },
};

function objeto(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function paginaVeiculos(value: unknown): value is PortalVeiculosPagina {
  return objeto(value) && Array.isArray(value.items) && Number.isSafeInteger(value.total) && Number(value.total) >= 0;
}

function listaCompromissos(value: unknown): value is PortalAgendamentoCompromisso[] {
  return Array.isArray(value) && value.every((item) => objeto(item)
    && typeof item.dataAgendamento === 'string'
    && typeof item.horaInicio === 'string'
    && typeof item.veiculoId === 'string');
}

function listaServicos(value: unknown): value is PortalServicoAndamento[] {
  return Array.isArray(value) && value.every((item) => objeto(item)
    && typeof item.ordemServico === 'string'
    && typeof item.etapa === 'string');
}

function ultimoServico(value: unknown): value is PortalUltimoServico | null {
  if (value === null) return true;
  return objeto(value)
    && (value.placa === null || typeof value.placa === 'string')
    && (value.veiculo === null || typeof value.veiculo === 'string')
    && typeof value.realizadoEm === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value.realizadoEm)
    && Number.isFinite(Date.parse(value.realizadoEm));
}

function paginaOrcamentos(value: unknown): value is PortalOrcamentosPagina {
  return objeto(value) && Array.isArray(value.items) && Number.isSafeInteger(value.total) && Number(value.total) >= 0;
}

async function requisitarResumo<T>(
  url: string,
  headers: HeadersInit,
  signal: AbortSignal,
  validar: (value: unknown) => value is T,
): Promise<ResultadoRequisicao<T>> {
  try {
    const response = await fetch(url, { cache: 'no-store', signal, headers });
    if (response.status === 401) return { estado: 'sessao-expirada' };
    if (!response.ok) return { estado: 'erro' };
    const body: unknown = await response.json().catch(() => null);
    return validar(body) ? { estado: 'pronto', valor: body } : { estado: 'erro' };
  } catch (error) {
    if (signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      return { estado: 'carregando' };
    }
    return { estado: 'erro' };
  }
}

function dataCurta(data: string) {
  const [ano, mes, dia] = data.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(Date.UTC(ano, mes - 1, dia, 12)));
}

const etapaServico: Record<PortalServicoAndamento['etapa'], string> = {
  AGUARDANDO_APROVACAO: 'Aguardando aprovação',
  AGUARDANDO_PECAS: 'Aguardando peças',
  EM_EXECUCAO: 'Em execução',
  PRONTO_RETIRADA: 'Pronto para retirada',
};

function estadoResumo<T>(resultado: ResultadoRequisicao<T>): ResultadoResumo<T> {
  return resultado.estado === 'sessao-expirada' ? { estado: 'erro' } : resultado;
}

export default function InicioPage() {
  const router = useRouter();
  const { sessao, oficina } = usePortalContext();
  const [resumo, setResumo] = useState<ResumoInicio>(resumoCarregando);

  const carregarResumo = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setResumo(resumoCarregando);
    const headers = { 'X-Portal-Vinculo': oficina.vinculoId };

    const [veiculos, compromissos, servicos, ultimoServicoConcluido, orcamentos] = await Promise.all([
      requisitarResumo('/api/portal/veiculos?page=0&size=1', headers, signal, paginaVeiculos),
      requisitarResumo('/api/portal/agendamentos/compromissos', headers, signal, listaCompromissos),
      requisitarResumo('/api/portal/servicos/andamentos', headers, signal, listaServicos),
      requisitarResumo('/api/portal/servicos/ultimo', headers, signal, ultimoServico),
      requisitarResumo('/api/portal/orcamentos?page=0&size=1&status=AGUARDANDO', headers, signal, paginaOrcamentos),
    ]);

    if (signal.aborted) return;
    if ([veiculos, compromissos, servicos, ultimoServicoConcluido, orcamentos]
      .some((resultado) => resultado.estado === 'sessao-expirada')) {
      router.replace('/login?next=/inicio');
      return;
    }

    setResumo({
      veiculos: veiculos.estado === 'pronto' ? { estado: 'pronto', valor: veiculos.valor.total } : estadoResumo(veiculos),
      compromissos: estadoResumo(compromissos),
      servicos: estadoResumo(servicos),
      ultimoServico: estadoResumo(ultimoServicoConcluido),
      orcamentos: orcamentos.estado === 'pronto' ? { estado: 'pronto', valor: orcamentos.valor.total } : estadoResumo(orcamentos),
    });
  }, [oficina, router]);

  useEffect(() => {
    const controller = new AbortController();
    void carregarResumo(controller.signal);
    return () => controller.abort();
  }, [carregarResumo]);

  const compromisso = resumo.compromissos.estado === 'pronto'
    ? [...resumo.compromissos.valor].sort((a, b) => a.dataAgendamento.localeCompare(b.dataAgendamento)
      || a.horaInicio.localeCompare(b.horaInicio))[0]
    : null;
  const servicoAtivo = resumo.servicos.estado === 'pronto' ? resumo.servicos.valor[0] : null;
  const servicoAnterior = resumo.ultimoServico.estado === 'pronto' ? resumo.ultimoServico.valor : null;
  const telefoneOficina = oficina?.telefoneWhatsApp?.trim() || null;
  const telefoneDigitos = telefoneOficina?.replace(/\D/g, '').length ?? 0;
  const telefoneLink = telefoneOficina && /^\+?[\d\s().-]+$/.test(telefoneOficina)
    && telefoneDigitos >= 8 && telefoneDigitos <= 15
    ? telefoneOficina.replace(/[\s().-]/g, '')
    : null;

  return (
    <div className="portal-page portal-home">
      <header className="portal-home-heading">
        <div className="portal-home-heading-copy">
          <p className="eyebrow">Portal do cliente</p>
          <h1>Olá, {sessao?.conta.nome.split(' ')[0]}</h1>
          <p className="portal-page-intro">Acompanhe as informações que {oficina?.nome} compartilha com você.</p>
        </div>
        <Link href="/agendamentos" className={`${buttonVariants({ variant: 'primary' })} portal-home-cta`}>
          <CalendarDays size={18} data-icon="inline-start" aria-hidden="true" />
          Solicitar agendamento
        </Link>
      </header>

      <section className="portal-home-section" aria-labelledby="portal-home-summary-title">
        <div className="portal-home-section-heading">
          <div>
            <h2 id="portal-home-summary-title">Resumo da oficina</h2>
            <p>Informações compartilhadas com você.</p>
          </div>
        </div>

        <div className="portal-home-metric-grid">
          <Card className="portal-home-metric-card" aria-labelledby="portal-home-vehicles-title">
            <CardHeader className="portal-home-metric-header">
              <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-vehicles-title">Meus veículos</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-metric-value" aria-live="polite">
                {resumo.veiculos.estado === 'carregando' ? 'Carregando…'
                  : resumo.veiculos.estado === 'erro' ? 'Indisponível'
                    : resumo.veiculos.valor.toLocaleString('pt-BR')}
              </p>
              <p className="portal-home-metric-description">
                {resumo.veiculos.estado === 'erro' ? 'Não foi possível consultar agora.' : 'Vinculados a esta oficina.'}
              </p>
              <Link href="/veiculos" className="portal-card-link portal-home-action">Ver veículos <ArrowRight size={16} aria-hidden="true" /></Link>
            </CardContent>
          </Card>

          <Card className="portal-home-metric-card" aria-labelledby="portal-home-services-title">
            <CardHeader className="portal-home-metric-header">
              <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-services-title">Serviços em andamento</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-metric-value" aria-live="polite">
                {resumo.servicos.estado === 'carregando' ? 'Carregando…'
                  : resumo.servicos.estado === 'erro' ? 'Indisponível'
                    : resumo.servicos.valor.length.toLocaleString('pt-BR')}
              </p>
              <p className="portal-home-metric-description">
                {resumo.servicos.estado === 'erro' ? 'Não foi possível consultar agora.'
                  : resumo.servicos.estado === 'pronto' && resumo.servicos.valor.length === 0
                    ? 'Nenhum serviço ativo neste momento.' : 'Atualizações da oficina para você.'}
              </p>
              <Link href="/servicos" className="portal-card-link portal-home-action">Acompanhar serviços <ArrowRight size={16} aria-hidden="true" /></Link>
            </CardContent>
          </Card>

          <Card className="portal-home-metric-card" aria-labelledby="portal-home-quotes-title">
            <CardHeader className="portal-home-metric-header">
              <span className="portal-icon-tile"><FileText size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-quotes-title">Orçamentos pendentes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-metric-value" aria-live="polite">
                {resumo.orcamentos.estado === 'carregando' ? 'Carregando…'
                  : resumo.orcamentos.estado === 'erro' ? 'Indisponível'
                    : resumo.orcamentos.valor.toLocaleString('pt-BR')}
              </p>
              <p className="portal-home-metric-description">
                {resumo.orcamentos.estado === 'erro' ? 'Não foi possível consultar agora.'
                  : resumo.orcamentos.estado === 'pronto' && resumo.orcamentos.valor === 0
                    ? 'Nenhum orçamento precisa da sua resposta.' : 'Aguardando sua resposta.'}
              </p>
              <Link href="/orcamentos" className="portal-card-link portal-home-action">Ver orçamentos <ArrowRight size={16} aria-hidden="true" /></Link>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="portal-home-section" aria-labelledby="portal-home-followup-title">
        <div className="portal-home-section-heading">
          <div>
            <h2 id="portal-home-followup-title">Acompanhe seus atendimentos</h2>
            <p>Veja os próximos passos informados pela oficina.</p>
          </div>
        </div>

        <div className="portal-home-card-grid">
          <Card className="portal-home-detail-card" aria-labelledby="portal-home-appointment-title">
            <CardHeader>
              <span className="portal-icon-tile"><CalendarDays size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-appointment-title">Próximo agendamento</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-highlight-value" aria-live="polite">
                {resumo.compromissos.estado === 'carregando' ? 'Carregando…'
                  : resumo.compromissos.estado === 'erro' ? 'Indisponível'
                    : compromisso ? `${dataCurta(compromisso.dataAgendamento)} · ${compromisso.horaInicio.slice(0, 5)}`
                      : 'Nenhum agendamento confirmado'}
              </p>
              {compromisso && <p>{[compromisso.servicosSolicitados, compromisso.placa ? `Placa ${compromisso.placa}` : null].filter(Boolean).join(' · ')}</p>}
              {resumo.compromissos.estado === 'erro' && <p>Não foi possível consultar seus agendamentos agora.</p>}
              {resumo.compromissos.estado === 'pronto' && !compromisso && <p>Quando houver um horário confirmado, ele aparecerá aqui.</p>}
              <Link href="/agendamentos" className="portal-card-link portal-home-action">Ver agendamentos <ArrowRight size={16} aria-hidden="true" /></Link>
            </CardContent>
          </Card>

          <Card className="portal-home-detail-card" aria-labelledby="portal-home-active-service-title">
            <CardHeader>
              <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-active-service-title">Serviço em andamento</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-highlight-value" aria-live="polite">
                {resumo.servicos.estado === 'carregando' ? 'Carregando…'
                  : resumo.servicos.estado === 'erro' ? 'Indisponível'
                    : servicoAtivo ? etapaServico[servicoAtivo.etapa] : 'Nenhum serviço em andamento'}
              </p>
              {servicoAtivo && <p>Ordem de serviço {servicoAtivo.ordemServico}{servicoAtivo.veiculo ? ` · ${servicoAtivo.veiculo}` : ''}</p>}
              {resumo.servicos.estado === 'erro' && <p>Não foi possível consultar as etapas do serviço agora.</p>}
              {resumo.servicos.estado === 'pronto' && !servicoAtivo && <p>Se a oficina iniciar um serviço, as atualizações ficarão disponíveis aqui.</p>}
              <Link href="/servicos" className="portal-card-link portal-home-action">Acompanhar serviços <ArrowRight size={16} aria-hidden="true" /></Link>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="portal-home-section" aria-labelledby="portal-home-history-title">
        <div className="portal-home-section-heading">
          <div>
            <h2 id="portal-home-history-title">Histórico e contato</h2>
          </div>
        </div>

        <div className="portal-home-card-grid">
          <Card className="portal-home-detail-card" aria-labelledby="portal-home-last-service-title">
            <CardHeader>
              <span className="portal-icon-tile"><History size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-last-service-title">Último serviço</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="portal-home-highlight-value" aria-live="polite">
                {resumo.ultimoServico.estado === 'carregando' ? 'Carregando…'
                  : resumo.ultimoServico.estado === 'erro' ? 'Indisponível'
                    : servicoAnterior ? dataCurta(servicoAnterior.realizadoEm) : 'Nenhum serviço concluído'}
              </p>
              {servicoAnterior && <p>{[servicoAnterior.veiculo, servicoAnterior.placa ? `Placa ${servicoAnterior.placa}` : null]
                .filter(Boolean).join(' · ')}</p>}
              {resumo.ultimoServico.estado === 'erro' && <p>Não foi possível consultar o último serviço agora.</p>}
            </CardContent>
          </Card>

          <Card className="portal-home-detail-card" aria-labelledby="portal-home-contact-title">
            <CardHeader>
              <span className="portal-icon-tile"><Phone size={20} aria-hidden="true" /></span>
              <CardTitle id="portal-home-contact-title">Contato da oficina</CardTitle>
            </CardHeader>
            <CardContent>
              {telefoneOficina && telefoneLink ? <>
                <p className="portal-home-highlight-value">{telefoneOficina}</p>
                <a className="portal-card-link portal-home-action" href={`tel:${telefoneLink}`}>Ligar para a oficina <ArrowRight size={16} aria-hidden="true" /></a>
              </> : <p>Telefone não informado pela oficina.</p>}
            </CardContent>
          </Card>
        </div>
      </section>

      <footer className="portal-home-footer">
        <div className="portal-home-privacy">
          <ShieldCheck size={20} aria-hidden="true" />
          <p><strong>Acesso protegido</strong><span>As informações exibidas dependem do vínculo ativo com a oficina selecionada.</span></p>
        </div>
        <Button variant="secondary" className="portal-home-reload" onClick={() => window.location.reload()}>
          <Refresh size={17} data-icon="inline-start" aria-hidden="true" />
          Atualizar informações
        </Button>
      </footer>
    </div>
  );
}
