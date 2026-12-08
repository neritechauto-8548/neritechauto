'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {IconCalendarEvent as CalendarDays, IconClock as Clock3, IconTool as Wrench} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';
import type { PortalAgendamentoCompromisso, PortalAgendamentoHistorico, PortalCancelamento, PortalPedidoAgendamento, PortalReagendamento, PortalVeiculo, PortalVeiculosPagina } from '@/lib/portal-contract';

function dataHojeEmSaoPaulo() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function formatarData(data: string) {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHora(data: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
  }).format(new Date(data));
}

function contrapropostaIndisponivel(expiraEm: string | null) {
  return !expiraEm || Date.parse(expiraEm) <= Date.now();
}

function statusReagendamento(status: PortalReagendamento['status']) {
  const labels: Record<PortalReagendamento['status'], string> = {
    SOLICITADO: 'Aguardando análise da oficina',
    CONTRAPROPOSTO: 'Aguardando seu aceite',
    AGENDADO: 'Novo horário confirmado',
    RECUSADO: 'Solicitação recusada pela oficina',
  };
  return labels[status];
}

function statusCancelamento(status: PortalCancelamento['status']) {
  const labels: Record<PortalCancelamento['status'], string> = {
    SOLICITADO: 'Aguardando resposta da oficina',
    CANCELADO: 'Cancelamento confirmado pela oficina',
    RECUSADO: 'Pedido recusado; agendamento mantido',
  };
  return labels[status];
}

const statusLabel: Record<PortalPedidoAgendamento['status'], string> = {
  AGUARDANDO: 'Aguardando confirmação da oficina',
  NOTIFICADO: 'Disponibilidade informada pela oficina',
  CONTRAPROPOSTO: 'Aguardando sua resposta',
  AGENDADO: 'Agendamento realizado',
  CONCLUIDO: 'Atendimento concluído pela oficina',
  NAO_COMPARECEU: 'Registrado pela oficina: não compareceu',
  CANCELADO: 'Pedido cancelado',
  RECUSADO: 'Pedido recusado pela oficina',
  EXPIRADO: 'Pedido expirado',
};

const statusHistoricoLabel: Record<PortalAgendamentoHistorico['status'], string> = {
  CONCLUIDO: 'Atendimento concluído pela oficina',
  NAO_COMPARECEU: 'Registrado pela oficina: não compareceu',
};

export default function AgendamentosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [veiculos, setVeiculos] = useState<PortalVeiculo[]>([]);
  const [pedidos, setPedidos] = useState<PortalPedidoAgendamento[]>([]);
  const [compromissos, setCompromissos] = useState<PortalAgendamentoCompromisso[]>([]);
  const [historico, setHistorico] = useState<PortalAgendamentoHistorico[]>([]);
  const [reagendamentos, setReagendamentos] = useState<PortalReagendamento[]>([]);
  const [cancelamentos, setCancelamentos] = useState<PortalCancelamento[]>([]);
  const [veiculoId, setVeiculoId] = useState('');
  const [servicoDesejado, setServicoDesejado] = useState('');
  const [dataPreferida, setDataPreferida] = useState('');
  const [periodoPreferido, setPeriodoPreferido] = useState<'MANHA' | 'TARDE'>('MANHA');
  const [observacoes, setObservacoes] = useState('');
  const [chaveSolicitacao, setChaveSolicitacao] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [respondendo, setRespondendo] = useState<string | null>(null);
  const [agendamentoSelecionado, setAgendamentoSelecionado] = useState<PortalAgendamentoCompromisso | null>(null);
  const [dataReagendamento, setDataReagendamento] = useState('');
  const [horaReagendamento, setHoraReagendamento] = useState('');
  const [motivoReagendamento, setMotivoReagendamento] = useState('');
  const [observacoesReagendamento, setObservacoesReagendamento] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [erroReagendamento, setErroReagendamento] = useState('');
  const [sucessoReagendamento, setSucessoReagendamento] = useState('');
  const [cancelamentoSelecionado, setCancelamentoSelecionado] = useState<PortalAgendamentoCompromisso | null>(null);
  const [observacaoCancelamento, setObservacaoCancelamento] = useState('');
  const [erroCancelamento, setErroCancelamento] = useState('');
  const [sucessoCancelamento, setSucessoCancelamento] = useState('');

  useEffect(() => setDataPreferida(dataHojeEmSaoPaulo()), []);

  useEffect(() => {
    if (!oficina) return;
    const controller = new AbortController();
    async function carregar() {
      setCarregando(true);
      setErro('');
      const headers = { 'X-Portal-Vinculo': oficina!.vinculoId };
      try {
        const [pedidosResponse, veiculosResponse, compromissosResponse, historicoResponse, reagendamentosResponse, cancelamentosResponse] = await Promise.all([
          fetch('/api/portal/agendamentos', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/veiculos?page=0&size=100', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/agendamentos/compromissos', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/agendamentos/historico', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/agendamentos/reagendamentos', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/agendamentos/cancelamentos', { cache: 'no-store', signal: controller.signal, headers }),
        ]);
        if ([pedidosResponse, veiculosResponse, compromissosResponse, historicoResponse, reagendamentosResponse, cancelamentosResponse].some((response) => response.status === 401)) {
          router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
          return;
        }
        const [pedidosBody, veiculosBody, compromissosBody, historicoBody, reagendamentosBody, cancelamentosBody] = await Promise.all([
          pedidosResponse.json().catch(() => null), veiculosResponse.json().catch(() => null),
          compromissosResponse.json().catch(() => null), historicoResponse.json().catch(() => null),
          reagendamentosResponse.json().catch(() => null),
          cancelamentosResponse.json().catch(() => null),
        ]);
        if (!pedidosResponse.ok || !Array.isArray(pedidosBody)) {
          setErro(typeof pedidosBody?.message === 'string' ? pedidosBody.message : 'Não foi possível carregar seus pedidos.');
          return;
        }
        if (!veiculosResponse.ok || !Array.isArray(veiculosBody?.items)) {
          setErro(typeof veiculosBody?.message === 'string' ? veiculosBody.message : 'Não foi possível carregar seus veículos.');
          return;
        }
        if (!compromissosResponse.ok || !Array.isArray(compromissosBody)) {
          setErro(typeof compromissosBody?.message === 'string' ? compromissosBody.message : 'Não foi possível carregar seus próximos agendamentos.');
          return;
        }
        if (!historicoResponse.ok || !Array.isArray(historicoBody)) {
          setErro(typeof historicoBody?.message === 'string' ? historicoBody.message : 'Não foi possível carregar seu histórico de agendamentos.');
          return;
        }
        if (!reagendamentosResponse.ok || !Array.isArray(reagendamentosBody)) {
          setErro(typeof reagendamentosBody?.message === 'string' ? reagendamentosBody.message : 'Não foi possível carregar suas solicitações de reagendamento.');
          return;
        }
        if (!cancelamentosResponse.ok || !Array.isArray(cancelamentosBody)) {
          setErro(typeof cancelamentosBody?.message === 'string' ? cancelamentosBody.message : 'Não foi possível carregar suas solicitações de cancelamento.');
          return;
        }
        const disponiveis = (veiculosBody as PortalVeiculosPagina).items;
        setPedidos(pedidosBody as PortalPedidoAgendamento[]);
        setCompromissos(compromissosBody as PortalAgendamentoCompromisso[]);
        setHistorico(historicoBody as PortalAgendamentoHistorico[]);
        setReagendamentos(reagendamentosBody as PortalReagendamento[]);
        setCancelamentos(cancelamentosBody as PortalCancelamento[]);
        setVeiculos(disponiveis);
        setVeiculoId((current) => current || disponiveis[0]?.id || '');
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return;
        setErro('Falha de conexão ao carregar seus agendamentos. Tente novamente.');
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }
    void carregar();
    return () => controller.abort();
  }, [oficina, router]);

  async function solicitar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!oficina || enviando) return;
    setEnviando(true);
    setErro('');
    setSucesso('');
    const idempotencyKey = chaveSolicitacao || crypto.randomUUID();
    setChaveSolicitacao(idempotencyKey);
    try {
      const response = await fetch('/api/portal/agendamentos', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId,
          'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ veiculoId, servicoDesejado, dataPreferida, periodoPreferido, observacoes }),
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErro(typeof body?.message === 'string' ? body.message : 'Não foi possível enviar seu pedido. Confira os dados.');
        return;
      }
      setPedidos((anteriores) => [body as PortalPedidoAgendamento, ...anteriores]);
      setServicoDesejado('');
      setObservacoes('');
      setDataPreferida(dataHojeEmSaoPaulo());
      setChaveSolicitacao('');
      setSucesso('Pedido enviado. A oficina precisa confirmar pelo Portal; este pedido ainda não reserva um horário.');
    } catch {
      setErro('Falha de conexão ao enviar seu pedido. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  async function aceitarContraproposta(pedido: PortalPedidoAgendamento) {
    if (!oficina || respondendo) return;
    setRespondendo(pedido.id);
    setErro('');
    setSucesso('');
    try {
      const response = await fetch(`/api/portal/agendamentos/${encodeURIComponent(pedido.id)}/aceitar-contraproposta`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId },
        body: JSON.stringify({ versaoProposta: pedido.versao }),
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409) {
          const atualizados = await fetch('/api/portal/agendamentos', {
            cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId },
          });
          const lista = await atualizados.json().catch(() => null);
          if (atualizados.ok && Array.isArray(lista)) setPedidos(lista as PortalPedidoAgendamento[]);
          setErro('A proposta mudou ou não está mais disponível. Confira a opção atual antes de responder.');
        } else {
          setErro(typeof body?.message === 'string' ? body.message : 'Não foi possível aceitar a contraproposta.');
        }
        return;
      }
      const atualizado = body as PortalPedidoAgendamento;
      setPedidos((anteriores) => anteriores.map((item) => item.id === atualizado.id ? atualizado : item));
      setSucesso('Contraproposta aceita. O horário foi confirmado na agenda da oficina.');
    } catch {
      setErro('Falha de conexão. Atualize os pedidos antes de tentar novamente.');
    } finally {
      setRespondendo(null);
    }
  }

  function abrirReagendamento(compromisso: PortalAgendamentoCompromisso) {
    setErro('');
    setSucesso('');
    setErroReagendamento('');
    setSucessoReagendamento('');
    setAgendamentoSelecionado(compromisso);
    setDataReagendamento('');
    setHoraReagendamento('');
    setMotivoReagendamento('');
    setObservacoesReagendamento('');
  }

  async function solicitarReagendamento(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!oficina || !agendamentoSelecionado || respondendo) return;
    setRespondendo(agendamentoSelecionado.id);
    setErroReagendamento('');
    setSucessoReagendamento('');
    try {
      const response = await fetch(`/api/portal/agendamentos/${encodeURIComponent(agendamentoSelecionado.id)}/reagendamentos`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId },
        body: JSON.stringify({ dataPreferida: dataReagendamento, horaPreferida: horaReagendamento,
          motivo: motivoReagendamento, observacoes: observacoesReagendamento }),
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErroReagendamento(typeof body?.message === 'string' ? body.message : 'Não foi possível solicitar o reagendamento. Atualize os dados e tente novamente.');
        if (response.status === 409) {
          const atualizados = await fetch('/api/portal/agendamentos/reagendamentos', { cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId } });
          const lista = await atualizados.json().catch(() => null);
          if (atualizados.ok && Array.isArray(lista)) setReagendamentos(lista as PortalReagendamento[]);
        }
        return;
      }
      const pedido = body as PortalReagendamento;
      setReagendamentos((anteriores) => [pedido, ...anteriores]);
      setCompromissos((anteriores) => anteriores.map((item) => item.id === pedido.agendamentoOriginalId
        ? { ...item, reagendamentoEmAberto: true } : item));
      setAgendamentoSelecionado(null);
      setSucessoReagendamento('Solicitação enviada. O horário atual continua confirmado até a oficina concluir a análise.');
    } catch {
      setErroReagendamento('Falha de conexão. Atualize seus agendamentos antes de tentar novamente.');
    } finally {
      setRespondendo(null);
    }
  }

  async function aceitarReagendamento(pedido: PortalReagendamento) {
    if (!oficina || respondendo || pedido.status !== 'CONTRAPROPOSTO' || contrapropostaIndisponivel(pedido.expiraEm)) return;
    setRespondendo(pedido.id);
    setErroReagendamento('');
    setSucessoReagendamento('');
    try {
      const response = await fetch(`/api/portal/agendamentos/reagendamentos/${encodeURIComponent(pedido.id)}/aceitar`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId },
        body: JSON.stringify({ versaoProposta: pedido.versao }),
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErroReagendamento(typeof body?.message === 'string' ? body.message : 'Não foi possível aceitar esta opção. Atualize os pedidos antes de tentar novamente.');
        if (response.status === 409) {
          const atualizados = await fetch('/api/portal/agendamentos/reagendamentos', { cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId } });
          const lista = await atualizados.json().catch(() => null);
          if (atualizados.ok && Array.isArray(lista)) setReagendamentos(lista as PortalReagendamento[]);
        }
        return;
      }
      const atualizado = body as PortalReagendamento;
      setReagendamentos((anteriores) => anteriores.map((item) => item.id === atualizado.id ? atualizado : item));
      const compromissosResponse = await fetch('/api/portal/agendamentos/compromissos', { cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId } });
      const compromissosBody = await compromissosResponse.json().catch(() => null);
      if (compromissosResponse.ok && Array.isArray(compromissosBody)) setCompromissos(compromissosBody as PortalAgendamentoCompromisso[]);
      setSucessoReagendamento('Opção aceita. O novo horário foi confirmado e o anterior foi liberado.');
    } catch {
      setErroReagendamento('Falha de conexão. Atualize seus agendamentos antes de tentar novamente.');
    } finally {
      setRespondendo(null);
    }
  }

  function abrirCancelamento(compromisso: PortalAgendamentoCompromisso) {
    setCancelamentoSelecionado(compromisso);
    setObservacaoCancelamento('');
    setErroCancelamento('');
    setSucessoCancelamento('');
  }

  async function solicitarCancelamento(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!oficina || !cancelamentoSelecionado || respondendo) return;
    setRespondendo(cancelamentoSelecionado.id);
    setErroCancelamento('');
    setSucessoCancelamento('');
    try {
      const response = await fetch(`/api/portal/agendamentos/${encodeURIComponent(cancelamentoSelecionado.id)}/cancelamentos`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId },
        body: JSON.stringify({ observacao: observacaoCancelamento }),
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErroCancelamento(typeof body?.message === 'string' ? body.message : 'Não foi possível solicitar o cancelamento. Atualize os dados e tente novamente.');
        if (response.status === 409) {
          const atualizados = await fetch('/api/portal/agendamentos/cancelamentos', { cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId } });
          const lista = await atualizados.json().catch(() => null);
          if (atualizados.ok && Array.isArray(lista)) setCancelamentos(lista as PortalCancelamento[]);
        }
        return;
      }
      const pedido = body as PortalCancelamento;
      setCancelamentos((anteriores) => [pedido, ...anteriores.filter((item) => item.id !== pedido.id)]);
      setCancelamentoSelecionado(null);
      setSucessoCancelamento('Pedido enviado. O agendamento continua confirmado até a oficina responder.');
    } catch {
      setErroCancelamento('Falha de conexão. Atualize seus agendamentos antes de tentar novamente.');
    } finally {
      setRespondendo(null);
    }
  }

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Agendamentos</h1>
        <p className="portal-page-intro">Peça um horário de preferência e acompanhe a resposta da oficina. O horário só é confirmado depois da análise da equipe.</p>
      </div>

      <Card aria-labelledby="appointment-request-heading" className="portal-empty-card">
        <CardContent>
          <span className="portal-icon-tile"><CalendarDays size={20} aria-hidden="true" /></span>
          <h2 id="appointment-request-heading">Solicitar agendamento</h2>
          <p>Escolha o veículo, o serviço, uma data e o período de preferência. Este pedido não reserva automaticamente um horário.</p>
          <form className="portal-appointment-form" onSubmit={(event) => void solicitar(event)}>
            <label htmlFor="agendamento-veiculo">Veículo autorizado</label>
            <select id="agendamento-veiculo" required value={veiculoId} onChange={(event) => { setVeiculoId(event.target.value); setChaveSolicitacao(''); }} disabled={carregando || enviando || veiculos.length === 0}>
              {veiculos.length === 0 && <option value="">Nenhum veículo disponível</option>}
              {veiculos.map((veiculo) => (
                <option key={veiculo.id} value={veiculo.id}>
                  {[veiculo.placa, veiculo.marca, veiculo.modelo].filter(Boolean).join(' · ') || 'Veículo autorizado'}
                </option>
              ))}
            </select>

            <label htmlFor="agendamento-servico">Serviço desejado</label>
            <input id="agendamento-servico" value={servicoDesejado} maxLength={500} required disabled={enviando}
              onChange={(event) => { setServicoDesejado(event.target.value); setChaveSolicitacao(''); }} placeholder="Ex.: revisão preventiva" />

            <div className="portal-appointment-fields">
              <div>
                <label htmlFor="agendamento-data">Data de preferência</label>
                <input id="agendamento-data" type="date" value={dataPreferida} min={dataHojeEmSaoPaulo()} required disabled={enviando}
                  onChange={(event) => { setDataPreferida(event.target.value); setChaveSolicitacao(''); }} />
              </div>
              <div>
                <label htmlFor="agendamento-periodo">Período</label>
                <select id="agendamento-periodo" value={periodoPreferido} disabled={enviando}
                  onChange={(event) => { setPeriodoPreferido(event.target.value as 'MANHA' | 'TARDE'); setChaveSolicitacao(''); }}>
                  <option value="MANHA">Manhã</option>
                  <option value="TARDE">Tarde</option>
                </select>
              </div>
            </div>

            <label htmlFor="agendamento-observacoes">Observações <span>(opcional)</span></label>
            <textarea id="agendamento-observacoes" value={observacoes} maxLength={2000} rows={4} disabled={enviando}
              onChange={(event) => { setObservacoes(event.target.value); setChaveSolicitacao(''); }} placeholder="Conte algo que ajude a oficina a entender o pedido." />

            {erro && <div className="portal-error" role="alert">{erro}</div>}
            {sucesso && <p className="portal-success" role="status">{sucesso}</p>}
            <Button type="submit" disabled={carregando || enviando || veiculos.length === 0 || !dataPreferida}>
              {enviando ? 'Enviando pedido…' : 'Enviar pedido'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="portal-appointment-list" aria-labelledby="upcoming-appointments-heading">
        <h2 id="upcoming-appointments-heading">Próximos agendamentos</h2>
        {carregando && <p className="portal-status" role="status">Carregando agendamentos…</p>}
        {!carregando && !erro && compromissos.length === 0 && <p>Nenhum próximo agendamento confirmado para esta oficina.</p>}
        {!carregando && compromissos.length > 0 && <div className="portal-vehicle-list" role="list">
          {compromissos.map((compromisso) => {
            const veiculo = veiculos.find((item) => item.id === compromisso.veiculoId);
            return <Card key={compromisso.id} role="listitem" data-testid={`portal-compromisso-${compromisso.id}`}>
              <CardContent><span className="portal-icon-tile"><CalendarDays size={20} aria-hidden="true" /></span>
                <div className="portal-vehicle-copy">
                  <h3>{compromisso.numeroAgendamento}</h3>
                  <p>{[veiculo?.marca, veiculo?.modelo, compromisso.placa].filter(Boolean).join(' · ')}</p>
                  <p><time dateTime={`${compromisso.dataAgendamento}T${compromisso.horaInicio}`}>{formatarData(compromisso.dataAgendamento)} · {compromisso.horaInicio.slice(0, 5)}–{compromisso.horaFim.slice(0, 5)}</time></p>
                  {compromisso.servicosSolicitados && <p>{compromisso.servicosSolicitados}</p>}
                  {cancelamentos.some((pedido) => pedido.agendamentoId === compromisso.id && pedido.status === 'SOLICITADO')
                    ? <p role="status">Pedido de cancelamento enviado. Seu horário continua confirmado até a resposta da oficina.</p>
                    : compromisso.reagendamentoEmAberto
                    ? <p role="status">Há uma solicitação de reagendamento em análise. Seu horário atual continua confirmado.</p>
                    : <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => abrirReagendamento(compromisso)}>Solicitar reagendamento</Button><Button type="button" variant="secondary" onClick={() => abrirCancelamento(compromisso)}>Solicitar cancelamento</Button></div>}
                  {agendamentoSelecionado?.id === compromisso.id && <form className="portal-appointment-form mt-4" onSubmit={(event) => void solicitarReagendamento(event)} aria-label={`Solicitar reagendamento de ${compromisso.numeroAgendamento}`}>
                    <p>O horário atual será mantido enquanto a oficina analisa seu pedido.</p>
                    <label htmlFor={`reagendamento-data-${compromisso.id}`}>Nova data de preferência</label>
                    <input id={`reagendamento-data-${compromisso.id}`} type="date" min={dataHojeEmSaoPaulo()} value={dataReagendamento} required disabled={respondendo !== null} onChange={(event) => setDataReagendamento(event.target.value)} />
                    <label htmlFor={`reagendamento-hora-${compromisso.id}`}>Novo horário de preferência</label>
                    <input id={`reagendamento-hora-${compromisso.id}`} type="time" value={horaReagendamento} required disabled={respondendo !== null} onChange={(event) => setHoraReagendamento(event.target.value)} />
                    <label htmlFor={`reagendamento-motivo-${compromisso.id}`}>Motivo</label>
                    <input id={`reagendamento-motivo-${compromisso.id}`} value={motivoReagendamento} maxLength={1000} required disabled={respondendo !== null} onChange={(event) => setMotivoReagendamento(event.target.value)} />
                    <label htmlFor={`reagendamento-observacoes-${compromisso.id}`}>Observações <span>(opcional)</span></label>
                    <textarea id={`reagendamento-observacoes-${compromisso.id}`} value={observacoesReagendamento} maxLength={2000} rows={3} disabled={respondendo !== null} onChange={(event) => setObservacoesReagendamento(event.target.value)} />
                    <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" disabled={respondendo !== null} onClick={() => setAgendamentoSelecionado(null)}>Cancelar</Button>
                      <Button type="submit" disabled={respondendo !== null || !dataReagendamento || !horaReagendamento || !motivoReagendamento.trim()}>{respondendo === compromisso.id ? 'Enviando…' : 'Enviar solicitação'}</Button></div>
                  </form>}
                  {cancelamentoSelecionado?.id === compromisso.id && <form className="portal-appointment-form mt-4" onSubmit={(event) => void solicitarCancelamento(event)} aria-label={`Solicitar cancelamento de ${compromisso.numeroAgendamento}`}>
                    <p>Este pedido não cancela o compromisso. O horário segue confirmado até a oficina responder.</p>
                    <label htmlFor={`cancelamento-observacao-${compromisso.id}`}>Observação <span>(opcional)</span></label>
                    <textarea id={`cancelamento-observacao-${compromisso.id}`} value={observacaoCancelamento} maxLength={1000} rows={3} disabled={respondendo !== null} onChange={(event) => setObservacaoCancelamento(event.target.value)} />
                    {erroCancelamento && <div className="portal-error" role="alert">{erroCancelamento}</div>}
                    <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" disabled={respondendo !== null} onClick={() => setCancelamentoSelecionado(null)}>Voltar</Button><Button type="submit" disabled={respondendo !== null}>{respondendo === compromisso.id ? 'Enviando…' : 'Enviar pedido de cancelamento'}</Button></div>
                  </form>}
                </div>
              </CardContent>
            </Card>;
          })}
        </div>}
      </section>

      <section className="portal-appointment-list" aria-labelledby="completed-appointments-heading">
        <h2 id="completed-appointments-heading">Histórico de agendamentos</h2>
        {carregando && <p className="portal-status" role="status">Carregando histórico…</p>}
        {!carregando && !erro && historico.length === 0 && <p>Nenhum atendimento concluído ou não comparecimento registrado para esta oficina.</p>}
        {!carregando && historico.length > 0 && <div className="portal-vehicle-list" role="list">
          {historico.map((agendamento) => {
            const veiculo = veiculos.find((item) => item.id === agendamento.veiculoId);
            return <Card key={agendamento.id} role="listitem" data-testid={`portal-agendamento-historico-${agendamento.id}`}>
              <CardContent><span className="portal-icon-tile"><Clock3 size={20} aria-hidden="true" /></span>
                <div className="portal-vehicle-copy">
                  <h3>{agendamento.numeroAgendamento}</h3>
                  <p>{[veiculo?.marca, veiculo?.modelo, agendamento.placa].filter(Boolean).join(' · ')}</p>
                  <p><time dateTime={`${agendamento.dataAgendamento}T${agendamento.horaInicio}`}>{formatarData(agendamento.dataAgendamento)} · {agendamento.horaInicio.slice(0, 5)}–{agendamento.horaFim.slice(0, 5)}</time></p>
                  {agendamento.servicosSolicitados && <p>{agendamento.servicosSolicitados}</p>}
                  <p role="status">{statusHistoricoLabel[agendamento.status]}</p>
                </div>
              </CardContent>
            </Card>;
          })}
        </div>}
      </section>

      <section className="portal-appointment-list" aria-labelledby="cancellation-history-heading">
        <h2 id="cancellation-history-heading">Solicitações de cancelamento</h2>
        {erroCancelamento && <div className="portal-error" role="alert">{erroCancelamento}</div>}
        {sucessoCancelamento && <p className="portal-success" role="status">{sucessoCancelamento}</p>}
        {!carregando && cancelamentos.length === 0 && <p>Nenhuma solicitação de cancelamento enviada para esta oficina.</p>}
        {!carregando && cancelamentos.length > 0 && <div className="portal-vehicle-list" role="list">
          {cancelamentos.map((pedido) => <Card key={pedido.id} role="listitem" data-testid={`portal-cancelamento-${pedido.id}`}>
            <CardContent><span className="portal-icon-tile"><Clock3 size={20} aria-hidden="true" /></span>
              <div className="portal-vehicle-copy">
                <h3>Cancelamento · {pedido.numeroAgendamento}</h3>
                <p>{pedido.placa} · {formatarData(pedido.dataAgendamento)} · {pedido.horaInicio.slice(0, 5)}–{pedido.horaFim.slice(0, 5)}</p>
                {pedido.observacao && <p>{pedido.observacao}</p>}
                <p role="status">{statusCancelamento(pedido.status)}</p>
              </div>
            </CardContent>
          </Card>)}
        </div>}
      </section>

      <section className="portal-appointment-list" aria-labelledby="reschedule-history-heading">
        <h2 id="reschedule-history-heading">Solicitações de reagendamento</h2>
        {erroReagendamento && <div className="portal-error" role="alert">{erroReagendamento}</div>}
        {sucessoReagendamento && <p className="portal-success" role="status">{sucessoReagendamento}</p>}
        {!carregando && !erro && reagendamentos.length === 0 && <p>Nenhuma solicitação de reagendamento enviada para esta oficina.</p>}
        {!carregando && reagendamentos.length > 0 && <div className="portal-vehicle-list" role="list">
          {reagendamentos.map((pedido) => {
            const compromisso = compromissos.find((item) => item.id === pedido.agendamentoOriginalId);
            const expirada = pedido.status === 'CONTRAPROPOSTO' && contrapropostaIndisponivel(pedido.expiraEm);
            return <Card key={pedido.id} role="listitem" data-testid={`portal-reagendamento-${pedido.id}`}>
              <CardContent><span className="portal-icon-tile"><Clock3 size={20} aria-hidden="true" /></span>
                <div className="portal-vehicle-copy">
                  <h3>Reagendamento · {compromisso?.numeroAgendamento ?? `Agendamento ${pedido.agendamentoOriginalId}`}</h3>
                  <p>Horário atual: {formatarData(pedido.dataOriginal)} · {pedido.horaOriginal.slice(0, 5)}–{pedido.horaFimOriginal.slice(0, 5)}</p>
                  <p>Solicitado: {formatarData(pedido.dataPreferida)} · {pedido.horaPreferida.slice(0, 5)}</p>
                  <p>Motivo: {pedido.motivo}</p>
                  {pedido.observacoes && <p>{pedido.observacoes}</p>}
                  {pedido.dataContraproposta && pedido.horaInicioContraproposta && pedido.horaFimContraproposta && <div className="mt-2 grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <p className="m-0 text-sm text-amber-950">Opção da oficina: {formatarData(pedido.dataContraproposta)} · {pedido.horaInicioContraproposta.slice(0, 5)}–{pedido.horaFimContraproposta.slice(0, 5)}</p>
                    {pedido.expiraEm && <p className="m-0 text-sm text-amber-950">Disponível até {formatarDataHora(pedido.expiraEm)} (horário de Brasília).</p>}
                    {pedido.status === 'CONTRAPROPOSTO' && <Button type="button" disabled={respondendo !== null || expirada} onClick={() => void aceitarReagendamento(pedido)}>{respondendo === pedido.id ? 'Confirmando…' : expirada ? 'Opção não disponível' : 'Aceitar novo horário'}</Button>}
                  </div>}
                  <p role="status">{expirada ? 'Contraproposta expirada. O agendamento atual continua confirmado.' : statusReagendamento(pedido.status)}</p>
                </div>
              </CardContent>
            </Card>;
          })}
        </div>}
      </section>

      <section className="portal-appointment-list" aria-labelledby="appointment-history-heading">
        <h2 id="appointment-history-heading">Pedidos enviados</h2>
        {carregando && <p className="portal-status" role="status">Carregando pedidos…</p>}
        {!carregando && !erro && pedidos.length === 0 && <p>Nenhum pedido de agendamento enviado para esta oficina.</p>}
        {!carregando && pedidos.length > 0 && (
          <div className="portal-vehicle-list" role="list">
            {pedidos.map((pedido) => {
              const veiculo = veiculos.find((item) => item.id === pedido.veiculoId);
              const contrapropostaExpirada = pedido.status === 'CONTRAPROPOSTO' && contrapropostaIndisponivel(pedido.expiraEm);
              return (
                <Card key={pedido.id} role="listitem" data-testid={`portal-agendamento-${pedido.id}`} aria-label={`Pedido ${formatarData(pedido.dataPreferida)}`}>
                  <CardContent>
                    <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
                    <div className="portal-vehicle-copy">
                      <h3>{pedido.servicoDesejado}</h3>
                      <p>{[veiculo?.marca, veiculo?.modelo, veiculo?.placa].filter(Boolean).join(' · ') || 'Veículo autorizado'}</p>
                      <p><time dateTime={pedido.dataPreferida}>Preferência: {formatarData(pedido.dataPreferida)} · {pedido.periodoPreferido === 'MANHA' ? 'Manhã' : pedido.periodoPreferido === 'TARDE' ? 'Tarde' : 'Outro período'}</time></p>
                      {pedido.dataAgendamento && pedido.horaInicio && pedido.horaFim && (
                        <p><time dateTime={`${pedido.dataAgendamento}T${pedido.horaInicio}`}>Agendado para: {formatarData(pedido.dataAgendamento)} · {pedido.horaInicio.slice(0, 5)}–{pedido.horaFim.slice(0, 5)}</time></p>
                      )}
                      {pedido.status === 'CONTRAPROPOSTO' && pedido.dataContraproposta && pedido.horaInicioContraproposta && pedido.horaFimContraproposta && (
                        <div className="mt-2 grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3" aria-label="Contraproposta da oficina">
                          <p className="m-0 text-sm leading-6 text-amber-950"><time dateTime={`${pedido.dataContraproposta}T${pedido.horaInicioContraproposta}`}>
                            Opção da oficina: {formatarData(pedido.dataContraproposta)} · {pedido.horaInicioContraproposta.slice(0, 5)}–{pedido.horaFimContraproposta.slice(0, 5)}
                          </time></p>
                          {pedido.expiraEm ? <p className="m-0 text-sm text-amber-950">Disponível até {formatarDataHora(pedido.expiraEm)} (horário de Brasília).</p> :
                            <p className="m-0 text-sm text-amber-950">Esta opção não tem prazo de aceite. Peça à oficina que envie novamente uma contraproposta.</p>}
                          <Button type="button" disabled={respondendo !== null || contrapropostaExpirada} onClick={() => void aceitarContraproposta(pedido)}>
                            {respondendo === pedido.id ? 'Confirmando…' : contrapropostaExpirada ? 'Opção não disponível' : 'Aceitar horário proposto'}
                          </Button>
                        </div>
                      )}
                      {pedido.observacoes && <p>{pedido.observacoes}</p>}
                      <p><Clock3 size={14} aria-hidden="true" /> {contrapropostaExpirada ? 'Contraproposta expirada ou prazo ausente' : statusLabel[pedido.status]}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
