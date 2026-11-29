'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconCreditCard, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeSubscriptionSummary, type PageResponse } from '@/lib/api';

export default function AssinaturasPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [situacao, setSituacao] = useState('TODAS');
  const [ordem, setOrdem] = useState('RECENTES');
  const [pagina, setPagina] = useState(0);
  const query = useQuery({
    queryKey: ['backoffice', 'assinaturas', termo, situacao, ordem, pagina],
    queryFn: () => api<PageResponse<BackofficeSubscriptionSummary>>(`/v1/backoffice/assinaturas?busca=${encodeURIComponent(termo)}&situacao=${situacao}&ordem=${ordem}&pagina=${pagina}&tamanho=25`),
  });

  function pesquisar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPagina(0); setTermo(busca.trim()); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA · GESTÃO COMERCIAL</span><h1>Assinaturas</h1><p>Uma assinatura atual por oficina, consolidada com o estado registrado no Stripe.</p></div></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Gestão de assinaturas"><Link className="selected" href="/assinaturas" aria-current="page">Assinaturas</Link><Link href="/assinaturas/planos">Planos e preços</Link><Link href="/assinaturas/eventos">Eventos Stripe</Link></nav>
    <section className="panel company-panel">
      <div className="table-toolbar subscription-toolbar">
        <form className="search-form" onSubmit={pesquisar}><IconSearch size={16} /><input aria-label="Pesquisar assinaturas" placeholder="Buscar oficina, documento, e-mail ou ID Stripe" value={busca} onChange={event => setBusca(event.target.value)} maxLength={100} /><button type="submit">Buscar</button></form>
        <select className="catalog-select" aria-label="Filtrar situação das assinaturas" value={situacao} onChange={event => { setSituacao(event.target.value); setPagina(0); }}><option value="TODAS">Todas as situações</option><option value="ATIVA">Ativas</option><option value="EM_AVALIACAO">Em avaliação</option><option value="INADIMPLENTE">Inadimplentes</option><option value="SUSPENSA">Suspensas</option><option value="CANCELADA">Canceladas</option><option value="CANCELAMENTO_AGENDADO">Cancelamento agendado</option><option value="PAGAMENTO_PENDENTE">Pagamento pendente</option><option value="INCOMPLETO_EXPIRADO">Pagamento expirado</option></select>
        <select className="catalog-select" aria-label="Ordenar assinaturas" value={ordem} onChange={event => setOrdem(event.target.value)}><option value="RECENTES">Vencimento mais próximo</option><option value="NOME">Oficina (A–Z)</option><option value="VALOR">Maior valor mensal</option></select>
        <span>{query.data?.totalItens.toLocaleString('pt-BR') ?? '—'} assinaturas</span>
      </div>
      {query.isError && <div className="alert error" role="alert">{query.error.message}<button onClick={() => query.refetch()}>Tentar novamente</button></div>}
      {query.isPending ? <div className="loading-table"><span className="spinner" />Carregando assinaturas…</div> : query.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Oficina</th><th>Plano</th><th>Situação</th><th>Valor mensal</th><th>Próxima cobrança</th><th>Stripe subscription</th><th /></tr></thead><tbody>{query.data.itens.map(item => <tr key={item.id}>
          <td><div className="company-name"><Link href={`/empresas/${item.empresaId}`}>{item.empresa}</Link><small>{[item.documento, item.email].filter(Boolean).join(' · ') || 'Dados de contato não informados'}</small></div></td>
          <td>{item.plano}<small className="subscription-cycle">{item.periodicidade ? label(item.periodicidade) : 'Periodicidade não informada'}</small></td>
          <td><span className={`status-badge ${statusClass(item.situacao)}`}><i />{statusLabel(item.situacao)}</span>{item.cancelamentoAgendado && <small className="subscription-cycle">Cancelamento ao fim do período</small>}</td>
          <td>{formatMoney(item.valorMensal, item.moeda)}<small className="subscription-cycle">Valor recorrente mensal registrado</small></td>
          <td>{item.proximaCobranca ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${item.proximaCobranca}T00:00:00Z`)) : '—'}</td>
          <td><span className="subscription-stripe-id">{item.stripeSubscriptionId || 'Ainda não vinculado'}</span><small className="subscription-cycle">Estado Stripe: {item.statusStripe || 'indisponível'}</small></td>
          <td><Link className="button-secondary subscription-detail-link" href={`/empresas/${item.empresaId}`} aria-label={`Abrir empresa ${item.empresa}`}>Detalhe</Link></td>
        </tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {query.data.itens.length} de {query.data.totalItens} assinaturas</span><div><button disabled={pagina === 0 || query.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(query.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= query.data.totalPaginas || query.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconCreditCard size={22} /></span><h2>{termo || situacao !== 'TODAS' ? 'Nenhuma assinatura encontrada' : 'Nenhuma assinatura registrada'}</h2><p>{termo || situacao !== 'TODAS' ? 'Revise os filtros e tente novamente.' : 'As assinaturas de oficinas serão exibidas após serem registradas no banco da plataforma.'}</p></div>}
    </section>
  </>;
}

function statusLabel(status: string) { return ({ ATIVA: 'Ativa', EM_AVALIACAO: 'Em avaliação', INADIMPLENTE: 'Inadimplente', SUSPENSA: 'Suspensa', CANCELADA: 'Cancelada', CANCELAMENTO_AGENDADO: 'Cancelamento agendado', PAGAMENTO_PENDENTE: 'Pagamento pendente', INCOMPLETO_EXPIRADO: 'Pagamento expirado' } as Record<string, string>)[status] ?? status; }
function statusClass(status: string) { return ({ ATIVA: 'active', EM_AVALIACAO: 'active', INADIMPLENTE: 'warning', CANCELAMENTO_AGENDADO: 'warning', PAGAMENTO_PENDENTE: 'warning', SUSPENSA: 'inactive', CANCELADA: 'inactive', INCOMPLETO_EXPIRADO: 'inactive' } as Record<string, string>)[status] ?? 'inactive'; }
function label(value: string) { return ({ MENSAL: 'Cobrança mensal', ANUAL: 'Cobrança anual', MONTHLY: 'Cobrança mensal', YEARLY: 'Cobrança anual' } as Record<string, string>)[value.toUpperCase()] ?? value; }
function formatMoney(value: number, currency: string) { try { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency || 'BRL' }).format(value); } catch { return `${currency} ${value.toLocaleString('pt-BR')}`; } }
