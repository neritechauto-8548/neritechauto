'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {IconArrowRight as ArrowRight, IconInfoCircle as Info} from '@tabler/icons-react';

export function PasswordResetForm() {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const processToken = () => {
      const hash = window.location.hash;
      const candidate = new URLSearchParams(hash.slice(1)).get('token') ?? '';
      if (hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      setPassword('');
      setConfirmation('');
      setCompleted(false);
      if (!/^[A-Za-z0-9_-]{43}$/.test(candidate)) {
        setToken('');
        setError('O link de recuperação é inválido ou expirou. Solicite um novo.');
        return;
      }
      setError('');
      setToken(candidate);
    };
    processToken();
    window.addEventListener('hashchange', processToken);
    return () => window.removeEventListener('hashchange', processToken);
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) { setError('As senhas não coincidem.'); return; }
    setSubmitting(true);
    try {
      const response = await fetch('/api/portal/recuperacao/redefinir', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ token, novaSenha: password }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 204) setCompleted(true);
      else if (response.status === 410) setError(data.message || 'O link de recuperação é inválido ou expirou. Solicite um novo.');
      else if (response.status === 422) setError(data.message || 'Confira a senha informada e tente novamente.');
      else setError('Não foi possível atualizar a senha agora. Tente novamente mais tarde.');
    } catch {
      setError('Não foi possível atualizar a senha agora. Tente novamente mais tarde.');
    } finally {
      setSubmitting(false);
    }
  }

  if (completed) return <div className="form-panel">
    <p className="alert alert-success" role="status">Senha atualizada. Entre novamente com sua nova senha.</p>
    <p className="auth-bottom"><Link href="/login">Voltar para entrar</Link></p>
  </div>;

  return <div className="form-panel">
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="reset-password">Nova senha</label>
        <input id="reset-password" type="password" autoComplete="new-password" value={password}
          onChange={event => setPassword(event.target.value)} minLength={15} maxLength={128} required disabled={!token || submitting}/>
        <small>Use de 15 a 128 caracteres.</small>
      </div>
      <div className="field"><label htmlFor="reset-confirmation">Confirme a nova senha</label>
        <input id="reset-confirmation" type="password" autoComplete="new-password" value={confirmation}
          onChange={event => setConfirmation(event.target.value)} minLength={15} maxLength={128} required disabled={!token || submitting}/>
      </div>
      {error ? <p className="alert alert-error" role="alert"><Info size={18}/>{error}</p> : null}
      <button className="btn btn-primary full" disabled={!token || submitting} type="submit">
        {submitting ? 'Atualizando senha…' : 'Atualizar senha'} <ArrowRight size={17}/>
      </button>
    </form>
    <p className="auth-bottom"><Link href="/login">Voltar para entrar</Link></p>
  </div>;
}
