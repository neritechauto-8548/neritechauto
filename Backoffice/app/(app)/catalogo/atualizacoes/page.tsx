'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconAlertTriangle, IconDatabase, IconDownload, IconUpload } from '@tabler/icons-react';
import { api, type BackofficeIdentity, type CatalogImport, type CatalogImportUpload, type CatalogSummary, type PageResponse } from '@/lib/api';

export default function CatalogUpdatesPage() {
  const queryClient = useQueryClient();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [publicarNoCadastro, setPublicarNoCadastro] = useState(false);
  const [confirmacao, setConfirmacao] = useState(false);
  const [recebida, setRecebida] = useState<CatalogImportUpload | null>(null);
  const identidade = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  const resumo = useQuery({ queryKey: ['backoffice', 'catalogo', 'resumo'], queryFn: () => api<CatalogSummary>('/v1/backoffice/catalogo/resumo') });
  const historico = useQuery({ queryKey: ['backoffice', 'catalogo', 'importacoes', 'recentes'], queryFn: () => api<PageResponse<CatalogImport>>('/v1/backoffice/catalogo/importacoes?pagina=0&tamanho=5'), refetchInterval: query => query.state.data?.itens.some(run => ['AGUARDANDO', 'EXECUTANDO'].includes(run.status)) ? 5000 : false });
  const fonte = resumo.data?.fontes.find(item => item.codigo === 'IMPORTACAO_AUTORIZADA');
  const licencaOk = Boolean(fonte?.ativo && fonte.situacaoLicenca === 'VALIDADA');
  const podeEditar = identidade.data?.permissoes.includes('catalogo.editar') ?? false;
  const importar = useMutation({
    mutationFn: async () => {
      if (!arquivo) throw new Error('Selecione um arquivo CSV.');
      const form = new FormData();
      form.append('arquivo', arquivo);
      form.append('senhaAtual', senhaAtual);
      form.append('publicarNoCadastro', String(publicarNoCadastro));
      return api<CatalogImportUpload>('/v1/backoffice/catalogo/importacoes/arquivo', { method: 'POST', body: form });
    },
    onSuccess: async resultado => {
      setRecebida(resultado); setArquivo(null); setSenhaAtual(''); setConfirmacao(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['backoffice', 'catalogo', 'importacoes'] }),
        queryClient.invalidateQueries({ queryKey: ['backoffice', 'catalogo', 'resumo'] }),
      ]);
    },
  });

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (podeEditar && licencaOk && arquivo && (!publicarNoCadastro || confirmacao)) importar.mutate();
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">DADOS COMPARTILHADOS DA PLATAFORMA</span><h1>Atualizações da carga de veículos</h1><p>Envie um arquivo autorizado para atualizar marcas, modelos, versões, anos-modelo e preços do catálogo global.</p></div><Link className="button-secondary" href="/catalogo/importacoes">Ver histórico</Link></div>
    {!licencaOk && <section className="panel import-history-note" role="status"><IconAlertTriangle size={20} /><div><strong>Fonte bloqueada até a revisão da licença</strong><p>Não é possível enviar ou processar dados enquanto a fonte de importação autorizada não estiver validada.</p></div><Link className="button-secondary" href="/catalogo">Revisar fonte</Link></section>}
    {recebida && <section className="alert info" role="status"><div><strong>Carga validada e enfileirada</strong><p>Execução {recebida.id} · {recebida.descobertos.toLocaleString('pt-BR')} linhas · SHA-256 {recebida.arquivoSha256}</p></div><Link href="/catalogo/importacoes">Acompanhar execução</Link></section>}
    <div className="catalog-update-layout">
      <section className="panel catalog-update-panel">
        <div className="report-title"><span><IconUpload size={19} /></span><div><h2>Enviar atualização autorizada</h2><p>O arquivo será validado antes de ser enfileirado; a execução ocorre em lotes no backend.</p></div></div>
        <form className="catalog-update-form" onSubmit={enviar}>
          <label className="catalog-upload-field"><span>Arquivo CSV</span><input type="file" accept=".csv,text/csv" onChange={event => { setArquivo(event.target.files?.[0] ?? null); setRecebida(null); importar.reset(); }} disabled={!licencaOk || !podeEditar || importar.isPending} /><small>UTF-8, até 10 MB e 50.000 linhas; use o modelo oficial abaixo.</small>{arquivo && <small className="catalog-file-selected">{arquivo.name} · {Math.ceil(arquivo.size / 1024).toLocaleString('pt-BR')} KB</small>}</label>
          <a className="button-secondary catalog-template-link" href="/modelos/catalogo-veiculos.csv" download><IconDownload size={15} /> Baixar modelo CSV</a>
          <label className="catalog-publish-confirm"><input type="checkbox" checked={publicarNoCadastro} onChange={event => { setPublicarNoCadastro(event.target.checked); setConfirmacao(false); }} /><span><strong>Liberar registros novos e atualizados para o cadastro de veículos</strong><small>Ao marcar, os itens deste arquivo serão aprovados para consulta no catálogo compartilhado. Sem marcar, os registros novos permanecem pendentes.</small></span></label>
          {publicarNoCadastro && <label className="catalog-publish-confirm"><input type="checkbox" checked={confirmacao} onChange={event => setConfirmacao(event.target.checked)} /><span>Confirmo que revisei a origem, a licença e a consistência do arquivo para disponibilizar os registros às oficinas.</span></label>}
          <label>Senha atual<input type="password" required autoComplete="current-password" maxLength={200} value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} disabled={!licencaOk || !podeEditar || importar.isPending} /></label>
          {importar.isError && <div className="alert error" role="alert">{importar.error.message}</div>}
          {!podeEditar && identidade.data && <div className="alert error" role="alert">Seu perfil não tem permissão para editar o catálogo.</div>}
          <div className="catalog-update-actions"><button className="button-primary" type="submit" disabled={!podeEditar || !licencaOk || !arquivo || !senhaAtual || (publicarNoCadastro && !confirmacao) || importar.isPending}>{importar.isPending ? 'Validando arquivo…' : 'Validar e iniciar atualização'}</button></div>
        </form>
      </section>
      <aside className="panel catalog-update-guide"><span className="catalog-alert-icon"><IconDatabase size={18} /></span><h2>Formato aceito</h2><p>O CSV inclui códigos de tipo, marca, modelo, versão, combustível, ano-modelo e referência. Competência e preço são opcionais, mas devem aparecer juntos.</p><p>A mesma carga pode ser reenviada sem duplicar as referências: os registros são atualizados pela chave do fornecedor e o histórico permanece disponível.</p><p>Os registros liberados serão consultáveis pelo catálogo global, sem chamadas externas durante o cadastro.</p></aside>
    </div>
    <section className="panel catalog-update-recent"><header><div><h2>Atualizações recentes</h2><p>Estado dos últimos processamentos persistidos.</p></div><Link href="/catalogo/importacoes">Histórico completo</Link></header>
      {historico.isError && <div className="alert error" role="alert">{historico.error.message}</div>}
      {historico.isPending ? <div className="loading-table"><span className="spinner" />Carregando atualizações…</div> : historico.data?.itens.length ? <div className="catalog-update-runs">{historico.data.itens.map(run => <article key={run.id}><div><strong>{run.arquivoNome ?? run.fornecedor}</strong><small>{run.descobertos.toLocaleString('pt-BR')} registros · {run.processados.toLocaleString('pt-BR')} processados</small></div><span className={`catalog-badge ${run.status === 'CONCLUIDA' ? 'aprovada' : run.status === 'FALHA' ? 'reprovada' : 'pendente'}`}>{statusLabel(run.status)}</span><Link href="/catalogo/importacoes">Detalhes</Link></article>)}</div> : <div className="empty-state"><span><IconDatabase size={21} /></span><h2>Nenhuma atualização executada</h2><p>O histórico mostrará apenas arquivos enviados e processados de verdade.</p></div>}
    </section>
  </>;
}

function statusLabel(status: string) { return ({ AGUARDANDO: 'Aguardando', EXECUTANDO: 'Executando', PAUSADA: 'Pausada', CANCELANDO: 'Cancelando', CANCELADA: 'Cancelada', CONCLUIDA: 'Concluída', FALHA: 'Falha' } as Record<string, string>)[status] ?? status; }
