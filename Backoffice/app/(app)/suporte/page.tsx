'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconHelpCircle, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeIdentity, type EmpresaResumo, type PageResponse, type SupportResponsible, type SupportTicket, type SupportTicketDetail } from '@/lib/api';

const statuses = ['ABERTO', 'EM_ANDAMENTO', 'AGUARDANDO_CLIENTE', 'RESOLVIDO', 'FECHADO'] as const;
const categories = ['ACESSO', 'COBRANCA', 'CADASTRO', 'VEICULO', 'TECNICO', 'OUTRO'] as const;
const priorities = ['BAIXA', 'NORMAL', 'ALTA', 'URGENTE'] as const;

export default function SuportePage() {
  const queryClient = useQueryClient();
  const identity = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me') });
  const podeEditar = identity.data?.permissoes.includes('suporte.editar') ?? false;
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [status, setStatus] = useState('');
  const [categoria, setCategoria] = useState('');
  const [prioridade, setPrioridade] = useState('');
  const [pagina, setPagina] = useState(0);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [criando, setCriando] = useState(false);
  const params = new URLSearchParams({ busca: termo, pagina: String(pagina), tamanho: '25' });
  if (status) params.set('status', status);
  if (categoria) params.set('categoria', categoria);
  if (prioridade) params.set('prioridade', prioridade);
  const fila = useQuery({ queryKey: ['backoffice', 'suporte', termo, status, categoria, prioridade, pagina], queryFn: () => api<PageResponse<SupportTicket>>(`/v1/backoffice/suporte/chamados?${params}`) });
  const detalhes = useQuery({ queryKey: ['backoffice', 'suporte', 'chamado', selecionado], queryFn: () => api<SupportTicketDetail>(`/v1/backoffice/suporte/chamados/${selecionado}`), enabled: selecionado !== null });
  const atualizarFila = async () => { await queryClient.invalidateQueries({ queryKey: ['backoffice', 'suporte'] }); };
  const criar = useMutation({ mutationFn: (body: object) => api<number>('/v1/backoffice/suporte/chamados', { method: 'POST', body: JSON.stringify(body) }), onSuccess: async id => { setCriando(false); setSelecionado(id); await atualizarFila(); } });
  const interagir = useMutation({ mutationFn: ({ id, body }: { id: number; body: object }) => api<void>(`/v1/backoffice/suporte/chamados/${id}/interacoes`, { method: 'POST', body: JSON.stringify(body) }), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['backoffice', 'suporte', 'chamado', selecionado] }); await atualizarFila(); } });
  const atribuir = useMutation({ mutationFn: ({ id, responsavelId }: { id: number; responsavelId: number | null }) => api<void>(`/v1/backoffice/suporte/chamados/${id}/responsavel`, { method: 'PUT', body: JSON.stringify({ responsavelId }) }), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['backoffice', 'suporte', 'chamado', selecionado] }); await atualizarFila(); } });

  function pesquisar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPagina(0); setTermo(busca.trim()); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">OPERAÇÕES</span><h1>Suporte</h1><p>Fila interna de atendimento às oficinas, com prazos e histórico administrativo.</p></div><div className="support-heading-actions"><Link className="button-secondary" href="/suporte/conhecimento">Base de conhecimento</Link>{podeEditar && <button className="button-primary" type="button" onClick={() => setCriando(value => !value)}>{criando ? 'Fechar cadastro' : '+ Abrir chamado'}</button>}</div></div>
    {criando && podeEditar && <NovoChamado onCancel={() => { setCriando(false); criar.reset(); }} onSubmit={body => criar.mutate(body)} pending={criar.isPending} error={criar.error?.message} />}
    <section className="panel audit-panel" aria-label="Fila de suporte">
      <div className="table-toolbar">
        <form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Buscar chamados" maxLength={100} placeholder="Buscar empresa, solicitante ou assunto" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form>
        <select className="catalog-select" aria-label="Filtrar estado" value={status} onChange={event => { setStatus(event.target.value); setPagina(0); }}><option value="">Todos os estados</option>{statuses.map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}</select>
        <select className="catalog-select" aria-label="Filtrar categoria" value={categoria} onChange={event => { setCategoria(event.target.value); setPagina(0); }}><option value="">Todas as categorias</option>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select>
        <select className="catalog-select" aria-label="Filtrar prioridade" value={prioridade} onChange={event => { setPrioridade(event.target.value); setPagina(0); }}><option value="">Todas as prioridades</option>{priorities.map(value => <option key={value} value={value}>{priorityLabel(value)}</option>)}</select>
        <span>{fila.data?.totalItens.toLocaleString('pt-BR') ?? '—'} chamados</span>
      </div>
      {fila.isError && <div className="alert error" role="alert">{fila.error.message}<button onClick={() => fila.refetch()}>Tentar novamente</button></div>}
      {fila.isPending ? <div className="loading-table"><span className="spinner" />Carregando chamados…</div> : fila.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Chamado</th><th>Oficina / solicitante</th><th>Categoria</th><th>Prioridade</th><th>Estado</th><th>Prazo SLA</th><th>Responsável</th></tr></thead><tbody>
          {fila.data.itens.map(item => <tr key={item.id} className={selecionado === item.id ? 'support-selected-row' : undefined}><td><button className="support-ticket-link" type="button" onClick={() => setSelecionado(value => value === item.id ? null : item.id)}>#{item.id} · {item.assunto}</button><small>{formatDateTime(item.criadoEm)}</small></td><td><Link href={`/empresas/${item.empresaId}`}>{item.empresa}</Link><small>{item.solicitanteNome}{item.solicitanteEmail ? ` · ${item.solicitanteEmail}` : ''}</small></td><td>{categoryLabel(item.categoria)}</td><td><span className={`status-badge ${priorityClass(item.prioridade)}`}>{priorityLabel(item.prioridade)}</span></td><td><span className={`status-badge ${statusClass(item.status)}`}>{statusLabel(item.status)}</span></td><td className={isOverdue(item.slaVenceEm) && !['RESOLVIDO', 'FECHADO'].includes(item.status) ? 'support-overdue' : undefined}>{formatDateTime(item.slaVenceEm)}</td><td>{item.responsavel ?? 'Não atribuído'}</td></tr>)}
        </tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {fila.data.itens.length} de {fila.data.totalItens} chamados</span><div><button disabled={pagina === 0 || fila.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(fila.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= fila.data.totalPaginas || fila.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconHelpCircle size={22} /></span><h2>Nenhum chamado encontrado</h2><p>{termo || status || categoria || prioridade ? 'Altere os filtros para consultar outros chamados.' : 'Chamados abertos pela equipe aparecerão nesta fila.'}</p></div>}
    </section>
    {selecionado !== null && <DetalheChamado data={detalhes.data} loading={detalhes.isPending} error={detalhes.error?.message} podeEditar={podeEditar} fechar={() => setSelecionado(null)} onSubmit={body => interagir.mutate({ id: selecionado, body })} pending={interagir.isPending} mutationError={interagir.error?.message} onAssign={responsavelId => atribuir.mutate({ id: selecionado, responsavelId })} assigning={atribuir.isPending} assignmentError={atribuir.error?.message} />}
  </>;
}

function NovoChamado({ onCancel, onSubmit, pending, error }: { onCancel: () => void; onSubmit: (body: object) => void; pending: boolean; error?: string }) {
  const [empresaBusca, setEmpresaBusca] = useState('');
  const [empresaId, setEmpresaId] = useState('');
  const [assunto, setAssunto] = useState('');
  const [solicitanteNome, setSolicitanteNome] = useState('');
  const [solicitanteEmail, setSolicitanteEmail] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState<(typeof categories)[number]>('OUTRO');
  const [prioridade, setPrioridade] = useState<(typeof priorities)[number]>('NORMAL');
  const termo = empresaBusca.trim().length >= 2 ? empresaBusca.trim() : '';
  const empresas = useQuery({ queryKey: ['backoffice', 'suporte', 'empresas', termo], queryFn: () => api<PageResponse<EmpresaResumo>>(`/v1/backoffice/empresas?busca=${encodeURIComponent(termo)}&pagina=0&tamanho=10&situacao=TODAS&ordem=NOME_ASC`), enabled: termo.length > 0 });
  const empresa = useMemo(() => empresas.data?.itens.find(item => String(item.id) === empresaId), [empresas.data, empresaId]);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSubmit({ empresaId: Number(empresaId), solicitanteNome, solicitanteEmail: solicitanteEmail || null, assunto, categoria, prioridade, descricao }); }
  return <section className="panel support-form-panel"><div className="support-section-heading"><div><h2>Abrir chamado</h2><p>O prazo é calculado pela prioridade e configurado por ambiente.</p></div></div><form onSubmit={submit} className="support-form">
    <label>Buscar oficina<input required minLength={2} placeholder="Digite pelo menos 2 caracteres" value={empresaBusca} onChange={event => { setEmpresaBusca(event.target.value); setEmpresaId(''); }} /></label>
    {termo && !empresaId && <div className="support-company-options" role="listbox" aria-label="Resultados de oficinas">{empresas.isPending ? <span>Buscando oficinas…</span> : empresas.data?.itens.length ? empresas.data.itens.map(item => <button key={item.id} type="button" onClick={() => setEmpresaId(String(item.id))}>{item.nomeFantasia || item.razaoSocial || `Oficina #${item.id}`}<small>{item.documento || `Empresa #${item.id}`}</small></button>) : <span>{empresas.isError ? empresas.error.message : 'Nenhuma oficina encontrada.'}</span>}</div>}
    {empresa && <p className="support-company-selected">Oficina selecionada: <strong>{empresa.nomeFantasia || empresa.razaoSocial}</strong> · #{empresa.id}</p>}
    <div className="support-form-grid"><label>Solicitante<input required maxLength={160} value={solicitanteNome} onChange={event => setSolicitanteNome(event.target.value)} /></label><label>E-mail do solicitante<input type="email" maxLength={254} value={solicitanteEmail} onChange={event => setSolicitanteEmail(event.target.value)} /></label><label>Assunto<input required maxLength={180} value={assunto} onChange={event => setAssunto(event.target.value)} /></label><label>Categoria<select aria-label="Categoria do chamado" value={categoria} onChange={event => setCategoria(event.target.value as typeof categoria)}>{categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></label><label>Prioridade<select aria-label="Prioridade do chamado" value={prioridade} onChange={event => setPrioridade(event.target.value as typeof prioridade)}>{priorities.map(value => <option key={value} value={value}>{priorityLabel(value)}</option>)}</select></label></div>
    <label>Descrição inicial<textarea required minLength={3} maxLength={4000} rows={4} value={descricao} onChange={event => setDescricao(event.target.value)} /></label>
    {error && <div className="alert error" role="alert">{error}</div>}<div className="support-form-actions"><button className="button-secondary" type="button" onClick={onCancel}>Cancelar</button><button className="button-primary" type="submit" disabled={pending || !empresaId}>{pending ? 'Abrindo…' : 'Criar chamado'}</button></div>
  </form></section>;
}

function DetalheChamado({ data, loading, error, podeEditar, fechar, onSubmit, pending, mutationError, onAssign, assigning, assignmentError }: { data?: SupportTicketDetail; loading: boolean; error?: string; podeEditar: boolean; fechar: () => void; onSubmit: (body: object) => void; pending: boolean; mutationError?: string; onAssign: (responsavelId: number | null) => void; assigning: boolean; assignmentError?: string }) {
  const [tipo, setTipo] = useState<'NOTA_INTERNA' | 'MUDANCA_STATUS'>('NOTA_INTERNA');
  const [conteudo, setConteudo] = useState('');
  const [novoStatus, setNovoStatus] = useState<(typeof statuses)[number]>('EM_ANDAMENTO');
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSubmit({ tipo, conteudo, novoStatus: tipo === 'MUDANCA_STATUS' ? novoStatus : null }); setConteudo(''); }
  return <section className="panel support-detail-panel" aria-label="Detalhe do chamado"><div className="support-section-heading"><div><span className="eyebrow">HISTÓRICO</span><h2>{data ? `Chamado #${data.chamado.id} · ${data.chamado.assunto}` : 'Detalhe do chamado'}</h2></div><button className="button-secondary" type="button" onClick={fechar}>Fechar detalhe</button></div>
    {loading ? <div className="loading-table"><span className="spinner" />Carregando histórico…</div> : error ? <div className="alert error" role="alert">{error}</div> : data && <><div className="support-detail-meta"><span>{data.chamado.empresa} · {data.chamado.solicitanteNome}</span><span className={`status-badge ${statusClass(data.chamado.status)}`}>{statusLabel(data.chamado.status)}</span><span>SLA: {formatDateTime(data.chamado.slaVenceEm)}</span></div>{podeEditar && <AtribuirResponsavel chamado={data.chamado} onAssign={onAssign} pending={assigning} error={assignmentError} />}<ol className="support-timeline">{data.interacoes.map(item => <li key={item.id}><span className="support-timeline-dot" /><div><strong>{interactionLabel(item.tipo)}{item.administrador ? ` · ${item.administrador}` : ''}</strong>{item.tipo === 'MUDANCA_STATUS' && item.statusAnterior && item.statusNovo && <p>{statusLabel(item.statusAnterior)} → {statusLabel(item.statusNovo)}</p>}<p className="support-note-content">{item.conteudo}</p><time>{formatDateTime(item.criadoEm)}</time></div></li>)}</ol>
      {podeEditar && <form className="support-reply-form" onSubmit={submit}><h3>Adicionar ao histórico</h3><div className="support-form-grid"><label>Tipo<select value={tipo} onChange={event => setTipo(event.target.value as typeof tipo)}><option value="NOTA_INTERNA">Nota interna</option><option value="MUDANCA_STATUS">Alteração de estado</option></select></label>{tipo === 'MUDANCA_STATUS' && <label>Novo estado<select value={novoStatus} onChange={event => setNovoStatus(event.target.value as typeof novoStatus)}>{statuses.filter(value => value !== data.chamado.status).map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}</select></label>}</div><label>Nota / justificativa<textarea required minLength={3} maxLength={4000} rows={3} value={conteudo} onChange={event => setConteudo(event.target.value)} /></label>{mutationError && <div className="alert error" role="alert">{mutationError}</div>}<div className="support-form-actions"><button className="button-primary" disabled={pending}>{pending ? 'Salvando…' : tipo === 'MUDANCA_STATUS' ? 'Atualizar estado' : 'Adicionar nota interna'}</button></div></form>}
    </>}
  </section>;
}

function AtribuirResponsavel({ chamado, onAssign, pending, error }: { chamado: SupportTicket; onAssign: (responsavelId: number | null) => void; pending: boolean; error?: string }) {
  const responsaveis = useQuery({ queryKey: ['backoffice', 'suporte', 'responsaveis'], queryFn: () => api<SupportResponsible[]>('/v1/backoffice/suporte/chamados/responsaveis') });
  const [selecionado, setSelecionado] = useState(chamado.responsavelId === null ? '' : String(chamado.responsavelId));
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onAssign(selecionado ? Number(selecionado) : null); }
  return <form className="support-assign-form" onSubmit={submit}><label htmlFor="responsavel-chamado">Responsável</label><select id="responsavel-chamado" aria-label="Responsável do chamado" value={selecionado} onChange={event => setSelecionado(event.target.value)} disabled={responsaveis.isPending}><option value="">Sem responsável</option>{responsaveis.data?.map(item => <option value={item.id} key={item.id}>{item.nome}</option>)}</select><button className="button-secondary" type="submit" disabled={pending || responsaveis.isPending || selecionado === (chamado.responsavelId === null ? '' : String(chamado.responsavelId))}>{pending ? 'Atribuindo…' : 'Atribuir'}</button>{(error || responsaveis.error) && <span className="support-assignment-error" role="alert">{error || responsaveis.error?.message}</span>}</form>;
}

function formatDateTime(value: string) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); }
function isOverdue(value: string) { return new Date(value).getTime() < Date.now(); }
function statusLabel(value: string) { return ({ ABERTO: 'Aberto', EM_ANDAMENTO: 'Em andamento', AGUARDANDO_CLIENTE: 'Aguardando oficina', RESOLVIDO: 'Resolvido', FECHADO: 'Fechado' } as Record<string, string>)[value] ?? value; }
function categoryLabel(value: string) { return ({ ACESSO: 'Acesso', COBRANCA: 'Cobrança', CADASTRO: 'Cadastro', VEICULO: 'Veículos', TECNICO: 'Técnico', OUTRO: 'Outro' } as Record<string, string>)[value] ?? value; }
function priorityLabel(value: string) { return ({ BAIXA: 'Baixa', NORMAL: 'Normal', ALTA: 'Alta', URGENTE: 'Urgente' } as Record<string, string>)[value] ?? value; }
function priorityClass(value: string) { return value === 'URGENTE' || value === 'ALTA' ? 'warning' : value === 'BAIXA' ? 'inactive' : 'active'; }
function statusClass(value: string) { return value === 'RESOLVIDO' || value === 'FECHADO' ? 'inactive' : value === 'AGUARDANDO_CLIENTE' ? 'warning' : 'active'; }
function interactionLabel(value: string) { return ({ ABERTURA: 'Abertura do chamado', NOTA_INTERNA: 'Nota interna', MUDANCA_STATUS: 'Mudança de estado', MUDANCA_RESPONSAVEL: 'Atribuição de responsável' } as Record<string, string>)[value] ?? value; }
