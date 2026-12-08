'use client';

import { useState } from 'react';
import {IconInfoCircle as Info, IconSend as Send} from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';

export function PortalAccountEmail() {
  const { sessao } = usePortalContext();
  const [novoEmail, setNovoEmail] = useState('');
  const [senhaAtual, setSenhaAtual] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const response = await fetch('/api/portal/conta/email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ novoEmail: novoEmail.trim().toLowerCase(), senhaAtual }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 202) {
        setMessage(data.message || 'O novo endereço só passa a valer após a confirmação pelo link de verificação.');
        setSenhaAtual('');
      } else if (response.status === 401) {
        setError(data.message || 'Sua sessão expirou. Entre novamente.');
      } else if (response.status === 403) {
        setError(data.message || 'A senha atual não confere.');
      } else if (response.status === 409) {
        setError(data.message || 'Este e-mail já está associado a outra conta.');
      } else {
        setError(data.message || 'Confira os dados e tente novamente.');
      }
    } catch {
      setError('Não foi possível registrar a alteração agora. Verifique sua conexão e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return <>
    <p>Endereço atual: <strong>{sessao?.conta.email ?? 'Carregando…'}</strong></p>
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="account-new-email">Novo e-mail</label>
        <input id="account-new-email" name="novoEmail" type="email" autoComplete="email" maxLength={254}
          required value={novoEmail} onChange={event => setNovoEmail(event.target.value)} disabled={submitting}/>
      </div>
      <div className="field">
        <label htmlFor="account-current-password">Senha atual</label>
        <input id="account-current-password" name="senhaAtual" type="password" autoComplete="current-password"
          maxLength={128} required value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} disabled={submitting}/>
      </div>
      {error ? <p className="alert alert-error" role="alert"><Info size={18}/>{error}</p> : null}
      {message ? <p className="alert alert-success" role="status">{message}</p> : null}
      <Button type="submit" disabled={submitting || !novoEmail || !senhaAtual}>
        <Send size={16} aria-hidden="true"/>{submitting ? 'Registrando…' : 'Solicitar alteração'}
      </Button>
    </form>
  </>;
}
