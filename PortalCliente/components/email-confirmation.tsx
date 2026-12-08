'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {IconArrowRight as ArrowRight, IconInfoCircle as Info} from '@tabler/icons-react';

export function EmailConfirmation() {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Validando o link de confirmação…');
  const lastToken = useRef('');

  useEffect(() => {
    const confirmToken = async () => {
      const hash = window.location.hash;
      const token = new URLSearchParams(hash.slice(1)).get('token') ?? '';
      if (hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      if (token === lastToken.current) return;
      lastToken.current = token;
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        setStatus('error');
        setMessage('O link de confirmação é inválido ou expirou. Solicite uma nova alteração na sua conta.');
        return;
      }
      setStatus('loading');
      setMessage('Validando o link de confirmação…');
      try {
        const response = await fetch('/api/portal/conta/email/confirmar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
          body: JSON.stringify({ token }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 204) {
          setStatus('success');
          setMessage('Novo e-mail confirmado. Entre novamente usando o endereço atualizado.');
        } else {
          setStatus('error');
          setMessage(data.message || 'Não foi possível confirmar o novo e-mail. Solicite uma nova alteração.');
        }
      } catch {
        setStatus('error');
        setMessage('Não foi possível confirmar o novo e-mail agora. Tente novamente.');
      }
    };
    void confirmToken();
    window.addEventListener('hashchange', confirmToken);
    return () => window.removeEventListener('hashchange', confirmToken);
  }, []);

  if (status === 'loading') return <div className="form-panel"><p className="alert" role="status">{message}</p></div>;
  return <div className="form-panel">
    <p className={`alert ${status === 'success' ? 'alert-success' : 'alert-error'}`} role={status === 'success' ? 'status' : 'alert'}>
      {status === 'error' ? <Info size={18}/> : null}{message}
    </p>
    <p className="auth-bottom"><Link href="/login">Ir para entrar <ArrowRight size={16}/></Link></p>
  </div>;
}
