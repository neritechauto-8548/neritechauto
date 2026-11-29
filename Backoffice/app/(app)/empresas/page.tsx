'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { IconBuilding, IconChevronLeft, IconChevronRight, IconSearch } from '@tabler/icons-react';
import { api, type EmpresaResumo, type PageResponse } from '@/lib/api';

const columnsHelper = createColumnHelper<EmpresaResumo>();
const columns = [
  columnsHelper.accessor(row => row.nomeFantasia || row.razaoSocial || 'Empresa sem nome', { id: 'empresa', header: 'Oficina', cell: info => <div className="company-name"><strong>{info.getValue()}</strong><small>{info.row.original.razaoSocial || 'Razão social não informada'}</small></div> }),
  columnsHelper.accessor('documento', { header: 'CPF / CNPJ', cell: info => info.getValue() || 'Não informado' }),
  columnsHelper.accessor('email', { header: 'E-mail', cell: info => info.getValue() || 'Não informado' }),
  columnsHelper.accessor('cadastradaEm', { header: 'Cadastro', cell: info => info.getValue() ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(info.getValue()!)) : '—' }),
  columnsHelper.accessor('habilitada', { header: 'Acesso', cell: info => <span className={`status-badge${info.getValue() ? ' active' : ' inactive'}`}><i />{info.getValue() ? 'Habilitada' : 'Desabilitada'}</span> }),
];

export default function EmpresasPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [pagina, setPagina] = useState(0);
  const query = useQuery({
    queryKey: ['backoffice', 'empresas', termo, pagina],
    queryFn: () => api<PageResponse<EmpresaResumo>>(`/v1/backoffice/empresas?busca=${encodeURIComponent(termo)}&pagina=${pagina}&tamanho=25`),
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
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar empresas" placeholder="Buscar por oficina, documento ou e-mail" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><span>{query.data?.totalItens.toLocaleString('pt-BR') ?? '—'} empresas</span></div>
      {query.isError && <div className="alert error" role="alert">{query.error.message}<button onClick={() => query.refetch()}>Tentar novamente</button></div>}
      {query.isPending ? <div className="loading-table"><span className="spinner" />Carregando empresas…</div> : query.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {query.data.itens.length} de {query.data.totalItens} empresas</span><div><button disabled={pagina === 0 || query.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(query.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= query.data.totalPaginas || query.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconBuilding size={22} /></span><h2>{termo ? 'Nenhuma empresa encontrada' : 'Nenhuma empresa cadastrada'}</h2><p>{termo ? 'Revise os termos da pesquisa e tente novamente.' : 'Os cadastros de oficinas aparecerão aqui quando forem registrados.'}</p></div>}
    </section>
  </>;
}
