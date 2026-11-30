'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconSearch, IconUsers } from '@tabler/icons-react';
import { api, type BackofficeWorkshopUser, type PageResponse } from '@/lib/api';

export default function UsuariosOficinasPage() {
  const [busca, setBusca] = useState(''); const [termo, setTermo] = useState('');
  const [situacao, setSituacao] = useState(''); const [pagina, setPagina] = useState(0);
  const usuarios = useQuery({
    queryKey: ['backoffice', 'usuarios-oficinas', termo, situacao, pagina],
    queryFn: () => api<PageResponse<BackofficeWorkshopUser>>(`/v1/backoffice/usuarios/oficinas?busca=${encodeURIComponent(termo)}&situacao=${encodeURIComponent(situacao)}&pagina=${pagina}&tamanho=25`),
  });
  function pesquisar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setTermo(busca.trim()); setPagina(0); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">ACESSO À PLATAFORMA</span><h1>Usuários das oficinas</h1><p>Consulta de identidades e acesso por oficina. Senhas, tokens e dados de clientes não são exibidos.</p></div></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Tipos de usuários"><Link href="/usuarios">Administradores</Link><Link className="selected" href="/usuarios/oficinas" aria-current="page">Usuários das oficinas</Link><Link href="/usuarios/perfis">Perfis de acesso</Link></nav>
    <section className="panel admin-users-panel" aria-label="Usuários das oficinas">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar usuários das oficinas" maxLength={100} placeholder="Buscar por oficina, nome, e-mail, login ou grupo" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar situação do usuário" value={situacao} onChange={event => { setSituacao(event.target.value); setPagina(0); }}><option value="">Todas as situações</option><option value="ATIVO">Ativos</option><option value="INATIVO">Inativos</option><option value="BLOQUEADO">Bloqueados</option><option value="CONVITE_PENDENTE">Convites pendentes</option></select><span>{usuarios.data?.totalItens.toLocaleString('pt-BR') ?? '—'} usuários</span></div>
      {usuarios.isError && <div className="alert error" role="alert">{usuarios.error.message}<button onClick={() => usuarios.refetch()}>Tentar novamente</button></div>}
      {usuarios.isPending ? <div className="loading-table"><span className="spinner" />Carregando usuários…</div> : usuarios.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table workshop-users-table"><thead><tr><th>Usuário</th><th>Oficina</th><th>Grupo</th><th>Situação</th><th>Sessões ativas</th><th>Último acesso</th></tr></thead><tbody>{usuarios.data.itens.map(user => <tr key={`${user.empresaId}-${user.id}`}><td><strong>{user.nome}</strong><small>{user.email} · login {user.login}</small></td><td>{user.empresa}<small>#{user.empresaId}</small></td><td>{user.grupo || 'Sem grupo'}</td><td><span className={`status-badge ${statusClass(user.situacao)}`}>{statusLabel(user.situacao)}</span></td><td>{user.sessoesAtivas.toLocaleString('pt-BR')}</td><td>{formatDate(user.ultimoAcesso)}</td></tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {usuarios.data.itens.length} de {usuarios.data.totalItens} usuários</span><div><button disabled={pagina === 0 || usuarios.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(usuarios.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= usuarios.data.totalPaginas || usuarios.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconUsers size={22} /></span><h2>Nenhum usuário encontrado</h2><p>{termo || situacao ? 'Revise a busca ou o filtro e tente novamente.' : 'Não há usuários de oficinas disponíveis para consulta.'}</p></div>}
      <footer className="report-footnote">Consulta somente de leitura, protegida pela permissão de usuários da plataforma. Ela não concede acesso à sessão da oficina nem aos dados de seus clientes.</footer>
    </section>
  </>;
}

function statusLabel(status: string) { return ({ ATIVO: 'Ativo', INATIVO: 'Inativo', BLOQUEADO: 'Bloqueado', CONVITE_PENDENTE: 'Convite pendente' } as Record<string, string>)[status] ?? status; }
function statusClass(status: string) { return status === 'ATIVO' ? 'active' : status === 'BLOQUEADO' || status === 'CONVITE_PENDENTE' ? 'warning' : 'inactive'; }
function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem registro'; }
