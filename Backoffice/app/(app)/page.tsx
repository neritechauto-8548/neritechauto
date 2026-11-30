'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconAlertTriangle, IconBan, IconBuilding, IconCalendarPlus, IconCircleCheck, IconCreditCard, IconInfoCircle, IconTrendingUp } from '@tabler/icons-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, type DashboardMetrics } from '@/lib/api';

export default function DashboardPage() {
  const metrics = useQuery({ queryKey: ['backoffice', 'dashboard'], queryFn: () => api<DashboardMetrics>('/v1/backoffice/dashboard/metrics') });
  const data = metrics.data;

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
    {data && <section className="dashboard-trends" aria-label="Evolução dos últimos doze meses">
      <article className="panel dashboard-trend-card"><div className="dashboard-trend-heading"><div><h2>Novas oficinas</h2><p>Cadastros por mês, nos últimos 12 meses.</p></div><Link href="/empresas">Ver oficinas</Link></div><div className="dashboard-trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.serieMensal} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid stroke="#e3e8ef" strokeDasharray="3 3" /><XAxis dataKey="competencia" tickFormatter={formatCompetencia} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip labelFormatter={value => formatCompetencia(String(value))} formatter={value => [Number(value).toLocaleString('pt-BR'), 'Novas oficinas']} /><Area type="monotone" dataKey="novosCadastros" name="Novas oficinas" stroke="#3978cf" fill="#3978cf" fillOpacity={0.14} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></article>
      <article className="panel dashboard-trend-card"><div className="dashboard-trend-heading"><div><h2>Receita recebida</h2><p>Faturas pagas em BRL no período.</p></div><Link href="/financeiro">Ver financeiro</Link></div><div className="dashboard-trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.serieMensal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}><CartesianGrid stroke="#e3e8ef" strokeDasharray="3 3" /><XAxis dataKey="competencia" tickFormatter={formatCompetencia} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis tickFormatter={value => formatCompactMoney(Number(value))} tick={{ fill: '#718096', fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip labelFormatter={value => formatCompetencia(String(value))} formatter={value => [formatMoney(Number(value)), 'Recebido']} /><Area type="monotone" dataKey="receitaRecebidaBrl" name="Receita recebida" stroke="#16865a" fill="#16865a" fillOpacity={0.12} strokeWidth={2} /></AreaChart></ResponsiveContainer></div></article>
    </section>}
    {data && data.metricasComerciaisDisponiveis && <section className="panel phase-note"><span className="phase-icon"><IconInfoCircle size={19} /></span><div><h2>Leitura financeira</h2><p>MRR normaliza assinaturas mensais e anuais ativas em BRL, aplica o desconto registrado e exclui avaliações e isenções internas. Receita recebida soma faturas pagas em BRL. Outras moedas não são convertidas; taxas, reembolsos, churn e conversão ainda dependem de conciliação completa.</p><small>ARR em BRL: {formatMoney(data.arrBrl)} · Ticket médio mensal em BRL: {formatMoney(data.ticketMedioBrl)} · Vencimentos próximos: {data.assinaturasProximasVencimento.toLocaleString('pt-BR')}</small></div><IconCreditCard className="phase-watermark" size={30} /></section>}
    {data && !data.metricasComerciaisDisponiveis && <section className="panel phase-note"><span className="phase-icon"><IconInfoCircle size={19} /></span><div><h2>Indicadores comerciais indisponíveis</h2><p>Os dados necessários não estão disponíveis para cálculo. Nenhum valor estimado é exibido.</p></div><IconCreditCard className="phase-watermark" size={30} /></section>}
    <section className="panel empty-dashboard"><div className="empty-icon"><IconBuilding size={22} /></div><h2>Gestão global de empresas</h2><p>Consulte e pesquise as oficinas com permissão administrativa.</p><Link className="text-link" href="/empresas">Abrir empresas <span aria-hidden="true">→</span></Link></section>
  </>;
}

function Metric({ title, value, icon, loading, currency = false }: { title: string; value?: number; icon: ReactNode; loading: boolean; currency?: boolean }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className="metric-icon">{icon}</span></div>{loading ? <div className="skeleton metric-skeleton" /> : <strong>{value === undefined ? '—' : currency ? formatMoney(value) : value.toLocaleString('pt-BR')}</strong>}<small>Dados atualizados pela API administrativa</small></article>;
}

function formatMoney(value: number) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value); }
function formatCompactMoney(value: number) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 }).format(value); }
function formatCompetencia(value: string) {
  const [ano, mes] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(ano, mes - 1, 15)));
}
