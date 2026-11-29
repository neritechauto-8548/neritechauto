'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconAdjustments, IconCircleCheck, IconCircleX, IconPlus, IconSearch } from '@tabler/icons-react';
import { ApiError, api, type BackofficeFeatureFlag } from '@/lib/api';

export default function AdministracaoPage() {
  const client = useQueryClient();
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [flagPendente, setFlagPendente] = useState<BackofficeFeatureFlag | null>(null);
  const [erro, setErro] = useState('');
  const flags = useQuery({
    queryKey: ['backoffice', 'administracao', 'feature-flags', termo],
    queryFn: () => api<BackofficeFeatureFlag[]>(`/v1/backoffice/administracao/feature-flags${termo ? `?busca=${encodeURIComponent(termo)}` : ''}`),
  });
  const criar = useMutation({
    mutationFn: (body: { codigo: string; nome: string; descricao: string }) => api<BackofficeFeatureFlag>('/v1/backoffice/administracao/feature-flags', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: async () => { setErro(''); setMostrarFormulario(false); await client.invalidateQueries({ queryKey: ['backoffice', 'administracao', 'feature-flags'] }); },
    onError: error => setErro(message(error)),
  });
  const atualizar = useMutation({
    mutationFn: ({ flag, habilitada, justificativa }: { flag: BackofficeFeatureFlag; habilitada: boolean; justificativa: string }) => api<void>(`/v1/backoffice/administracao/feature-flags/${flag.id}/estado`, { method: 'PUT', body: JSON.stringify({ versao: flag.versao, habilitada, justificativa }) }),
    onSuccess: async () => { setErro(''); setFlagPendente(null); await client.invalidateQueries({ queryKey: ['backoffice', 'administracao', 'feature-flags'] }); },
    onError: error => setErro(message(error)),
  });
  const quantidadeAtiva = useMemo(() => flags.data?.filter(flag => flag.habilitada).length ?? 0, [flags.data]);

  function pesquisar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setTermo(busca.trim()); }
  function alterar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!flagPendente) return;
    const justificativa = String(new FormData(event.currentTarget).get('justificativa')).trim();
    if (justificativa.length < 10) { setErro('Informe uma justificativa com pelo menos 10 caracteres.'); return; }
    atualizar.mutate({ flag: flagPendente, habilitada: !flagPendente.habilitada, justificativa });
  }

  return <>
    <div className="page-heading">
      <div><span className="eyebrow">ADMINISTRAÇÃO · CONFIGURAÇÃO</span><h1>Feature flags</h1><p>Cadastre e controle chaves de funcionalidades com histórico administrativo auditável.</p></div>
      <button className="button-primary" onClick={() => { setErro(''); setMostrarFormulario(value => !value); }}><IconPlus size={16} /> Nova flag</button>
    </div>
    <div className="metrics-grid admin-flags-metrics">
      <article className="metric-card"><div className="metric-top"><span>Flags cadastradas</span><span className="metric-icon"><IconAdjustments /></span></div><strong>{flags.data?.length ?? (flags.isPending ? '—' : 0)}</strong><small>Chaves administrativas registradas</small></article>
      <article className="metric-card"><div className="metric-top"><span>Habilitadas</span><span className="metric-icon"><IconCircleCheck /></span></div><strong>{flags.data ? quantidadeAtiva : '—'}</strong><small>Estado persistido atualmente</small></article>
      <article className="metric-card"><div className="metric-top"><span>Desabilitadas</span><span className="metric-icon"><IconCircleX /></span></div><strong>{flags.data ? flags.data.length - quantidadeAtiva : '—'}</strong><small>Novas flags começam desabilitadas</small></article>
      <article className="metric-card"><div className="metric-top"><span>Governança</span><span className="metric-icon"><IconAdjustments /></span></div><strong>Auditada</strong><small>Alterações exigem justificativa</small></article>
    </div>
    <div className="alert info" role="note">O estado da flag fica persistido no Backoffice. Um módulo só é afetado quando seu código consulta essa chave; a gravação da flag não conecta automaticamente funcionalidades ainda não integradas.</div>
    {erro && <div className="alert error" role="alert">{erro}<button onClick={() => setErro('')}>Fechar</button></div>}
    {mostrarFormulario && <form className="company-action-panel flag-create-form" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); criar.mutate({ codigo: String(form.get('codigo')), nome: String(form.get('nome')), descricao: String(form.get('descricao')) }); }}>
      <div><h2>Nova feature flag</h2><p>Use um código estável, em minúsculas e no formato domínio.recurso. A criação inicia desabilitada.</p></div>
      <label>Código<input name="codigo" required minLength={3} maxLength={120} pattern="[a-z][a-z0-9]*(\.[a-z][a-z0-9_-]*)+" placeholder="catalogo.nova-funcionalidade" /></label>
      <label>Nome<input name="nome" required minLength={3} maxLength={120} placeholder="Nome da funcionalidade" /></label>
      <label>Descrição<textarea name="descricao" required minLength={10} maxLength={500} rows={3} placeholder="Descreva o objetivo e o módulo consumidor desta flag." /></label>
      <div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setMostrarFormulario(false)}>Cancelar</button><button className="button-primary" disabled={criar.isPending}>{criar.isPending ? 'Salvando…' : 'Criar desabilitada'}</button></div>
    </form>}
    {flagPendente && <form className="company-action-panel flag-confirm-form" onSubmit={alterar}>
      <div><h2>{flagPendente.habilitada ? 'Desabilitar' : 'Habilitar'} “{flagPendente.nome}”?</h2><p>Essa alteração será registrada na auditoria administrativa.</p></div>
      <label>Justificativa<textarea name="justificativa" required minLength={10} maxLength={1000} rows={3} placeholder="Explique o motivo desta alteração." /></label>
      <div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setFlagPendente(null)}>Cancelar</button><button className={flagPendente.habilitada ? 'button-danger' : 'button-primary'} disabled={atualizar.isPending}>{atualizar.isPending ? 'Salvando…' : flagPendente.habilitada ? 'Desabilitar flag' : 'Habilitar flag'}</button></div>
    </form>}
    <section className="panel company-panel admin-flags-panel">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={15} /><input value={busca} onChange={event => setBusca(event.target.value)} placeholder="Buscar por código, nome ou descrição" aria-label="Buscar feature flags" maxLength={100} /><button>Buscar</button></form><span>{flags.data?.length ?? 0} flags</span></div>
      {flags.isPending ? <div className="loading-table"><span className="spinner" />Carregando flags…</div> : flags.isError ? <div className="alert error" role="alert">{message(flags.error)}</div> : !flags.data?.length ? <div className="empty-dashboard"><span className="empty-icon"><IconAdjustments size={19} /></span><div><h2>Nenhuma feature flag encontrada</h2><p>Cadastre uma chave para começar a administrar a disponibilidade de funcionalidades.</p></div></div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Feature flag</th><th>Estado</th><th>Última alteração</th><th>Ação</th></tr></thead><tbody>{flags.data.map(flag => <tr key={flag.id}><td><div className="flag-name"><strong>{flag.nome}</strong><code>{flag.codigo}</code><small>{flag.descricao}</small></div></td><td><span className={`status-badge ${flag.habilitada ? 'active' : 'inactive'}`}><i />{flag.habilitada ? 'Habilitada' : 'Desabilitada'}</span></td><td>{flag.atualizadoEm ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(flag.atualizadoEm)) : '—'}</td><td><button className="button-secondary" disabled={atualizar.isPending} onClick={() => { setErro(''); setFlagPendente(flag); }}>{flag.habilitada ? 'Desabilitar' : 'Habilitar'}</button></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}

function message(error: unknown) { return error instanceof ApiError ? error.message : 'Não foi possível carregar ou atualizar as feature flags.'; }
