'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconBook2, IconChevronLeft, IconChevronRight, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeIdentity, type PageResponse, type SupportKnowledgeArticle } from '@/lib/api';

const categories = ['ACESSO', 'CONTA', 'COBRANCA', 'VEICULOS', 'CADASTRO', 'SEGURANCA', 'OUTRO'] as const;

export default function BaseConhecimentoPage() {
  const client = useQueryClient();
  const identity = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me') });
  const podeEditar = identity.data?.permissoes.includes('suporte.editar') ?? false;
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState('');
  const [ativo, setAtivo] = useState('true');
  const [pagina, setPagina] = useState(0);
  const [formulario, setFormulario] = useState<'novo' | SupportKnowledgeArticle | null>(null);
  const parametros = new URLSearchParams({ busca: termo, pagina: String(pagina), tamanho: '25', ativo });
  if (categoria) parametros.set('categoria', categoria);
  const artigos = useQuery({ queryKey: ['backoffice', 'suporte', 'conhecimento', termo, categoria, ativo, pagina], queryFn: () => api<PageResponse<SupportKnowledgeArticle>>(`/v1/backoffice/suporte/conhecimento?${parametros}`) });
  const atualizar = async () => { await client.invalidateQueries({ queryKey: ['backoffice', 'suporte', 'conhecimento'] }); };
  const salvar = useMutation({ mutationFn: async ({ article, body }: { article: SupportKnowledgeArticle | null; body: { titulo: string; categoria: string; conteudo: string; versao?: number } }): Promise<void> => {
    if (article) await api<void>(`/v1/backoffice/suporte/conhecimento/${article.id}`, { method: 'PUT', body: JSON.stringify({ ...body, versao: article.versao }) });
    else await api<number>('/v1/backoffice/suporte/conhecimento', { method: 'POST', body: JSON.stringify(body) });
  }, onSuccess: async () => { setFormulario(null); await atualizar(); } });
  const ativar = useMutation({ mutationFn: (article: SupportKnowledgeArticle) => api<void>(`/v1/backoffice/suporte/conhecimento/${article.id}/ativacao`, { method: 'PUT', body: JSON.stringify({ versao: article.versao, ativo: !article.ativo }) }), onSuccess: atualizar });

  function pesquisar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPagina(0); setTermo(busca.trim()); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">OPERAÇÕES · SUPORTE</span><h1>Base de conhecimento</h1><p>Orientações internas para padronizar o atendimento da equipe.</p></div><div className="support-heading-actions"><Link className="button-secondary" href="/suporte">Voltar à fila</Link>{podeEditar && <button className="button-primary" onClick={() => { salvar.reset(); setFormulario('novo'); }}>+ Novo artigo</button>}</div></div>
    {formulario && podeEditar && <ArtigoForm key={typeof formulario === 'string' ? 'novo' : `${formulario.id}-${formulario.versao}`} artigo={typeof formulario === 'string' ? null : formulario} pending={salvar.isPending} error={salvar.error?.message} onCancel={() => setFormulario(null)} onSave={body => salvar.mutate({ article: typeof formulario === 'string' ? null : formulario, body })} />}
    <section className="panel audit-panel" aria-label="Artigos da base de conhecimento"><div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Buscar artigos" maxLength={100} placeholder="Buscar por título ou conteúdo" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar categoria do artigo" value={categoria} onChange={event => { setCategoria(event.target.value); setPagina(0); }}><option value="">Todas as categorias</option>{categories.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select><select className="catalog-select" aria-label="Filtrar situação dos artigos" value={ativo} onChange={event => { setAtivo(event.target.value); setPagina(0); }}><option value="true">Ativos</option><option value="false">Desativados</option><option value="">Todos</option></select><span>{artigos.data?.totalItens.toLocaleString('pt-BR') ?? '—'} artigos</span></div>
      {artigos.isError && <div className="alert error" role="alert">{artigos.error.message}<button onClick={() => artigos.refetch()}>Tentar novamente</button></div>}
      {artigos.isPending ? <div className="loading-table"><span className="spinner" />Carregando artigos…</div> : artigos.data?.itens.length ? <><div className="table-scroll"><table className="data-table"><thead><tr><th>Artigo</th><th>Categoria</th><th>Atualizado</th><th>Estado</th>{podeEditar && <th>Ações</th>}</tr></thead><tbody>{artigos.data.itens.map(item => <tr key={item.id}><td><button className="support-ticket-link" onClick={() => { salvar.reset(); setFormulario(item); }}>{item.titulo}</button><small>Versão {item.versao + 1}</small></td><td>{categoryLabel(item.categoria)}</td><td>{formatDateTime(item.atualizadoEm)}</td><td><span className={`status-badge ${item.ativo ? 'active' : 'inactive'}`}>{item.ativo ? 'Ativo' : 'Desativado'}</span></td>{podeEditar && <td><button className="button-secondary" disabled={ativar.isPending} onClick={() => ativar.mutate(item)}>{item.ativo ? 'Desativar' : 'Reativar'}</button></td>}</tr>)}</tbody></table></div><footer className="table-pagination"><span>Mostrando {artigos.data.itens.length} de {artigos.data.totalItens} artigos</span><div><button disabled={pagina === 0 || artigos.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(artigos.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= artigos.data.totalPaginas || artigos.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer></> : <div className="empty-state"><span><IconBook2 size={22} /></span><h2>Nenhum artigo encontrado</h2><p>{termo || categoria || ativo === 'false' ? 'Altere os filtros ou crie um artigo para esta categoria.' : 'Os artigos internos cadastrados aparecerão aqui.'}</p></div>}
    </section>
  </>;
}

function ArtigoForm({ artigo, pending, error, onCancel, onSave }: { artigo: SupportKnowledgeArticle | null; pending: boolean; error?: string; onCancel: () => void; onSave: (body: { titulo: string; categoria: string; conteudo: string }) => void }) {
  const [titulo, setTitulo] = useState(artigo?.titulo ?? '');
  const [categoria, setCategoria] = useState(artigo?.categoria ?? 'OUTRO');
  const [conteudo, setConteudo] = useState(artigo?.conteudo ?? '');
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); onSave({ titulo, categoria, conteudo }); }
  return <section className="panel support-form-panel"><div className="support-section-heading"><div><h2>{artigo ? 'Editar artigo' : 'Criar artigo'}</h2><p>Conteúdo em texto simples: não são aceitos HTML nem scripts.</p></div></div><form className="support-form" onSubmit={submit}><label>Título<input required minLength={3} maxLength={180} value={titulo} onChange={event => setTitulo(event.target.value)} /></label><label>Categoria<select aria-label="Categoria do artigo" value={categoria} onChange={event => setCategoria(event.target.value)}>{categories.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select></label><label>Conteúdo<textarea required minLength={10} maxLength={20000} rows={10} value={conteudo} onChange={event => setConteudo(event.target.value)} /></label>{error && <div className="alert error" role="alert">{error}</div>}<div className="support-form-actions"><button className="button-secondary" type="button" onClick={onCancel}>Cancelar</button><button className="button-primary" disabled={pending}>{pending ? 'Salvando…' : artigo ? 'Salvar alterações' : 'Criar artigo'}</button></div></form></section>;
}

function categoryLabel(value: string) { return ({ ACESSO: 'Acesso', CONTA: 'Conta', COBRANCA: 'Cobrança', VEICULOS: 'Veículos', CADASTRO: 'Cadastro', SEGURANCA: 'Segurança', OUTRO: 'Outro' } as Record<string, string>)[value] ?? value; }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); }
