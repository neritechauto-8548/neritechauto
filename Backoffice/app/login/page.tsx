'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { IconShieldLock } from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, api, type BackofficeIdentity } from '@/lib/api';

const mfaObrigatorio = process.env.NODE_ENV !== 'development' || process.env.NEXT_PUBLIC_BACKOFFICE_DEV_LOGIN_SEM_MFA !== 'true';
const loginSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  senha: z.string().min(1, 'Informe sua senha.'),
  codigoMfa: z.string().refine(value => !mfaObrigatorio || /^\d{6}$/.test(value), 'Informe os 6 dígitos do seu aplicativo autenticador.'),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [clientReady, setClientReady] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (formRef.current) formRef.current.dataset.clientReady = 'true';
      setClientReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const form = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', senha: '', codigoMfa: '' } });
  const login = useMutation({
    mutationFn: ({ email, senha, codigoMfa }: LoginForm) => api<BackofficeIdentity>('/v1/backoffice/auth/login', {
      method: 'POST', body: JSON.stringify({ email, senha, codigoMfa: mfaObrigatorio ? codigoMfa : undefined }),
    }),
    onSuccess: () => window.location.replace('/'),
  });

  return <main className="login-page">
    <section className="login-card" aria-labelledby="login-title">
      <div className="login-brand"><span className="brand-mark">N</span><div><b>NERITECH AUTO</b><small>BACKOFFICE</small></div></div>
      <div className="login-heading"><span className="login-icon"><IconShieldLock size={21} /></span><div><h1 id="login-title">Acesso administrativo</h1><p>{mfaObrigatorio ? 'Entre com sua conta e confirme o código MFA.' : 'Entre com seu e-mail e senha.'}</p></div></div>
      <form ref={formRef} method="post" onSubmit={form.handleSubmit(values => login.mutate(values))} noValidate>
        <label htmlFor="email">E-mail administrativo</label>
        <input id="email" type="email" autoComplete="username" autoFocus {...form.register('email')} aria-invalid={!!form.formState.errors.email} />
        {form.formState.errors.email && <small className="field-error">{form.formState.errors.email.message}</small>}
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" autoComplete="current-password" {...form.register('senha')} aria-invalid={!!form.formState.errors.senha} />
        {form.formState.errors.senha && <small className="field-error">{form.formState.errors.senha.message}</small>}
        {mfaObrigatorio && <>
          <label htmlFor="mfa">Código do autenticador</label>
          <input id="mfa" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" {...form.register('codigoMfa')} aria-invalid={!!form.formState.errors.codigoMfa} />
          {form.formState.errors.codigoMfa && <small className="field-error">{form.formState.errors.codigoMfa.message}</small>}
        </>}
        {login.isError && <p className="form-alert" role="alert">{login.error instanceof ApiError ? login.error.message : 'Falha no acesso administrativo.'}</p>}
        <button className="primary-button login-submit" disabled={!clientReady || login.isPending || login.isSuccess}>{login.isSuccess ? 'Abrindo painel…' : login.isPending ? 'Validando acesso…' : 'Entrar no Backoffice'}</button>
      </form>
      <p className="login-footnote">Acesso restrito a administradores da plataforma. Toda sessão é registrada.</p>
    </section>
  </main>;
}
