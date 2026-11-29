'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { IconCreditCard, IconUsers } from '@tabler/icons-react';
import { ApiError, api, type BackofficePlanSummary } from '@/lib/api';

export default function PlanosPage() {
  const planos = useQuery({ queryKey: ['backoffice', 'planos'], queryFn: () => api<BackofficePlanSummary[]>('/v1/backoffice/planos') });

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA · GESTÃO COMERCIAL</span><h1>Planos e preços</h1><p>Preços, limites e referências Stripe conforme persistidos na plataforma.</p></div></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Gestão de assinaturas"><Link href="/assinaturas">Assinaturas</Link><Link className="selected" href="/assinaturas/planos" aria-current="page">Planos e preços</Link><Link href="/assinaturas/eventos">Eventos Stripe</Link></nav>
    <div className="alert info" role="note">Esta consulta mostra o cadastro atual. O painel não altera preços Stripe; para evitar divergência entre cobrança e valor local, esse fluxo requer criação do preço no Stripe e sincronização do respectivo ID.</div>
    {planos.isError && <div className="alert error" role="alert">{mensagem(planos.error)}<button onClick={() => planos.refetch()}>Tentar novamente</button></div>}
    {planos.isPending ? <div className="panel loading-table"><span className="spinner" />Carregando planos…</div> : planos.data?.length ? <section className="plan-cards">{planos.data.map(plano => <article className="panel plan-card" key={plano.id}>
      <header><div><span className="eyebrow">{plano.codigo || `PLANO ${plano.id}`}</span><h2>{plano.nome}</h2></div><span className={`status-badge ${plano.ativo ? 'active' : 'inactive'}`}><i />{plano.ativo ? 'Disponível' : 'Inativo'}</span></header>
      {plano.descricao && <p className="plan-description">{plano.descricao}</p>}
      <div className="plan-prices"><div><span>Mensal</span><strong>{formatMoney(plano.precoMensal, plano.moeda)}<small> / mês</small></strong><code>{plano.stripePrecoMensalId || 'ID Stripe mensal não configurado'}</code></div><div><span>Anual</span><strong>{plano.precoAnual === null ? 'Não disponível' : `${formatMoney(plano.precoAnual, plano.moeda)} / ano`}</strong><code>{plano.stripePrecoAnualId || 'ID Stripe anual não configurado'}</code></div></div>
      <div className="plan-limits"><h3><IconUsers size={15} /> Limites cadastrados</h3><dl><div><dt>Oficinas ativas no plano</dt><dd>{plano.oficinasAtivas.toLocaleString('pt-BR')}</dd></div><div><dt>Unidades</dt><dd>{formatLimit(plano.limiteUnidades)}</dd></div><div><dt>Usuários</dt><dd>{formatLimit(plano.maxUsuarios)}</dd></div><div><dt>Clientes</dt><dd>{formatLimit(plano.maxClientes)}</dd></div><div><dt>Veículos</dt><dd>{formatLimit(plano.maxVeiculos)}</dd></div><div><dt>Ordens de serviço / mês</dt><dd>{formatLimit(plano.maxOsMes)}</dd></div><div><dt>Armazenamento</dt><dd>{plano.storageGb === null ? '—' : `${plano.storageGb} GB`}</dd></div></dl></div>
    </article>)}</section> : <div className="panel empty-state"><span><IconCreditCard size={22} /></span><h2>Nenhum plano cadastrado</h2><p>Os planos aparecerão após serem configurados na plataforma.</p></div>}
  </>;
}

function formatMoney(value: number, currency: string) { try { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'BRL' }).format(value); } catch { return `${currency} ${value.toLocaleString('pt-BR')}`; } }
function formatLimit(value: number | null) { return value === null ? '—' : value.toLocaleString('pt-BR'); }
function mensagem(error: unknown) { return error instanceof ApiError ? error.message : 'Não foi possível consultar os planos cadastrados.'; }
