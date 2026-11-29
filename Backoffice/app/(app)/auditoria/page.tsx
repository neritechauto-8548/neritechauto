'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconHistory, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeAuditEvent, type PageResponse } from '@/lib/api';

export default function AuditoriaPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [recurso, setRecurso] = useState('');
  const [resultado, setResultado] = useState('');
  const [pagina, setPagina] = useState(0);
  const auditoria = useQuery({
    queryKey: ['backoffice', 'auditoria', termo, recurso, resultado, pagina],
    queryFn: () => api<PageResponse<BackofficeAuditEvent>>(
      `/v1/backoffice/auditoria?busca=${encodeURIComponent(termo)}&recurso=${encodeURIComponent(recurso)}&resultado=${encodeURIComponent(resultado)}&pagina=${pagina}&tamanho=25`,
    ),
  });

  function pesquisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPagina(0);
    setTermo(busca.trim());
  }

  function limparFiltros() {
    setBusca('');
    setTermo('');
    setRecurso('');
    setResultado('');
    setPagina(0);
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">GOVERNANÇA</span><h1>Auditoria</h1><p>Eventos de acesso e alterações administrativas registrados na plataforma.</p></div></div>
    <section className="panel audit-panel" aria-label="Eventos de auditoria">
      <div className="table-toolbar">
        <form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar auditoria" maxLength={100} placeholder="Buscar ação, administrador, recurso ou justificativa" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form>
        <select className="catalog-select" aria-label="Filtrar recurso" value={recurso} onChange={event => { setRecurso(event.target.value); setPagina(0); }}><option value="">Todos os recursos</option><option value="ADMINISTRADOR">Administrador</option><option value="SESSAO">Sessão</option><option value="EMPRESA">Empresa</option><option value="ASSINATURA">Assinatura</option><option value="CATALOGO">Catálogo</option></select>
        <select className="catalog-select" aria-label="Filtrar resultado" value={resultado} onChange={event => { setResultado(event.target.value); setPagina(0); }}><option value="">Todos os resultados</option><option value="SUCESSO">Sucesso</option><option value="NEGADO">Negado</option><option value="FALHA">Falha</option></select>
        <button className="button-secondary" type="button" onClick={limparFiltros} disabled={!busca && !termo && !recurso && !resultado}>Limpar filtros</button>
        <span>{auditoria.data?.totalItens.toLocaleString('pt-BR') ?? '—'} eventos</span>
      </div>
      {auditoria.isError && <div className="alert error" role="alert">{auditoria.error.message}<button onClick={() => auditoria.refetch()}>Tentar novamente</button></div>}
      {auditoria.isPending ? <div className="loading-table"><span className="spinner" />Carregando auditoria…</div> : auditoria.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Data e hora</th><th>Administrador</th><th>Ação</th><th>Recurso</th><th>Resultado</th><th>Justificativa</th><th>Origem</th></tr></thead><tbody>
          {auditoria.data.itens.map(evento => <tr key={evento.id}><td>{formatDateTime(evento.criadoEm)}</td><td>{evento.administrador || `Administrador #${evento.administradorId ?? 'removido'}`}</td><td><code>{evento.acao}</code></td><td>{evento.recurso}{evento.recursoId ? ` · ${evento.recursoId}` : ''}</td><td><span className={`status-badge ${evento.resultado === 'SUCESSO' ? 'active' : evento.resultado === 'FALHA' ? 'warning' : 'inactive'}`}>{resultadoLabel(evento.resultado)}</span></td><td className="audit-reason">{evento.justificativa || '—'}</td><td title={evento.userAgent || undefined}>{evento.ipProtegido ? 'IP protegido' : 'Sem IP registrado'}{evento.userAgent ? <small>{evento.userAgent}</small> : null}</td></tr>)}
        </tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {auditoria.data.itens.length} de {auditoria.data.totalItens} eventos</span><div><button disabled={pagina === 0 || auditoria.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(auditoria.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= auditoria.data.totalPaginas || auditoria.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconHistory size={22} /></span><h2>Nenhum evento encontrado</h2><p>Os eventos de acesso e ações administrativas aparecerão aqui após serem registrados.</p></div>}
    </section>
  </>;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

function resultadoLabel(value: string) {
  return ({ SUCESSO: 'Sucesso', NEGADO: 'Negado', FALHA: 'Falha' } as Record<string, string>)[value] ?? value;
}
