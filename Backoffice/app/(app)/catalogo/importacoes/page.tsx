'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconDatabase, IconRefresh } from '@tabler/icons-react';
import { api, type CatalogImport, type CatalogImportItem, type PageResponse } from '@/lib/api';

const PAGE_SIZE = 20;

export default function CatalogImportsPage() {
  const [pagina, setPagina] = useState(0);
  const [aberta, setAberta] = useState<string | null>(null);
  const importacoes = useQuery({
    queryKey: ['backoffice', 'catalogo', 'importacoes', pagina],
    queryFn: () => api<PageResponse<CatalogImport>>(`/v1/backoffice/catalogo/importacoes?pagina=${pagina}&tamanho=${PAGE_SIZE}`),
    refetchInterval: query => query.state.data?.itens.some(item => ['AGUARDANDO', 'EXECUTANDO', 'CANCELANDO'].includes(item.status)) ? 5000 : false,
  });

  return <>
    <div className="page-heading">
      <div><span className="eyebrow">DADOS COMPARTILHADOS DA PLATAFORMA</span><h1>Importações do catálogo</h1><p>Histórico real das execuções, checkpoints e ocorrências registradas no banco.</p></div>
      <Link className="button-secondary" href="/catalogo/atualizacoes"><IconChevronLeft size={15} /> Atualizar carga</Link>
    </div>
    <section className="panel import-history-note">
      <div><strong>Somente cargas autorizadas</strong><p>APIs externas não são consultadas. Arquivos CSV só são aceitos quando a licença e a origem do fornecedor estão validadas.</p></div>
      <span>O histórico exibe execuções persistidas</span>
    </section>
    <section className="panel import-history-panel" aria-label="Histórico de importações">
      <div className="import-history-toolbar"><div><h2>Execuções</h2><span>{(importacoes.data?.totalItens ?? 0).toLocaleString('pt-BR')} registros</span></div><button className="button-secondary" type="button" onClick={() => importacoes.refetch()} disabled={importacoes.isFetching}><IconRefresh size={15} /> Atualizar</button></div>
      {importacoes.isError && <div className="alert error" role="alert">{importacoes.error.message}<button onClick={() => importacoes.refetch()}>Tentar novamente</button></div>}
      {importacoes.isPending ? <div className="loading-table"><span className="spinner" />Carregando execuções…</div> : importacoes.data?.itens.length ? <>
        <div className="table-scroll"><table><thead><tr><th>Identificador</th><th>Fornecedor / tipo</th><th>Competência</th><th>Status / etapa</th><th>Progresso</th><th>Resultado</th><th>Início / duração</th><th>Checkpoint / erro</th><th>Ações</th></tr></thead><tbody>
          {importacoes.data.itens.map(item => <tr key={item.id}>
            <td><code className="import-id">{item.id}</code></td>
            <td><strong>{item.fornecedor}</strong><small className="import-subtext">{item.tipoVeiculo ?? (item.arquivoNome ? 'Tipos do arquivo' : 'Tipo não definido')}</small>{item.arquivoNome && <small className="import-subtext">{item.arquivoNome} · SHA-256 {item.arquivoSha256?.slice(0, 12)}…</small>}</td>
            <td>{item.competencia ? formatCompetencia(item.competencia) : '—'}</td>
            <td><span className={`catalog-badge ${statusClass(item.status)}`}>{statusLabel(item.status)}</span><small className="import-subtext">{etapaLabel(item.etapa)}</small></td>
            <td><Progress run={item} /></td>
            <td><span>{item.inseridos.toLocaleString('pt-BR')} inseridos</span><small className="import-subtext">{item.atualizados} atualizados · {item.ignorados} ignorados · {item.comErro} erros</small></td>
            <td><span>{formatDate(item.iniciadaEm)}</span><small className="import-subtext">{item.concluidaEm ? 'Concluída' : 'Em andamento'} · {formatDuration(item.duracaoSegundos)}</small></td>
            <td><span className="import-checkpoint">{item.checkpoint || 'Sem checkpoint'}</span>{item.ultimoErro && <small className="import-error-text">{item.ultimoErro}</small>}</td>
            <td><button className="button-secondary import-details-button" type="button" aria-expanded={aberta === item.id} onClick={() => setAberta(aberta === item.id ? null : item.id)}>{aberta === item.id ? 'Fechar' : 'Detalhes'}</button>{aberta === item.id && <ImportDetails id={item.id} />}</td>
          </tr>)}
        </tbody></table></div>
        <div className="table-pagination"><span>{importacoes.data.totalItens.toLocaleString('pt-BR')} importações</span><div><span>Página {pagina + 1} de {Math.max(1, importacoes.data.totalPaginas)}</span><button aria-label="Página anterior" onClick={() => setPagina(current => Math.max(0, current - 1))} disabled={pagina === 0}><IconChevronLeft size={15} /></button><button aria-label="Próxima página" onClick={() => setPagina(current => current + 1)} disabled={pagina + 1 >= importacoes.data.totalPaginas}><IconChevronRight size={15} /></button></div></div>
      </> : <div className="empty-state"><span><IconDatabase size={21} /></span><h2>Nenhuma importação registrada</h2><p>O histórico será preenchido pelas execuções reais. Não há carga externa enquanto a licença e os limites do fornecedor não estiverem validados.</p></div>}
    </section>
  </>;
}

function ImportDetails({ id }: { id: string }) {
  const itens = useQuery({ queryKey: ['backoffice', 'catalogo', 'importacao', id, 'itens'], queryFn: () => api<PageResponse<CatalogImportItem>>(`/v1/backoffice/catalogo/importacoes/${encodeURIComponent(id)}/itens?pagina=0&tamanho=50`) });
  if (itens.isPending) return <div className="import-details">Carregando detalhes…</div>;
  if (itens.isError) return <div className="import-details import-error-text" role="alert">{itens.error.message}</div>;
  return <div className="import-details"><strong>Registros processados</strong>{itens.data.itens.length ? <ul>{itens.data.itens.map((item, index) => <li key={`${item.numeroLinha}-${index}`}><span>Linha {item.numeroLinha || '—'} · {item.codigoExterno || 'Sem código'}</span><span className={`catalog-badge ${statusClass(item.status)}`}>{statusLabel(item.status)}</span>{item.mensagem && <small>{item.mensagem}</small>}</li>)}</ul> : <p>Nenhum item individual foi registrado para esta execução.</p>}{itens.data.totalItens > itens.data.itens.length && <small>Exibindo os primeiros {itens.data.itens.length} de {itens.data.totalItens.toLocaleString('pt-BR')} itens.</small>}</div>;
}

function Progress({ run }: { run: CatalogImport }) {
  const percentual = run.descobertos > 0 ? Math.min(100, Math.round(run.processados / run.descobertos * 100)) : null;
  return <div className="import-progress"><div><span>{run.processados.toLocaleString('pt-BR')} processados</span><span>{percentual === null ? '—' : `${percentual}%`}</span></div><progress max="100" value={percentual ?? 0} aria-label={percentual === null ? 'Progresso não informado' : `Progresso ${percentual}%`} /><small>{run.descobertos.toLocaleString('pt-BR')} descobertos</small></div>;
}

function statusLabel(value: string) { return ({ AGUARDANDO: 'Aguardando', EXECUTANDO: 'Executando', PAUSADA: 'Pausada', CANCELANDO: 'Cancelando', CANCELADA: 'Cancelada', CONCLUIDA: 'Concluída', FALHA: 'Falha', INSERIDO: 'Inserido', ATUALIZADO: 'Atualizado', IGNORADO: 'Ignorado', ERRO: 'Erro' } as Record<string, string>)[value] ?? value; }
function statusClass(value: string) { return ({ CONCLUIDA: 'aprovada', INSERIDO: 'aprovada', ATUALIZADO: 'aprovada', FALHA: 'reprovada', ERRO: 'reprovada', CANCELADA: 'reprovada', IGNORADO: 'pendente', PAUSADA: 'pendente', AGUARDANDO: 'pendente', EXECUTANDO: 'pendente', CANCELANDO: 'pendente' } as Record<string, string>)[value] ?? 'pendente'; }
function etapaLabel(value: string) { return value.replaceAll('_', ' ').toLocaleLowerCase('pt-BR').replace(/(^|\s)\p{L}/gu, letra => letra.toLocaleUpperCase('pt-BR')); }
function formatDate(value: string) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' }).format(new Date(value)); }
function formatCompetencia(value: string) { return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`)); }
function formatDuration(seconds: number) { if (seconds < 60) return `${seconds}s`; const minutes = Math.floor(seconds / 60); return `${minutes}min ${seconds % 60}s`; }
