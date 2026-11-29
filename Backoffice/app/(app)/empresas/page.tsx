'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { IconBuilding, IconChevronLeft, IconChevronRight, IconSearch } from '@tabler/icons-react';
import { api, type EmpresaResumo, type PageResponse } from '@/lib/api';

const columnsHelper = createColumnHelper<EmpresaResumo>();
const columns = [
  columnsHelper.accessor(row => row.nomeFantasia || row.razaoSocial || 'Empresa sem nome', { id: 'empresa', header: 'Oficina', cell: info => <div className="company-name"><Link href={`/empresas/${info.row.original.id}`}>{info.getValue()}</Link><small>{[info.row.original.razaoSocial, info.row.original.telefone].filter(Boolean).join(' · ') || 'Razão social não informada'}</small></div> }),
  columnsHelper.accessor('documento', { header: 'CPF / CNPJ', cell: info => info.getValue() || 'Não informado' }),
  columnsHelper.accessor('email', { header: 'E-mail', cell: info => info.getValue() || 'Não informado' }),
  columnsHelper.accessor(row => [row.cidade, row.estado].filter(Boolean).join(' / '), { id: 'local', header: 'Localização', cell: info => info.getValue() || 'Não informado' }),
  columnsHelper.accessor('plano', { header: 'Plano', cell: info => info.getValue() || 'Sem assinatura' }),
  columnsHelper.accessor('statusAssinatura', { header: 'Comercial', cell: info => <span className={`status-badge ${statusClass(info.getValue())}`}>{statusLabel(info.getValue())}</span> }),
  columnsHelper.accessor('statusOperacional', { header: 'Operação', cell: info => info.getValue() === 'ATIVA' ? 'Ativa' : 'Inativa' }),
  columnsHelper.accessor('acessoLiberado', { header: 'Acesso efetivo', cell: info => <span className={`status-badge ${info.getValue() ? 'active' : 'inactive'}`}>{info.getValue() ? 'Liberado' : 'Bloqueado'}</span> }),
  columnsHelper.accessor('quantidadeUsuarios', { header: 'Usuários' }),
  columnsHelper.accessor('cadastradaEm', { header: 'Cadastro', cell: info => info.getValue() ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(info.getValue()!)) : '—' }),
  columnsHelper.accessor('ultimoAcessoEm', { header: 'Última atividade', cell: info => info.getValue() ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(info.getValue()!)) : 'Sem registro' }),
];

export default function EmpresasPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [pagina, setPagina] = useState(0);
  const [situacao, setSituacao] = useState('TODAS');
  const [ordem, setOrdem] = useState('CADASTRO_RECENTE');
  const query = useQuery({
    queryKey: ['backoffice', 'empresas', termo, situacao, ordem, pagina],
    queryFn: () => api<PageResponse<EmpresaResumo>>(`/v1/backoffice/empresas?busca=${encodeURIComponent(termo)}&situacao=${situacao}&ordem=${ordem}&pagina=${pagina}&tamanho=25`),
  });
  const table = useReactTable({ data: query.data?.itens ?? [], columns, getCoreRowModel: getCoreRowModel() });

  function pesquisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPagina(0);
    setTermo(busca.trim());
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA</span><h1>Empresas</h1><p>Oficinas cadastradas no NERITECH AUTO.</p></div></div>
    <section className="panel company-panel">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar empresas" placeholder="Buscar por oficina, documento ou e-mail" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar situação da assinatura" value={situacao} onChange={event => { setSituacao(event.target.value); setPagina(0); }}><option value="TODAS">Todas as situações</option><option value="ATIVA">Ativa</option><option value="EM_AVALIACAO">Em avaliação</option><option value="INADIMPLENTE">Inadimplente</option><option value="SUSPENSA">Suspensa</option><option value="CANCELADA">Cancelada</option><option value="CANCELAMENTO_AGENDADO">Cancelamento agendado</option><option value="PAGAMENTO_PENDENTE">Pagamento pendente</option><option value="INCOMPLETO_EXPIRADO">Pagamento expirado</option><option value="SEM_ASSINATURA">Sem assinatura</option></select><select className="catalog-select" aria-label="Ordenar empresas" value={ordem} onChange={event => { setOrdem(event.target.value); setPagina(0); }}><option value="CADASTRO_RECENTE">Mais recentes</option><option value="CADASTRO_ANTIGO">Mais antigas</option><option value="NOME_ASC">Nome (A–Z)</option><option value="NOME_DESC">Nome (Z–A)</option><option value="ATIVIDADE_RECENTE">Atividade recente</option></select><span>{query.data?.totalItens.toLocaleString('pt-BR') ?? '—'} empresas</span></div>
      {query.isError && <div className="alert error" role="alert">{query.error.message}<button onClick={() => query.refetch()}>Tentar novamente</button></div>}
      {query.isPending ? <div className="loading-table"><span className="spinner" />Carregando empresas…</div> : query.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {query.data.itens.length} de {query.data.totalItens} empresas</span><div><button disabled={pagina === 0 || query.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(query.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= query.data.totalPaginas || query.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconBuilding size={22} /></span><h2>{termo ? 'Nenhuma empresa encontrada' : 'Nenhuma empresa cadastrada'}</h2><p>{termo ? 'Revise os termos da pesquisa e tente novamente.' : 'Os cadastros de oficinas aparecerão aqui quando forem registrados.'}</p></div>}
    </section>
  </>;
}

function statusLabel(status: string) {
  return ({ ATIVA: 'Ativa', EM_AVALIACAO: 'Em avaliação', INADIMPLENTE: 'Inadimplente', SUSPENSA: 'Suspensa', CANCELADA: 'Cancelada', CANCELAMENTO_AGENDADO: 'Cancelamento agendado', PAGAMENTO_PENDENTE: 'Pagamento pendente', INCOMPLETO_EXPIRADO: 'Pagamento expirado', SEM_ASSINATURA: 'Sem assinatura' } as Record<string, string>)[status] ?? status;
}

function statusClass(status: string) {
  return ({ ATIVA: 'active', EM_AVALIACAO: 'active', INADIMPLENTE: 'warning', SUSPENSA: 'inactive', CANCELADA: 'inactive', CANCELAMENTO_AGENDADO: 'warning', PAGAMENTO_PENDENTE: 'warning', SEM_ASSINATURA: 'inactive' } as Record<string, string>)[status] ?? 'inactive';
}
