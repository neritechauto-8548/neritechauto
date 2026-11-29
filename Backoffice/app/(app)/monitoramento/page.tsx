'use client';

import { useQuery } from '@tanstack/react-query';
import { IconActivity, IconAlertTriangle, IconCheck, IconClock, IconWebhook } from '@tabler/icons-react';
import { api, type BackofficeMonitoring } from '@/lib/api';

export default function MonitoramentoPage() {
  const monitoramento = useQuery({ queryKey: ['backoffice', 'monitoramento'], queryFn: () => api<BackofficeMonitoring>('/v1/backoffice/monitoramento') });
  const data = monitoramento.data;
  return <>
    <div className="page-heading"><div><span className="eyebrow">OPERAÇÕES</span><h1>Monitoramento</h1><p>Health check do datasource e contagens atuais de filas administrativas.</p></div><button className="button-secondary" onClick={() => monitoramento.refetch()} disabled={monitoramento.isFetching}>Atualizar</button></div>
    {monitoramento.isError && <div className="alert error" role="alert">{monitoramento.error.message}<button onClick={() => monitoramento.refetch()}>Tentar novamente</button></div>}
    {monitoramento.isPending ? <div className="loading-table"><span className="spinner" />Verificando serviços…</div> : data && <>
      <div className="integration-grid monitor-grid">{data.componentes.map(componente => <article className="panel integration-card" key={componente.codigo}><div className="integration-card-top"><span className="integration-icon">{componente.codigo === 'POSTGRESQL' ? <IconActivity size={18} /> : <IconCheck size={18} />}</span><span className={`status-badge ${componentClass(componente.estado)}`}>{componentLabel(componente.estado)}</span></div><span className="eyebrow">{componente.verificacao.replaceAll('_', ' ')}</span><h2>{componente.nome}</h2><p>{componente.detalhe}</p></article>)}</div>
      <section className="panel monitoring-panel"><div className="support-section-heading"><div><span className="eyebrow">COBRANÇA</span><h2>Webhooks do Stripe</h2><p>Eventos na tabela durável de processamento.</p></div><span className={`status-badge ${data.webhooksStripe.disponivel ? data.webhooksStripe.estado === 'SEM_PENDENCIAS' ? 'active' : 'warning' : 'inactive'}`}>{data.webhooksStripe.disponivel ? data.webhooksStripe.estado === 'SEM_PENDENCIAS' ? 'Sem pendências agora' : 'Requer atenção' : 'Indisponível'}</span></div><div className="monitor-metric-grid"><Metric icon={<IconWebhook size={17} />} label="Recebidos" value={data.webhooksStripe.disponivel ? data.webhooksStripe.recebidos : null} /><Metric icon={<IconClock size={17} />} label="Processando" value={data.webhooksStripe.disponivel ? data.webhooksStripe.processando : null} /><Metric icon={<IconAlertTriangle size={17} />} label="Falhas" value={data.webhooksStripe.disponivel ? data.webhooksStripe.falhas : null} /><div><span>Último evento recebido</span><strong>{data.webhooksStripe.disponivel && data.webhooksStripe.ultimoRecebidoEm ? formatDateTime(data.webhooksStripe.ultimoRecebidoEm) : 'Sem dado disponível'}</strong></div></div></section>
      <section className="panel monitoring-panel"><div className="support-section-heading"><div><span className="eyebrow">ATENDIMENTO</span><h2>Fila de suporte</h2><p>Chamados em andamento e prazo padrão de atendimento.</p></div><span className={`status-badge ${data.filaSuporte.disponivel ? 'active' : 'inactive'}`}>{data.filaSuporte.disponivel ? 'Dados disponíveis' : 'Indisponível'}</span></div><div className="monitor-metric-grid"><Metric icon={<IconActivity size={17} />} label="Em aberto" value={data.filaSuporte.disponivel ? data.filaSuporte.emAberto : null} /><Metric icon={<IconAlertTriangle size={17} />} label="SLA vencido" value={data.filaSuporte.disponivel ? data.filaSuporte.slaVencido : null} /></div></section>
      <p className="integration-footnote">Esta tela consulta PostgreSQL e filas internas. Serviços externos sem health check ativo são mostrados como não verificados na tela de integrações.</p>
    </>}
  </>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | null }) { return <div className="monitor-metric"><span>{icon}{label}</span><strong>{value === null ? '—' : value.toLocaleString('pt-BR')}</strong></div>; }
function componentLabel(value: string) { return ({ OPERACIONAL: 'Operacional', INDISPONIVEL: 'Indisponível', INDETERMINADO: 'Indeterminado' } as Record<string, string>)[value] ?? value; }
function componentClass(value: string) { return value === 'OPERACIONAL' ? 'active' : value === 'INDISPONIVEL' ? 'inactive' : 'warning'; }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); }
