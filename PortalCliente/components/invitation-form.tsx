'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {IconArrowRight as ArrowRight, IconInfoCircle as Info, IconLoader2 as LoaderCircle} from '@tabler/icons-react';

type InviteMode = 'ATIVAR' | 'AUTENTICAR';

async function postJson(path: string, body: Record<string, unknown>) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    cache: 'no-store', body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

export function InvitationForm() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [mode, setMode] = useState<InviteMode | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [wrongIdentity, setWrongIdentity] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const candidate = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    if (!/^[A-Za-z0-9_-]{43}$/.test(candidate)) {
      setError('O link do convite está incompleto. Abra novamente o link enviado pela oficina.');
      setLoading(false);
      return () => { active = false; };
    }
    setToken(candidate);
    postJson('/api/portal/convites/validar', { token: candidate })
      .then(({ response, data }) => {
        if (!active) return;
        if (!response.ok || !['ATIVAR', 'AUTENTICAR'].includes(data.modo)) {
          setError(data.message || 'Este convite não está mais disponível. Solicite um novo link à oficina.');
          return;
        }
        setMode(data.modo as InviteMode);
      })
      .catch(() => { if (active) setError('Falha de conexão. Tente novamente.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function activate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) { setError('As senhas não coincidem.'); return; }
    if (password.length < 15 || password.length > 128) { setError('Use uma senha com 15 a 128 caracteres.'); return; }
    if (!consent) { setError('Confirme que você é o titular deste convite.'); return; }
    setSubmitting(true);
    try {
      const { response, data } = await postJson('/api/portal/convites/ativar', {
        token, nome: name.trim(), senha: password, aceite: true,
      });
      if (!response.ok) { setError(data.message || 'Não foi possível ativar o acesso.'); return; }
      router.replace('/inicio');
      router.refresh();
    } catch { setError('Falha de conexão. Tente novamente.'); }
    finally { setSubmitting(false); }
  }

  async function acceptForExistingAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setWrongIdentity(false);
    setSubmitting(true);
    try {
      const login = await postJson('/api/portal/login', { email: email.trim(), senha: password });
      if (!login.response.ok) { setError(login.data.message || 'E-mail ou senha inválidos.'); return; }
      const accepted = await postJson('/api/portal/convites/aceitar', { token });
      if (!accepted.response.ok) {
        setError(accepted.data.message || 'Não foi possível aceitar este convite.');
        setWrongIdentity(accepted.response.status === 403);
        return;
      }
      router.replace('/inicio');
      router.refresh();
    } catch { setError('Falha de conexão. Tente novamente.'); }
    finally { setSubmitting(false); }
  }

  async function switchAccount() {
    setSubmitting(true);
    setEmail('');
    setPassword('');
    setWrongIdentity(false);
    setError('Saindo da conta atual…');
    try {
      const { response, data } = await postJson('/api/portal/logout', {});
      if (!response.ok) { setError(data.message || 'Não foi possível encerrar a sessão atual.'); return; }
      setError('Entre com o e-mail para o qual a oficina enviou o convite.');
    } catch { setError('Não foi possível trocar de conta. Tente novamente.'); }
    finally { setSubmitting(false); }
  }

  return <div className="form-panel">
    {loading ? <p className="portal-status" role="status"><LoaderCircle size={18}/>Validando convite…</p> : null}
    {!loading && mode === 'ATIVAR' ? <form onSubmit={activate}>
      <div className="field"><label htmlFor="invite-name">Seu nome</label><input id="invite-name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} maxLength={255} required/></div>
      <div className="field"><label htmlFor="invite-password">Crie uma senha</label><input id="invite-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={15} maxLength={128} required/><small>Use de 15 a 128 caracteres.</small></div>
      <div className="field"><label htmlFor="invite-confirmation">Confirme a senha</label><input id="invite-confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} minLength={15} maxLength={128} required/></div>
      <label className="invite-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/>Confirmo que sou o titular deste convite e autorizo a ativação do meu acesso.</label>
      <button className="btn btn-primary full" disabled={submitting} type="submit">{submitting ? 'Ativando acesso…' : 'Ativar meu acesso'} <ArrowRight size={17}/></button>
    </form> : null}
    {!loading && mode === 'AUTENTICAR' ? <form onSubmit={acceptForExistingAccount}>
      <p className="hint">Este convite está associado a uma conta existente. Entre com o e-mail que recebeu o convite; sua senha atual será mantida.</p>
      <div className="field"><label htmlFor="invite-email">E-mail da conta</label><input id="invite-email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} disabled={submitting} required/></div>
      <div className="field"><label htmlFor="invite-existing-password">Senha</label><input id="invite-existing-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} maxLength={128} disabled={submitting} required/></div>
      <button className="btn btn-primary full" disabled={submitting} type="submit">{submitting ? 'Confirmando convite…' : 'Entrar e aceitar convite'} <ArrowRight size={17}/></button>
      {wrongIdentity ? <button className="btn btn-outline full invite-switch-account" disabled={submitting} type="button" onClick={switchAccount}>Sair e tentar com outra conta</button> : null}
    </form> : null}
    {error ? <p className="alert alert-error invite-error" role="alert"><Info size={18}/>{error}</p> : null}
    {!loading && !mode && !error ? <p className="hint" role="status">O convite não pode ser validado.</p> : null}
  </div>;
}
