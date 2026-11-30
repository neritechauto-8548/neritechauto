'use client';

import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createColumnHelper, flexRender, getCoreRowModel, useReactTable,
  type PaginationState,
} from '@tanstack/react-table';
import { IconAlertTriangle, IconCar, IconChevronLeft, IconChevronRight, IconDatabase, IconPhoto, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeIdentity, type CatalogLine, type CatalogSource, type CatalogSummary, type CatalogType, type PageResponse } from '@/lib/api';

type CatalogTab = 'marcas' | 'modelos';
const columns = createColumnHelper<CatalogLine>();

export default function CatalogPage() {
  const queryClient = useQueryClient();
  const [aba, setAba] = useState<CatalogTab>('marcas');
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [tipoId, setTipoId] = useState('');
  const [paginacao, setPaginacao] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 });
  const [fonteEditando, setFonteEditando] = useState<string | null>(null);
  const [situacaoLicenca, setSituacaoLicenca] = useState<'VALIDADA' | 'RECUSADA'>('VALIDADA');
  const [termosUrl, setTermosUrl] = useState('');
  const [justificativaLicenca, setJustificativaLicenca] = useState('');
  const [senhaAtual, setSenhaAtual] = useState('');
  const [codigoMfa, setCodigoMfa] = useState('');
  const [confirmacao, setConfirmacao] = useState(false);
  const identidade = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  const resumo = useQuery({ queryKey: ['backoffice', 'catalogo', 'resumo'], queryFn: () => api<CatalogSummary>('/v1/backoffice/catalogo/resumo') });
  const tipos = useQuery({ queryKey: ['backoffice', 'catalogo', 'tipos'], queryFn: () => api<CatalogType[]>('/v1/backoffice/catalogo/tipos') });
  const revisarLicenca = useMutation({
    mutationFn: (fonte: CatalogSource) => api<void>(`/v1/backoffice/catalogo/fontes/${encodeURIComponent(fonte.codigo)}/licenca`, {
      method: 'PUT', body: JSON.stringify({ versao: fonte.versaoLicenca, situacao: situacaoLicenca, termosUrl, justificativa: justificativaLicenca, senhaAtual, codigoMfa }),
    }),
    onSuccess: async () => {
      setFonteEditando(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativaLicenca(''); setConfirmacao(false);
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'catalogo', 'resumo'] });
    },
  });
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
    <div className="page-heading"><div><span className="eyebrow">DADOS COMPARTILHADOS DA PLATAFORMA</span><h1>Catálogo automotivo</h1><p>Marcas, modelos, referências FIPE e imagens do catálogo global.</p></div><Link className="button-secondary" href="/catalogo/importacoes">Histórico de importações</Link></div>
    {resumo.isError && <div className="alert error" role="alert">{resumo.error.message}<button onClick={() => resumo.refetch()}>Tentar novamente</button></div>}
    <section className="metrics-grid catalog-metrics" aria-label="Resumo do catálogo">
      <Metric label="Tipos de veículo" value={resumo.data?.tiposVeiculo} loading={resumo.isPending} icon={<IconCar />} />
      <Metric label="Marcas" value={resumo.data?.marcas} loading={resumo.isPending} icon={<IconDatabase />} />
      <Metric label="Modelos e versões" value={resumo.data ? resumo.data.modelos + resumo.data.versoes : undefined} loading={resumo.isPending} icon={<IconDatabase />} />
      <Metric label="Referências FIPE" value={resumo.data?.referenciasFipe} loading={resumo.isPending} icon={<IconCar />} />
      <Metric label="Imagens aprovadas" value={resumo.data?.imagensAprovadas} loading={resumo.isPending} icon={<IconPhoto />} />
    </section>
    <section className="panel catalog-source-panel" aria-label="Situação das fontes">
      <div><span className="catalog-alert-icon"><IconAlertTriangle size={18} /></span><div><h2>Revisão de licença das fontes</h2><p>Registre a evidência e a decisão do responsável. A validação não faz chamadas externas nem inicia importações.</p></div></div>
      <div className="source-status-list">{resumo.data?.fontes.map(fonte => <div key={fonte.codigo} className="source-status-row"><div className="source-info"><span className="source-status"><b>{fonte.nome}</b><em className={fonte.situacaoLicenca.toLowerCase()}>{licenseLabel(fonte.situacaoLicenca)}</em></span>{fonte.avaliador && <small className="source-review-meta">Avaliado por {fonte.avaliador}{fonte.avaliadaEm ? ` · ${formatCatalogReviewDate(fonte.avaliadaEm)}` : ''}</small>}{fonte.observacaoLicenca && <small className="source-review-meta">{fonte.observacaoLicenca}</small>}</div>{fonte.termosUrl && <a href={fonte.termosUrl} target="_blank" rel="noreferrer">Ver termos</a>}{identidade.data?.permissoes.includes('catalogo.editar') && <button className="button-secondary" type="button" onClick={() => abrirRevisao(fonte)}>{fonte.situacaoLicenca === 'PENDENTE' ? 'Revisar licença' : 'Atualizar avaliação'}</button>}</div>)}</div>
      {fonteEditando && <form className="catalog-license-form" onSubmit={enviarRevisao}>
        <h3>Avaliar licença · {resumo.data?.fontes.find(fonte => fonte.codigo === fonteEditando)?.nome}</h3>
        <div className="catalog-license-fields"><label>Decisão<select className="catalog-select" value={situacaoLicenca} onChange={event => setSituacaoLicenca(event.target.value as 'VALIDADA' | 'RECUSADA')}><option value="VALIDADA">Licença validada</option><option value="RECUSADA">Licença recusada</option></select></label><label>URL HTTPS dos termos<input type="url" required maxLength={500} value={termosUrl} onChange={event => setTermosUrl(event.target.value)} placeholder="https://fornecedor.example/termos" /></label></div>
        <label>Justificativa<textarea required minLength={10} maxLength={1000} value={justificativaLicenca} onChange={event => setJustificativaLicenca(event.target.value)} placeholder="Resuma o que foi analisado e as permissões relevantes para armazenamento e redistribuição." /></label>
        <div className="catalog-license-fields"><label>Senha atual<input type="password" required autoComplete="current-password" maxLength={200} value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} /></label><label>Código MFA<input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={8} pattern="[0-9]{6,8}" value={codigoMfa} onChange={event => setCodigoMfa(event.target.value)} /></label></div>
        <label className="catalog-license-confirm"><input type="checkbox" checked={confirmacao} onChange={event => setConfirmacao(event.target.checked)} />Confirmo que revisei a evidência e as permissões aplicáveis à fonte.</label>
        {revisarLicenca.isError && <div className="alert error" role="alert">{revisarLicenca.error.message}</div>}
        <div className="catalog-license-actions"><button className="button-secondary" type="button" onClick={() => { setFonteEditando(null); revisarLicenca.reset(); }}>Cancelar</button><button className="button-primary" type="submit" disabled={!confirmacao || justificativaLicenca.trim().length < 10 || revisarLicenca.isPending}>{revisarLicenca.isPending ? 'Salvando avaliação…' : 'Registrar decisão'}</button></div>
      </form>}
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

  function abrirRevisao(fonte: CatalogSource) {
    setFonteEditando(fonte.codigo);
    setSituacaoLicenca(fonte.situacaoLicenca === 'RECUSADA' ? 'RECUSADA' : 'VALIDADA');
    setTermosUrl(fonte.termosUrl ?? '');
    setJustificativaLicenca(fonte.observacaoLicenca ?? '');
    setSenhaAtual(''); setCodigoMfa(''); setConfirmacao(false); revisarLicenca.reset();
  }

  function enviarRevisao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fonte = resumo.data?.fontes.find(item => item.codigo === fonteEditando);
    if (fonte && confirmacao) revisarLicenca.mutate(fonte);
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

function formatCatalogReviewDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}
