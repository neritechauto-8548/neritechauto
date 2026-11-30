'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconSearch, IconUsers } from '@tabler/icons-react';
import { api, type BackofficeAccessProfile, type BackofficeAdministrator, type BackofficeAdministratorSession, type BackofficeIdentity, type PageResponse } from '@/lib/api';

export default function AdministradoresPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [situacao, setSituacao] = useState('');
  const [pagina, setPagina] = useState(0);
  const [alvo, setAlvo] = useState<BackofficeAdministrator | null>(null);
  const [alvoPerfis, setAlvoPerfis] = useState<BackofficeAdministrator | null>(null);
  const [erroSelecaoPerfis, setErroSelecaoPerfis] = useState('');
  const [adminSessoes, setAdminSessoes] = useState<BackofficeAdministrator | null>(null);
  const [sessaoAlvo, setSessaoAlvo] = useState<BackofficeAdministratorSession | null>(null);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [codigoMfa, setCodigoMfa] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const queryClient = useQueryClient();
  const identidade = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  const podeEditar = identidade.data?.permissoes.includes('usuarios.editar') ?? false;
  const podeGerenciarPerfis = podeEditar && (identidade.data?.perfis.includes('SUPERADMINISTRADOR') ?? false);
  const administradores = useQuery({
    queryKey: ['backoffice', 'administradores', termo, situacao, pagina],
    queryFn: () => api<PageResponse<BackofficeAdministrator>>(
      `/v1/backoffice/usuarios/administradores?busca=${encodeURIComponent(termo)}&situacao=${encodeURIComponent(situacao)}&pagina=${pagina}&tamanho=25`,
    ),
  });
  const sessoes = useQuery({
    queryKey: ['backoffice', 'admin-sessoes', adminSessoes?.id],
    queryFn: () => api<BackofficeAdministratorSession[]>(`/v1/backoffice/usuarios/administradores/${adminSessoes!.id}/sessoes`),
    enabled: Boolean(adminSessoes),
  });
  const perfisDisponiveis = useQuery({
    queryKey: ['backoffice', 'perfis-acesso'],
    queryFn: () => api<BackofficeAccessProfile[]>('/v1/backoffice/usuarios/perfis'),
    enabled: Boolean(alvoPerfis),
  });
  const perfisAtuais = useQuery({
    queryKey: ['backoffice', 'administrador-perfis', alvoPerfis?.id],
    queryFn: () => api<string[]>(`/v1/backoffice/usuarios/administradores/${alvoPerfis!.id}/acesso/perfis`),
    enabled: Boolean(alvoPerfis),
  });
  const atualizarAcesso = useMutation({
    mutationFn: () => {
      if (!alvo) throw new Error('Selecione um administrador.');
      return api<void>(`/v1/backoffice/usuarios/administradores/${alvo.id}/acesso`, {
        method: 'PUT', body: JSON.stringify({ ativo: !alvo.ativo, justificativa: justificativa.trim(), senhaAtual, codigoMfa }),
      });
    },
    onSuccess: async () => {
      fecharAcao();
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'administradores'] });
    },
  });
  const revogarSessao = useMutation({
    mutationFn: () => {
      if (!adminSessoes || !sessaoAlvo) throw new Error('Selecione uma sessão ativa.');
      return api<void>(`/v1/backoffice/usuarios/administradores/${adminSessoes.id}/sessoes/${sessaoAlvo.id}/revogar`, {
        method: 'POST', body: JSON.stringify({ justificativa: justificativa.trim(), senhaAtual, codigoMfa }),
      });
    },
    onSuccess: async () => {
      setSessaoAlvo(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); revogarSessao.reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['backoffice', 'admin-sessoes', adminSessoes?.id] }),
        queryClient.invalidateQueries({ queryKey: ['backoffice', 'administradores'] }),
      ]);
    },
  });
  const atualizarPerfis = useMutation({
    mutationFn: (dados: { perfis: string[]; senhaAtual: string; codigoMfa: string; justificativa: string }) => {
      if (!alvoPerfis) throw new Error('Selecione um administrador.');
      return api<void>(`/v1/backoffice/usuarios/administradores/${alvoPerfis.id}/acesso/perfis`, {
        method: 'PUT', body: JSON.stringify(dados),
      });
    },
    onSuccess: async () => {
      setAlvoPerfis(null); atualizarPerfis.reset();
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'administradores'] });
    },
  });

  function pesquisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setTermo(busca.trim()); setPagina(0);
  }

  function abrirAcao(admin: BackofficeAdministrator) {
    setAlvo(admin); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); atualizarAcesso.reset();
  }

  function fecharAcao() {
    setAlvo(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); atualizarAcesso.reset();
  }

  function confirmarAcao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); atualizarAcesso.mutate();
  }

  function abrirSessoes(admin: BackofficeAdministrator) {
    setAdminSessoes(admin); setSessaoAlvo(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); revogarSessao.reset();
  }

  function fecharSessoes() {
    setAdminSessoes(null); setSessaoAlvo(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); revogarSessao.reset();
  }

  function confirmarRevogacao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); revogarSessao.mutate();
  }

  function confirmarPerfis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    const selecionados = dados.getAll('perfil').map(String);
    if (!selecionados.length) { setErroSelecaoPerfis('Selecione pelo menos um perfil.'); return; }
    setErroSelecaoPerfis('');
    atualizarPerfis.mutate({
      perfis: selecionados,
      senhaAtual: String(dados.get('senhaAtual')),
      codigoMfa: String(dados.get('codigoMfa')),
      justificativa: String(dados.get('justificativa')).trim(),
    });
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">ACESSO ADMINISTRATIVO</span><h1>Administradores</h1><p>Contas do Backoffice, perfis, bloqueios temporários e sessões ativas.</p></div></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Tipos de usuários"><Link className="selected" href="/usuarios" aria-current="page">Administradores</Link><Link href="/usuarios/oficinas">Usuários das oficinas</Link><Link href="/usuarios/perfis">Perfis de acesso</Link></nav>
    <section className="panel admin-users-panel" aria-label="Administradores do Backoffice">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Pesquisar administradores" maxLength={100} placeholder="Buscar por nome, e-mail, perfil ou ID" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar estado do administrador" value={situacao} onChange={event => { setSituacao(event.target.value); setPagina(0); }}><option value="">Todos os estados</option><option value="ATIVO">Ativos</option><option value="BLOQUEADO">Bloqueados por tentativas</option><option value="INATIVO">Desativados</option></select><span>{administradores.data?.totalItens.toLocaleString('pt-BR') ?? '—'} administradores</span></div>
      {administradores.isError && <div className="alert error" role="alert">{administradores.error.message}<button onClick={() => administradores.refetch()}>Tentar novamente</button></div>}
      {administradores.isPending ? <div className="loading-table"><span className="spinner" />Carregando administradores…</div> : administradores.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Administrador</th><th>Perfil(is)</th><th>Estado</th><th>Tentativas</th><th>Sessões ativas</th><th>Último acesso</th><th>Bloqueado até</th>{(podeEditar || identidade.data?.permissoes.includes('usuarios.visualizar')) && <th>Acesso</th>}</tr></thead><tbody>{administradores.data.itens.map(admin => <tr key={admin.id}><td><strong>{admin.nome}</strong><small className="admin-email">{admin.email} · #{admin.id}</small></td><td>{admin.perfis || 'Sem perfil atribuído'}</td><td><span className={`status-badge ${!admin.ativo ? 'inactive' : admin.bloqueadoTemporariamente ? 'warning' : 'active'}`}>{!admin.ativo ? 'Desativado' : admin.bloqueadoTemporariamente ? 'Bloqueado temporariamente' : 'Ativo'}</span></td><td>{admin.falhasLogin} / 10</td><td><span>{admin.sessoesAtivas.toLocaleString('pt-BR')}</span><button className="button-secondary admin-session-button" onClick={() => abrirSessoes(admin)}>Gerenciar</button></td><td>{formatDateTime(admin.ultimoAcesso)}</td><td>{formatDateTime(admin.bloqueadoAte)}</td>{(podeEditar || identidade.data?.permissoes.includes('usuarios.visualizar')) && <td>{podeEditar && <div className="admin-access-actions">{podeGerenciarPerfis && admin.id !== identidade.data?.id && <button className="button-secondary" onClick={() => { setAlvoPerfis(admin); setErroSelecaoPerfis(''); atualizarPerfis.reset(); }}>Perfis</button>}<button className={admin.ativo ? 'button-danger' : 'button-secondary'} onClick={() => abrirAcao(admin)}>{admin.ativo ? 'Desativar' : 'Reativar'}</button></div>}</td>}</tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {administradores.data.itens.length} de {administradores.data.totalItens} administradores</span><div><button disabled={pagina === 0 || administradores.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(administradores.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= administradores.data.totalPaginas || administradores.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconUsers size={22} /></span><h2>Nenhum administrador encontrado</h2><p>{termo || situacao ? 'Revise os filtros e tente novamente.' : 'As contas administrativas criadas pelo bootstrap seguro aparecerão aqui.'}</p></div>}
    </section>
    {alvoPerfis && <div className="admin-access-backdrop"><section className="panel admin-access-dialog admin-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-profile-title"><form onSubmit={confirmarPerfis}><h2 id="admin-profile-title">Perfis de {alvoPerfis.nome}</h2><p>Selecione os perfis que serão atribuídos. A alteração exige senha, um novo código MFA e justificativa e será auditada.</p>{perfisDisponiveis.isError && <div className="alert error" role="alert">{perfisDisponiveis.error.message}<button type="button" onClick={() => perfisDisponiveis.refetch()}>Tentar novamente</button></div>}{perfisAtuais.isError && <div className="alert error" role="alert">{perfisAtuais.error.message}<button type="button" onClick={() => perfisAtuais.refetch()}>Tentar novamente</button></div>}{(perfisDisponiveis.isPending || perfisAtuais.isPending) ? <div className="loading-table"><span className="spinner" />Carregando perfis…</div> : <fieldset className="admin-profile-options"><legend>Perfis disponíveis</legend>{perfisDisponiveis.data?.map(perfil => <label key={perfil.codigo}><input type="checkbox" name="perfil" value={perfil.codigo} defaultChecked={perfisAtuais.data?.includes(perfil.codigo)} /><span><strong>{perfil.nome}</strong><small>{perfil.permissoes.length} permissões · {perfil.codigo}</small></span></label>)}</fieldset>}{erroSelecaoPerfis && <div className="alert error" role="alert">{erroSelecaoPerfis}</div>}<label htmlFor="profile-admin-password">Sua senha atual</label><input id="profile-admin-password" name="senhaAtual" type="password" autoComplete="current-password" required maxLength={128} /><label htmlFor="profile-admin-mfa">Novo código MFA</label><input id="profile-admin-mfa" name="codigoMfa" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /><label htmlFor="profile-admin-reason">Justificativa</label><textarea id="profile-admin-reason" name="justificativa" required minLength={10} maxLength={1000} placeholder="Descreva o motivo (mínimo de 10 caracteres)" />{atualizarPerfis.isError && <div className="alert error" role="alert">{atualizarPerfis.error.message}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setAlvoPerfis(null)} disabled={atualizarPerfis.isPending}>Cancelar</button><button type="submit" className="button-primary" disabled={atualizarPerfis.isPending || perfisDisponiveis.isPending || perfisAtuais.isPending || perfisDisponiveis.isError || perfisAtuais.isError || !perfisDisponiveis.data?.length}>{atualizarPerfis.isPending ? 'Validando…' : 'Salvar perfis'}</button></div></form></section></div>}
    {alvo && <div className="admin-access-backdrop"><section className="panel admin-access-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-access-title"><form onSubmit={confirmarAcao}><h2 id="admin-access-title">{alvo.ativo ? 'Desativar administrador' : 'Reativar administrador'}</h2><p>{alvo.ativo ? `A conta de ${alvo.nome} perderá o acesso e todas as sessões serão revogadas.` : `A conta de ${alvo.nome} voltará a poder entrar com o MFA previamente cadastrado.`} Para confirmar, informe senha, um novo código MFA e justificativa.</p><label htmlFor="admin-access-password">Sua senha atual</label><input id="admin-access-password" type="password" autoComplete="current-password" required maxLength={128} value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} /><label htmlFor="admin-access-mfa">Novo código MFA</label><input id="admin-access-mfa" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={codigoMfa} onChange={event => setCodigoMfa(event.target.value.replace(/\D/g, '').slice(0, 6))} /><label htmlFor="admin-access-reason">Justificativa</label><textarea id="admin-access-reason" required minLength={10} maxLength={1000} value={justificativa} onChange={event => setJustificativa(event.target.value)} placeholder="Descreva o motivo (mínimo de 10 caracteres)" />{atualizarAcesso.isError && <div className="alert error" role="alert">{atualizarAcesso.error.message}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={fecharAcao} disabled={atualizarAcesso.isPending}>Cancelar</button><button type="submit" className={alvo.ativo ? 'button-danger' : 'button-primary'} disabled={atualizarAcesso.isPending || codigoMfa.length !== 6 || justificativa.trim().length < 10}>{atualizarAcesso.isPending ? 'Validando…' : alvo.ativo ? 'Confirmar desativação' : 'Confirmar reativação'}</button></div></form></section></div>}
    {adminSessoes && <div className="admin-access-backdrop"><section className="panel admin-access-dialog admin-sessions-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-sessions-title"><header><div><h2 id="admin-sessions-title">Sessões · {adminSessoes.nome}</h2><p>As sessões são revogadas imediatamente e a ação fica auditada.</p></div><button className="button-secondary" onClick={fecharSessoes}>Fechar</button></header>{sessoes.isError && <div className="alert error" role="alert">{sessoes.error.message}<button onClick={() => sessoes.refetch()}>Tentar novamente</button></div>}{sessoes.isPending ? <div className="loading-table"><span className="spinner" />Consultando sessões…</div> : sessoes.data?.length ? <div className="admin-sessions-list">{sessoes.data.map(sessao => <article key={sessao.id} className="admin-session-row"><div><strong>{sessao.id.slice(0, 8)}…</strong><small>Criada {formatDateTime(sessao.criadaEm)} · Último uso {formatDateTime(sessao.ultimoUsoEm)}</small><small>Expira {formatDateTime(sessao.expiraEm)}</small></div><span className={`status-badge ${sessao.ativa ? 'active' : 'inactive'}`}>{sessao.ativa ? 'Ativa' : 'Encerrada'}</span>{sessao.ativa && podeEditar && adminSessoes.id !== identidade.data?.id && <button className="button-danger" onClick={() => { setSessaoAlvo(sessao); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); revogarSessao.reset(); }}>Revogar</button>}</article>)}</div> : <div className="empty-state"><span><IconUsers size={22} /></span><h2>Nenhuma sessão registrada</h2><p>A conta ainda não possui sessões administrativas armazenadas.</p></div>}{adminSessoes.id === identidade.data?.id && <p className="admin-session-self-note">Para encerrar a sua própria sessão, use a opção Sair no menu administrativo.</p>}{sessaoAlvo && <form className="admin-session-revoke-form" onSubmit={confirmarRevogacao}><h3>Revogar sessão {sessaoAlvo.id.slice(0, 8)}…</h3><label htmlFor="session-revoke-password">Sua senha atual</label><input id="session-revoke-password" type="password" autoComplete="current-password" required maxLength={128} value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} /><label htmlFor="session-revoke-mfa">Novo código MFA</label><input id="session-revoke-mfa" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={codigoMfa} onChange={event => setCodigoMfa(event.target.value.replace(/\D/g, '').slice(0, 6))} /><label htmlFor="session-revoke-reason">Justificativa</label><textarea id="session-revoke-reason" required minLength={10} maxLength={1000} value={justificativa} onChange={event => setJustificativa(event.target.value)} placeholder="Descreva o motivo (mínimo de 10 caracteres)" />{revogarSessao.isError && <div className="alert error" role="alert">{revogarSessao.error.message}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setSessaoAlvo(null)} disabled={revogarSessao.isPending}>Cancelar</button><button type="submit" className="button-danger" disabled={revogarSessao.isPending || codigoMfa.length !== 6 || justificativa.trim().length < 10}>{revogarSessao.isPending ? 'Revogando…' : 'Confirmar revogação'}</button></div></form>}</section></div>}
  </>;
}

function formatDateTime(value: string | null) {
  return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem registro';
}
