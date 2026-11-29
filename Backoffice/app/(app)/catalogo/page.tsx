'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  createColumnHelper, flexRender, getCoreRowModel, useReactTable,
  type PaginationState,
} from '@tanstack/react-table';
import { IconAlertTriangle, IconCar, IconChevronLeft, IconChevronRight, IconDatabase, IconPhoto, IconSearch } from '@tabler/icons-react';
import { api, type CatalogLine, type CatalogSummary, type CatalogType, type PageResponse } from '@/lib/api';

type CatalogTab = 'marcas' | 'modelos';
const columns = createColumnHelper<CatalogLine>();

export default function CatalogPage() {
  const [aba, setAba] = useState<CatalogTab>('marcas');
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [tipoId, setTipoId] = useState('');
  const [paginacao, setPaginacao] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });
  const resumo = useQuery({ queryKey: ['backoffice', 'catalogo', 'resumo'], queryFn: () => api<CatalogSummary>('/v1/backoffice/catalogo/resumo') });
  const tipos = useQuery({ queryKey: ['backoffice', 'catalogo', 'tipos'], queryFn: () => api<CatalogType[]>('/v1/backoffice/catalogo/tipos') });
  const itens = useQuery({
    queryKey: ['backoffice', 'catalogo', aba, termo, tipoId, paginacao],
    queryFn: () => {
      const params = new URLSearchParams({ busca: termo, pagina: String(paginacao.pageIndex), tamanho: String(paginacao.pageSize) });
      if (aba === 'marcas' && tipoId) params.set('tipoId', tipoId);
      return api<PageResponse<CatalogLine>>(`/v1/backoffice/catalogo/${aba}?${params.toString()}`);
    },
  });
  const total = itens.data?.totalItens ?? 0;
  const tableColumns = useMemo(() => [
    columns.accessor('nome', { header: aba === 'marcas' ? 'Marca' : 'Modelo', cell: info => <span className="catalog-primary">{info.getValue()}</span> }),
    columns.accessor('agrupador', { header: aba === 'marcas' ? 'Tipo de veículo' : 'Marca' }),
    columns.accessor('codigoFonte', { header: 'Código da fonte' }),
    columns.accessor('relacionados', { header: aba === 'marcas' ? 'Modelos' : 'Referências', cell: info => info.getValue().toLocaleString('pt-BR') }),
    columns.accessor('revisao', { header: 'Revisão', cell: info => <span className={`catalog-badge ${info.getValue().toLowerCase()}`}>{labelRevision(info.getValue())}</span> }),
  ], [aba]);
  const table = useReactTable({
    data: itens.data?.itens ?? [], columns: tableColumns,
    getCoreRowModel: getCoreRowModel(), manualPagination: true,
    rowCount: total, state: { pagination: paginacao }, onPaginationChange: setPaginacao,
  });

  return <>
    <div className="page-heading"><div><span className="eyebrow">DADOS COMPARTILHADOS DA PLATAFORMA</span><h1>Catálogo automotivo</h1><p>Marcas, modelos, referências FIPE e imagens do catálogo global.</p></div></div>
    {resumo.isError && <div className="alert error" role="alert">{resumo.error.message}<button onClick={() => resumo.refetch()}>Tentar novamente</button></div>}
    <section className="metrics-grid catalog-metrics" aria-label="Resumo do catálogo">
      <Metric label="Tipos de veículo" value={resumo.data?.tiposVeiculo} loading={resumo.isPending} icon={<IconCar />} />
      <Metric label="Marcas" value={resumo.data?.marcas} loading={resumo.isPending} icon={<IconDatabase />} />
      <Metric label="Modelos e versões" value={resumo.data ? resumo.data.modelos + resumo.data.versoes : undefined} loading={resumo.isPending} icon={<IconDatabase />} />
      <Metric label="Referências FIPE" value={resumo.data?.referenciasFipe} loading={resumo.isPending} icon={<IconCar />} />
      <Metric label="Imagens aprovadas" value={resumo.data?.imagensAprovadas} loading={resumo.isPending} icon={<IconPhoto />} />
    </section>
    <section className="panel catalog-source-panel" aria-label="Situação das fontes">
      <div><span className="catalog-alert-icon"><IconAlertTriangle size={18} /></span><div><h2>Fonte externa aguardando validação de licença</h2><p>A Parallelum é uma fonte de terceiros. A importação fica indisponível até a licença e as condições de armazenamento e redistribuição serem confirmadas.</p></div></div>
      <div className="source-status-list">{resumo.data?.fontes.map(fonte => <span key={fonte.codigo} className="source-status"><b>{fonte.nome}</b><em className={fonte.situacaoLicenca.toLowerCase()}>{licenseLabel(fonte.situacaoLicenca)}</em></span>)}</div>
    </section>
    <section className="panel catalog-table-panel">
      <div className="catalog-toolbar">
        <div className="catalog-tabs" role="tablist" aria-label="Seção do catálogo">
          <button role="tab" aria-selected={aba === 'marcas'} className={aba === 'marcas' ? 'selected' : ''} onClick={() => changeTab('marcas')}>Marcas</button>
          <button role="tab" aria-selected={aba === 'modelos'} className={aba === 'modelos' ? 'selected' : ''} onClick={() => changeTab('modelos')}>Modelos</button>
        </div>
        <form className="search-form catalog-search" onSubmit={event => { event.preventDefault(); setPaginacao(current => ({ ...current, pageIndex: 0 })); setTermo(busca.trim()); }}>
          <IconSearch size={16} /><input aria-label={`Pesquisar ${aba}`} value={busca} onChange={event => setBusca(event.target.value)} placeholder={aba === 'marcas' ? 'Pesquisar marcas' : 'Pesquisar modelos'} /><button type="submit">Buscar</button>
        </form>
        {aba === 'marcas' && <select className="catalog-select" aria-label="Filtrar por tipo de veículo" value={tipoId} onChange={event => { setTipoId(event.target.value); setPaginacao(current => ({ ...current, pageIndex: 0 })); }}><option value="">Todos os tipos</option>{tipos.data?.map(tipo => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}</select>}
      </div>
      {itens.isError && <div className="alert error" role="alert">{itens.error.message}<button onClick={() => itens.refetch()}>Tentar novamente</button></div>}
      {itens.isPending ? <div className="loading-table"><span className="spinner" />Carregando catálogo…</div> : itens.data?.itens.length ? <>
        <div className="table-scroll"><table><thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => <th key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>
        <div className="table-pagination"><span>{total.toLocaleString('pt-BR')} registros</span><div><span>Página {paginacao.pageIndex + 1} de {Math.max(1, itens.data.totalPaginas)}</span><button aria-label="Página anterior" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}><IconChevronLeft size={15} /></button><button aria-label="Próxima página" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}><IconChevronRight size={15} /></button></div></div>
      </> : <div className="empty-state"><span><IconDatabase size={21} /></span><h2>{termo ? 'Nenhum registro encontrado' : aba === 'marcas' ? 'Nenhuma marca importada' : 'Nenhum modelo importado'}</h2><p>{termo ? 'Ajuste o termo de pesquisa e tente novamente.' : 'Os dados reais aparecerão aqui após uma importação de fonte autorizada.'}</p></div>}
    </section>
  </>;

  function changeTab(tab: CatalogTab) {
    setAba(tab);
    setBusca('');
    setTermo('');
    setPaginacao(current => ({ ...current, pageIndex: 0 }));
  }
}

function Metric({ label, value, loading, icon }: { label: string; value?: number; loading: boolean; icon: ReactNode }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div>{loading ? <div className="skeleton metric-skeleton" /> : <strong>{value?.toLocaleString('pt-BR') ?? '—'}</strong>}<small>Contagem do banco de dados</small></article>;
}

function labelRevision(status: string) {
  return ({ PENDENTE: 'Pendente', APROVADA: 'Aprovada', REPROVADA: 'Reprovada' } as Record<string, string>)[status] ?? status;
}

function licenseLabel(status: string) {
  return ({ PENDENTE: 'Licença pendente', VALIDADA: 'Licença validada', RECUSADA: 'Licença recusada' } as Record<string, string>)[status] ?? status;
}
