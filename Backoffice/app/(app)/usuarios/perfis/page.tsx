'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { IconLock, IconShieldCheck } from '@tabler/icons-react';
import { api, type BackofficeAccessProfile } from '@/lib/api';

export default function PerfisAcessoPage() {
  const perfis = useQuery({
    queryKey: ['backoffice', 'perfis-acesso'],
    queryFn: () => api<BackofficeAccessProfile[]>('/v1/backoffice/usuarios/perfis'),
  });

  return <>
    <div className="page-heading"><div><span className="eyebrow">ACESSO À PLATAFORMA</span><h1>Perfis de acesso</h1><p>Consulte as permissões vinculadas aos perfis administrativos. Esta tela é somente leitura.</p></div></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Tipos de usuários"><Link href="/usuarios">Administradores</Link><Link href="/usuarios/oficinas">Usuários das oficinas</Link><Link className="selected" href="/usuarios/perfis" aria-current="page">Perfis de acesso</Link></nav>
    <div className="alert info" role="note">As permissões são atribuídas pelo perfil. A matriz abaixo não altera acessos nem permite conceder privilégios.</div>
    <section className="panel admin-users-panel" aria-label="Matriz de perfis e permissões">
      {perfis.isError && <div className="alert error" role="alert">{perfis.error.message}<button onClick={() => perfis.refetch()}>Tentar novamente</button></div>}
      {perfis.isPending ? <div className="loading-table"><span className="spinner" />Carregando perfis…</div> : perfis.data?.length ? <div className="access-profile-grid">{perfis.data.map(perfil => <article className="panel access-profile-card" key={perfil.codigo}>
        <header><span className="metric-icon"><IconShieldCheck size={18} /></span><div><h2>{perfil.nome}</h2><code>{perfil.codigo}</code></div><span className="status-badge inactive">{perfil.permissoes.length} permissões</span></header>
        {perfil.permissoes.length ? <ul>{perfil.permissoes.map(permissao => <li key={permissao.codigo}><IconLock size={14} /><span>{permissao.descricao}</span><code>{permissao.codigo}</code></li>)}</ul> : <p className="access-profile-empty">Nenhuma permissão vinculada.</p>}
      </article>)}</div> : <div className="empty-state"><span><IconShieldCheck size={22} /></span><h2>Nenhum perfil cadastrado</h2><p>Os perfis administrativos cadastrados aparecerão aqui.</p></div>}
    </section>
  </>;
}
