'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconAlertTriangle, IconBan, IconBuilding, IconCalendarPlus, IconCircleCheck, IconCreditCard, IconInfoCircle, IconTrendingUp } from '@tabler/icons-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type DashboardMetrics } from '@/lib/api';

export default function DashboardPage() {
  const [agrupamento, setAgrupamento] = useState<DashboardMetrics['agrupamento']>('MES');
  const metrics = useQuery({ queryKey: ['backoffice', 'dashboard', agrupamento], queryFn: () => api<DashboardMetrics>(`/v1/backoffice/dashboard/metrics?agrupamento=${agrupamento}`) });
  const data = metrics.data;
  const periodoLabel = { DIA: 'últimos 30 dias', SEMANA: 'últimas 12 semanas', MES: 'últimos 12 meses', ANO: 'últimos 5 anos' }[agrupamento];

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA NERITECH AUTO</span><h1>Visão geral</h1><p>Acompanhamento administrativo das oficinas cadastradas.</p></div></div>
    {metrics.isError && <div className="alert error" role="alert">{metrics.error.message}<button onClick={() => metrics.refetch()}>Tentar novamente</button></div>}
    <section className="metrics-grid" aria-label="Indicadores da plataforma">
      <Metric title="Oficinas cadastradas" value={data?.totalOficinas} icon={<IconBuilding />} loading={metrics.isPending} />
      <Metric title="Ativas operacionalmente" value={data?.oficinasOperacionalmenteAtivas} icon={<IconCircleCheck />} loading={metrics.isPending} />
      <Metric title="Acesso liberado" value={data?.oficinasComAcessoLiberado} icon={<IconCircleCheck />} loading={metrics.isPending} />
      <Metric title="Em avaliação" value={data?.oficinasEmAvaliacao} icon={<IconCalendarPlus />} loading={metrics.isPending} />
      <Metric title="Assinaturas pagantes" value={data?.oficinasPagantes} icon={<IconCreditCard />} loading={metrics.isPending} />
      <Metric title="Inadimplentes" value={data?.oficinasInadimplentes} icon={<IconAlertTriangle />} loading={metrics.isPending} />
      <Metric title="Suspensas" value={data?.oficinasSuspensas} icon={<IconBan />} loading={metrics.isPending} />
      <Metric title="MRR em BRL" value={data?.metricasComerciaisDisponiveis ? data.mrrBrl : undefined} icon={<IconTrendingUp />} loading={metrics.isPending} currency />
      <Metric title="Recebido acumulado em BRL" value={data?.metricasComerciaisDisponiveis ? data.receitaRecebidaBrl : undefined} icon={<IconCreditCard />} loading={metrics.isPending} currency />
      <Metric title="Novas hoje" value={data?.novosCadastrosHoje} icon={<IconCalendarPlus />} loading={metrics.isPending} />
      <Metric title="Novas neste mês" value={data?.novosCadastrosNoMes} icon={<IconCalendarPlus />} loading={metrics.isPending} />
    </section>
    {data && <section className="dashboard-trends" aria-label={`Evolução ${periodoLabel}`}>
      <div className="dashboard-trend-filter"><label htmlFor="dashboard-period">Agrupar por</label><select id="dashboard-period" className="catalog-select" value={agrupamento} onChange={event => setAgrupamento(event.target.value as DashboardMetrics['agrupamento'])}><option value="DIA">Dia · 30 dias</option><option value="SEMANA">Semana · 12 semanas</option><option value="MES">Mês · 12 meses</option><option value="ANO">Ano · 5 anos</option></select></div>
      <article className="panel dashboard-trend-card"><div className="dashboard-trend-heading"><div><h2>Novas oficinas</h2><p>Cadastros nos {periodoLabel}.</p></div><Link href="/empresas">Ver oficinas</Link></div><div className="dashboard-trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.serieTemporal} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke="#e3e8ef" strokeDasharray="3 3" /><XAxis dataKey="competencia" tickFormatter={value => formatCompetencia(String(value), agrupamento)} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip labelFormatter={value => formatCompetencia(String(value), agrupamento)} formatter={value => [Number(value).toLocaleString('pt-BR'), 'Novas oficinas']} /><Area type="monotone" dataKey="novosCadastros" name="Novas oficinas" stroke="#3978cf" fill="#3978cf" fillOpacity={0.14} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></article>
      <article className="panel dashboard-trend-card"><div className="dashboard-trend-heading"><div><h2>Receita recebida</h2><p>Faturas pagas em BRL nos {periodoLabel}.</p></div><Link href="/financeiro">Ver financeiro</Link></div><div className="dashboard-trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.serieTemporal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid stroke="#e3e8ef" strokeDasharray="3 3" /><XAxis dataKey="competencia" tickFormatter={value => formatCompetencia(String(value), agrupamento)} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis tickFormatter={value => formatCompactMoney(Number(value))} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip labelFormatter={value => formatCompetencia(String(value), agrupamento)} formatter={value => [formatMoney(Number(value)), 'Recebido']} /><Area type="monotone" dataKey="receitaRecebidaBrl" name="Receita recebida" stroke="#16865a" fill="#16865a" fillOpacity={0.12} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></article>
    </section>}
    {data?.comparacao && <section className="dashboard-comparison-grid" aria-label="Comparação com o período anterior">
      <article className="panel dashboard-comparison-card"><div><h2>Novos cadastros</h2><small>Janela atual · {periodoLabel}</small></div><strong>{data.comparacao.novosCadastrosAtual.toLocaleString('pt-BR')}</strong><p>Período anterior: {data.comparacao.novosCadastrosAnterior.toLocaleString('pt-BR')}</p><ComparisonChange atual={data.comparacao.novosCadastrosAtual} anterior={data.comparacao.novosCadastrosAnterior} /></article>
      <article className="panel dashboard-comparison-card"><div><h2>Receita recebida em BRL</h2><small>Pagamentos confirmados · {periodoLabel}</small></div><strong>{formatMoney(data.comparacao.receitaAtualBrl)}</strong><p>Período anterior: {formatMoney(data.comparacao.receitaAnteriorBrl)}</p><ComparisonChange atual={data.comparacao.receitaAtualBrl} anterior={data.comparacao.receitaAnteriorBrl} /></article>
    </section>}
    {data && data.metricasComerciaisDisponiveis && <section className="panel phase-note"><span className="phase-icon"><IconInfoCircle size={19} /></span><div><h2>Leitura financeira</h2><p>MRR normaliza assinaturas mensais e anuais ativas em BRL, aplica o desconto registrado e exclui avaliações e isenções internas. Receita recebida soma faturas pagas em BRL. Outras moedas não são convertidas; taxas, reembolsos, churn e conversão ainda dependem de conciliação completa.</p><small>ARR em BRL: {formatMoney(data.arrBrl)} · Ticket médio mensal em BRL: {formatMoney(data.ticketMedioBrl)} · Vencimentos próximos: {data.assinaturasProximasVencimento.toLocaleString('pt-BR')}</small></div><IconCreditCard className="phase-watermark" size={30} /></section>}
    {data && !data.metricasComerciaisDisponiveis && <section className="panel phase-note"><span className="phase-icon"><IconInfoCircle size={19} /></span><div><h2>Indicadores comerciais indisponíveis</h2><p>Os dados necessários não estão disponíveis para cálculo. Nenhum valor estimado é exibido.</p></div><IconCreditCard className="phase-watermark" size={30} /></section>}
    <section className="panel empty-dashboard"><div className="empty-icon"><IconBuilding size={22} /></div><h2>Gestão global de empresas</h2><p>Consulte e pesquise as oficinas com permissão administrativa.</p><Link className="text-link" href="/empresas">Abrir empresas <span aria-hidden="true">→</span></Link></section>
  </>;
}

function Metric({ title, value, icon, loading, currency = false }: { title: string; value?: number; icon: ReactNode; loading: boolean; currency?: boolean }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className="metric-icon">{icon}</span></div>{loading ? <div className="skeleton metric-skeleton" /> : <strong>{value === undefined ? '—' : currency ? formatMoney(value) : value.toLocaleString('pt-BR')}</strong>}<small>Dados atualizados pela API administrativa</small></article>;
}

function ComparisonChange({ atual, anterior }: { atual: number; anterior: number }) {
  if (anterior === 0) return <span className="dashboard-comparison-neutral">{atual === 0 ? 'Sem registros nos dois períodos' : 'Sem base no período anterior'}</span>;
  const variacao = (atual - anterior) / anterior * 100;
  const sinal = variacao > 0 ? '+' : '';
  return <span className={`dashboard-comparison-change ${variacao >= 0 ? 'increase' : 'decrease'}`}>{sinal}{variacao.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% versus período anterior</span>;
}

function formatMoney(value: number) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value); }
function formatCompactMoney(value: number) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 }).format(value); }
function formatCompetencia(value: string, agrupamento: DashboardMetrics['agrupamento']) {
  const [ano, mes, dia] = value.split('-').map(Number);
  if (agrupamento === 'ANO') return String(ano);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const opcoes: Intl.DateTimeFormatOptions = agrupamento === 'MES'
    ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
    : { day: '2-digit', month: 'short', timeZone: 'UTC' };
  return new Intl.DateTimeFormat('pt-BR', opcoes).format(data);
}
