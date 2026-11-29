'use client';

import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { IconBuilding, IconCalendarPlus, IconCircleCheck, IconCreditCard, IconInfoCircle } from '@tabler/icons-react';
import { api, type DashboardMetrics } from '@/lib/api';

export default function DashboardPage() {
  const metrics = useQuery({ queryKey: ['backoffice', 'dashboard'], queryFn: () => api<DashboardMetrics>('/v1/backoffice/dashboard/metrics') });
  const data = metrics.data;

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA NERITECH AUTO</span><h1>Visão geral</h1><p>Acompanhamento administrativo das oficinas cadastradas.</p></div></div>
    {metrics.isError && <div className="alert error" role="alert">{metrics.error.message}<button onClick={() => metrics.refetch()}>Tentar novamente</button></div>}
    <section className="metrics-grid" aria-label="Indicadores da plataforma">
      <Metric title="Oficinas cadastradas" value={data?.totalOficinas} icon={<IconBuilding />} loading={metrics.isPending} />
      <Metric title="Cadastros habilitados" value={data?.oficinasHabilitadas} icon={<IconCircleCheck />} loading={metrics.isPending} />
      <Metric title="Novas hoje" value={data?.novosCadastrosHoje} icon={<IconCalendarPlus />} loading={metrics.isPending} />
      <Metric title="Novas neste mês" value={data?.novosCadastrosNoMes} icon={<IconCalendarPlus />} loading={metrics.isPending} />
    </section>
    <section className="panel phase-note"><span className="phase-icon"><IconInfoCircle size={19} /></span><div><h2>Indicadores comerciais em preparação</h2><p>Assinaturas, receita e status Stripe serão exibidos quando a consolidação comercial do Backoffice estiver concluída. Esta tela mostra somente os totais confirmados no banco local.</p></div><IconCreditCard className="phase-watermark" size={30} /></section>
    <section className="panel empty-dashboard"><div className="empty-icon"><IconBuilding size={22} /></div><h2>Gestão global de empresas</h2><p>Consulte e pesquise as oficinas com permissão administrativa.</p><a className="text-link" href="/empresas">Abrir empresas <span aria-hidden="true">→</span></a></section>
  </>;
}

function Metric({ title, value, icon, loading }: { title: string; value?: number; icon: ReactNode; loading: boolean }) {
  return <article className="metric-card"><div className="metric-top"><span>{title}</span><span className="metric-icon">{icon}</span></div>{loading ? <div className="skeleton metric-skeleton" /> : <strong>{value?.toLocaleString('pt-BR') ?? '—'}</strong>}<small>Dados atualizados pela API administrativa</small></article>;
}
