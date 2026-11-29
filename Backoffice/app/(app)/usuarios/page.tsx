'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconSearch, IconUsers } from '@tabler/icons-react';
import { api, type BackofficeAdministrator, type PageResponse } from '@/lib/api';

export default function AdministradoresPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [situacao, setSituacao] = useState('');
  const [pagina, setPagina] = useState(0);
  const administradores = useQuery({
    queryKey: ['backoffice', 'administradores', termo, situacao, pagina],
    queryFn: () => api<PageResponse<BackofficeAdministrator>>(
      `/v1/backoffice/usuarios/administradores?busca=${encodeURIComponent(termo)}&situacao=${encodeURIComponent(situacao)}&pagina=${pagina}&tamanho=25`,
    ),
  });

  function pesquisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setTermo(busca.trim()); setPagina(0);
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">ACESSO ADMINISTRATIVO</span><h1>Administradores</h1><p>Contas do Backoffice, perfis, bloqueios temporários e sessões ativas.</p></div></div>
    <section className="panel admin-users-panel" aria-label="Administradores do Backoffice">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar administradores" maxLength={100} placeholder="Buscar por nome, e-mail, perfil ou ID" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar estado do administrador" value={situacao} onChange={event => { setSituacao(event.target.value); setPagina(0); }}><option value="">Todos os estados</option><option value="ATIVO">Ativos</option><option value="BLOQUEADO">Bloqueados por tentativas</option><option value="INATIVO">Desativados</option></select><span>{administradores.data?.totalItens.toLocaleString('pt-BR') ?? '—'} administradores</span></div>
      {administradores.isError && <div className="alert error" role="alert">{administradores.error.message}<button onClick={() => administradores.refetch()}>Tentar novamente</button></div>}
      {administradores.isPending ? <div className="loading-table"><span className="spinner" />Carregando administradores…</div> : administradores.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Administrador</th><th>Perfil(is)</th><th>Estado</th><th>Tentativas</th><th>Sessões ativas</th><th>Último acesso</th><th>Bloqueado até</th></tr></thead><tbody>{administradores.data.itens.map(admin => <tr key={admin.id}><td><strong>{admin.nome}</strong><small className="admin-email">{admin.email} · #{admin.id}</small></td><td>{admin.perfis || 'Sem perfil atribuído'}</td><td><span className={`status-badge ${!admin.ativo ? 'inactive' : admin.bloqueadoTemporariamente ? 'warning' : 'active'}`}>{!admin.ativo ? 'Desativado' : admin.bloqueadoTemporariamente ? 'Bloqueado temporariamente' : 'Ativo'}</span></td><td>{admin.falhasLogin} / 10</td><td>{admin.sessoesAtivas.toLocaleString('pt-BR')}</td><td>{formatDateTime(admin.ultimoAcesso)}</td><td>{formatDateTime(admin.bloqueadoAte)}</td></tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {administradores.data.itens.length} de {administradores.data.totalItens} administradores</span><div><button disabled={pagina === 0 || administradores.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(administradores.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= administradores.data.totalPaginas || administradores.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconUsers size={22} /></span><h2>Nenhum administrador encontrado</h2><p>{termo || situacao ? 'Revise os filtros e tente novamente.' : 'As contas administrativas criadas pelo bootstrap seguro aparecerão aqui.'}</p></div>}
    </section>
  </>;
}

function formatDateTime(value: string | null) {
  return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem registro';
}
