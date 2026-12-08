'use client';

import { useState } from 'react';
import Link from 'next/link';
import {IconArrowRight as ArrowRight, IconInfoCircle as Info} from '@tabler/icons-react';

const mensagemNeutra = 'Se houver uma conta ativa associada a este e-mail, enviaremos instruções para recuperar o acesso. Verifique sua caixa de entrada e o spam.';

export function PasswordRecoveryForm() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const response = await fetch('/api/portal/recuperacao', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 202) setMessage(data.message || mensagemNeutra);
      else if (response.status === 422) setError('Informe um e-mail válido.');
      else setError('Não foi possível processar a solicitação agora. Tente novamente mais tarde.');
    } catch {
      setError('Não foi possível processar a solicitação agora. Tente novamente mais tarde.');
    } finally {
      setSubmitting(false);
    }
  }

  return <div className="form-panel">
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="recovery-email">E-mail cadastrado</label>
        <input id="recovery-email" type="email" autoComplete="email" value={email}
          onChange={event => setEmail(event.target.value)} maxLength={254} required disabled={submitting}/>
      </div>
      {message ? <p className="alert alert-success" role="status">{message}</p> : null}
      {error ? <p className="alert alert-error" role="alert"><Info size={18}/>{error}</p> : null}
      <button className="btn btn-primary full" disabled={submitting} type="submit">
        {submitting ? 'Enviando solicitação…' : 'Enviar instruções'} <ArrowRight size={17}/>
      </button>
    </form>
    <p className="auth-bottom"><Link href="/login">Voltar para entrar</Link></p>
  </div>;
}
