'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Clock3, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';
import type { PortalPedidoAgendamento, PortalVeiculo, PortalVeiculosPagina } from '@/lib/portal-contract';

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

function contrapropostaIndisponivel(pedido: PortalPedidoAgendamento) {
  return !pedido.expiraEm || Date.parse(pedido.expiraEm) <= Date.now();
}

const statusLabel: Record<PortalPedidoAgendamento['status'], string> = {
  AGUARDANDO: 'Aguardando confirmação da oficina',
  NOTIFICADO: 'Disponibilidade informada pela oficina',
  CONTRAPROPOSTO: 'Aguardando sua resposta',
  AGENDADO: 'Agendamento realizado',
  CANCELADO: 'Pedido cancelado',
  RECUSADO: 'Pedido recusado pela oficina',
  EXPIRADO: 'Pedido expirado',
};

export default function AgendamentosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [veiculos, setVeiculos] = useState<PortalVeiculo[]>([]);
  const [pedidos, setPedidos] = useState<PortalPedidoAgendamento[]>([]);
  const [veiculoId, setVeiculoId] = useState('');
  const [servicoDesejado, setServicoDesejado] = useState('');
  const [dataPreferida, setDataPreferida] = useState('');
  const [periodoPreferido, setPeriodoPreferido] = useState<'MANHA' | 'TARDE'>('MANHA');
  const [observacoes, setObservacoes] = useState('');
  const [chaveSolicitacao, setChaveSolicitacao] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [respondendo, setRespondendo] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => setDataPreferida(dataHojeEmSaoPaulo()), []);

  useEffect(() => {
    if (!oficina) return;
    const controller = new AbortController();
    async function carregar() {
      setCarregando(true);
      setErro('');
      const headers = { 'X-Portal-Vinculo': oficina!.vinculoId };
      try {
        const [pedidosResponse, veiculosResponse] = await Promise.all([
          fetch('/api/portal/agendamentos', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/veiculos?page=0&size=100', { cache: 'no-store', signal: controller.signal, headers }),
        ]);
        if (pedidosResponse.status === 401 || veiculosResponse.status === 401) {
          router.replace(`/login?next=${encodeURIComponent('/agendamentos')}`);
          return;
        }
        const [pedidosBody, veiculosBody] = await Promise.all([
          pedidosResponse.json().catch(() => null), veiculosResponse.json().catch(() => null),
        ]);
        if (!pedidosResponse.ok || !Array.isArray(pedidosBody)) {
          setErro(typeof pedidosBody?.message === 'string' ? pedidosBody.message : 'Não foi possível carregar seus pedidos.');
          return;
        }
        if (!veiculosResponse.ok || !Array.isArray(veiculosBody?.items)) {
          setErro(typeof veiculosBody?.message === 'string' ? veiculosBody.message : 'Não foi possível carregar seus veículos.');
          return;
        }
        const disponiveis = (veiculosBody as PortalVeiculosPagina).items;
        setPedidos(pedidosBody as PortalPedidoAgendamento[]);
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

      <section className="portal-appointment-list" aria-labelledby="appointment-history-heading">
        <h2 id="appointment-history-heading">Pedidos enviados</h2>
        {carregando && <p className="portal-status" role="status">Carregando pedidos…</p>}
        {!carregando && !erro && pedidos.length === 0 && <p>Nenhum pedido de agendamento enviado para esta oficina.</p>}
        {!carregando && pedidos.length > 0 && (
          <div className="portal-vehicle-list" role="list">
            {pedidos.map((pedido) => {
              const veiculo = veiculos.find((item) => item.id === pedido.veiculoId);
              const contrapropostaExpirada = pedido.status === 'CONTRAPROPOSTO' && contrapropostaIndisponivel(pedido);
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
