'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IconArrowRight, IconCheck } from '@tabler/icons-react';
import type { TrialStatus } from '@/lib/trial-api';
import { documentoValido, formatarDocumento, formatarTelefone, normalizarNome, telefoneValido } from '@/lib/trial-fields';
import { loginUrl } from '@/lib/site';

const trialApi = '/api/trial';
const campos = [
  { name: 'nomeEmpresa', label: 'Nome da oficina', autoComplete: 'organization', maxLength: 255, type: 'text' },
  { name: 'nomeCompleto', label: 'Nome do responsável', autoComplete: 'name', maxLength: 160, type: 'text' },
  { name: 'email', label: 'E-mail', autoComplete: 'email', maxLength: 120, type: 'email' },
  { name: 'telefone', label: 'Telefone / WhatsApp', autoComplete: 'tel', type: 'tel', formatar: formatarTelefone },
  { name: 'cnpjOuCpf', label: 'CPF ou CNPJ', autoComplete: 'off', type: 'text', formatar: formatarDocumento },
] as const;

const cadastroInicial = { nomeEmpresa: '', nomeCompleto: '', email: '', telefone: '', cnpjOuCpf: '', aceiteLegal: false };

export function TrialForm() {
  const [cadastro, setCadastro] = useState(cadastroInicial);
  const [status, setStatus] = useState<TrialStatus | null>(null);
  const [pendente, setPendente] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [concluido, setConcluido] = useState('');
  const enviando = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(trialApi + '/status', { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) })
      .then(async response => setStatus(response.ok ? await response.json() : { available: false }))
      .catch(() => { if (!controller.signal.aborted) setStatus({ available: false }); });
    return () => controller.abort();
  }, []);

  async function requisitar(acao: string, body: unknown) {
    const response = await fetch(trialApi + '/' + acao, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30000), body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 429) throw new Error('Muitas tentativas. Aguarde antes de tentar novamente.');
    if (!response.ok) throw new Error(data.message || 'Não foi possível continuar. Tente novamente.');
    return data;
  }

  async function enviar(event: FormEvent) {
    event.preventDefault();
    if (!status?.available || !status.legalVersion || enviando.current) return;
    enviando.current = true;
    setOcupado(true);
    setErro('');
    try {
      if (!confirmando) {
        const dados = {
          ...cadastro,
          nomeEmpresa: normalizarNome(cadastro.nomeEmpresa),
          nomeCompleto: normalizarNome(cadastro.nomeCompleto),
          email: cadastro.email.trim().toLowerCase(),
          versaoLegal: status.legalVersion,
        };
        if (dados.nomeEmpresa.length < 2) throw new Error('Informe o nome da oficina.');
        if (dados.nomeCompleto.length < 5) throw new Error('Informe o nome do responsável.');
        if (!telefoneValido(dados.telefone)) throw new Error('Informe um telefone válido com DDD.');
        if (!documentoValido(dados.cnpjOuCpf)) throw new Error('Informe um CPF ou CNPJ válido.');
        const resposta = pendente
          ? await requisitar('update', { pendingId: pendente, cadastro: dados })
          : await requisitar('register', dados);
        if (typeof resposta.pendingId !== 'string') throw new Error('Não foi possível iniciar o cadastro.');
        setPendente(resposta.pendingId);
        setCodigo('');
        setConfirmando(true);
        return;
      }
      if (!confirmado) {
        const resposta = await requisitar('verify-email', { pendingId: pendente, code: codigo });
        if (resposta.success !== true || resposta.emailVerificado !== true) {
          throw new Error(resposta.message || 'Código inválido ou expirado.');
        }
        setConfirmado(true);
      }
      const resposta = await requisitar('complete', { pendingId: pendente });
      if (resposta.success !== true) throw new Error('Não foi possível iniciar o teste.');
      setConcluido(resposta.message || 'Teste iniciado. Confira seu e-mail para acessar.');
    } catch (falha) {
      setErro(falha instanceof Error && falha.name !== 'TimeoutError' && falha.name !== 'TypeError'
        ? falha.message : 'Não foi possível conectar ao servidor. Tente novamente.');
    } finally {
      enviando.current = false;
      setOcupado(false);
    }
  }

  if (concluido) return <div className="nl-trial-success" role="status">
    <div className="nl-trial-success-icon"><IconCheck size={28}  aria-hidden="true" /></div>
    <h1>Seu teste começou</h1>
    <p>{concluido}</p>
    <a href={loginUrl} className="nl-button">Acessar minha oficina <IconArrowRight size={17}  aria-hidden="true" /></a>
  </div>;

  return <div className="nl-trial-card">
    <div className="nl-trial-head"><div><h1>Teste grátis</h1></div></div>
    {!status ? <p role="status">Verificando disponibilidade...</p> : !status.available
      ? <p role="alert">Cadastro temporariamente indisponível. Tente novamente mais tarde.</p>
      : <form onSubmit={enviar}>
        {confirmando ? <>
          {!confirmado && <>
            <p className="nl-trial-intro">Digite o código enviado para {cadastro.email}.</p>
            <div className="nl-trial-field">
              <label htmlFor="codigo">Código do e-mail</label>
              <input id="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
                maxLength={6} required disabled={ocupado} value={codigo}
                onChange={event => setCodigo(event.target.value.replace(/\D/g, ''))} />
            </div>
            <button type="button" className="nl-trial-back" disabled={ocupado}
              onClick={() => { setConfirmando(false); setErro(''); }}>Corrigir dados</button>
          </>}
        </> : <>
          <p className="nl-trial-intro">Teste por {status.trialDays ?? 14} dias sem cartão de crédito.</p>
          <div className="nl-trial-grid">
            {campos.map(campo => {
              const { name, label, ...atributos } = campo;
              const { formatar, ...input } = { formatar: undefined, ...atributos };
              return <div className="nl-trial-field" key={name}>
                <label htmlFor={name}>{label}</label>
                <input id={name} name={name} required disabled={ocupado} value={cadastro[name]}
                  onChange={event => {
                    const valor = event.target.value;
                    setCadastro(atual => ({ ...atual, [name]: formatar ? formatar(valor) : valor }));
                  }} {...input} />
              </div>;
            })}
          </div>
          <label className="nl-trial-consent">
            <input type="checkbox" required disabled={ocupado} checked={cadastro.aceiteLegal}
              onChange={event => setCadastro(atual => ({ ...atual, aceiteLegal: event.target.checked }))} />
            <span>Li e aceito os <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e confirmo ciência do <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Aviso de Privacidade</a>.</span>
          </label>
        </>}
        {erro && <p className="nl-trial-alert" role="alert">{erro}</p>}
        <button className="nl-button nl-trial-submit" type="submit" disabled={ocupado}>
          {ocupado ? 'Processando...' : confirmado ? 'Tentar ativação novamente' : confirmando ? 'Confirmar e iniciar teste' : 'Continuar'}
        </button>
      </form>}
  </div>;
}
