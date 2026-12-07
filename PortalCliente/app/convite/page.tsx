import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth-layout';
import { InvitationForm } from '@/components/invitation-form';

export const metadata = { title: 'Aceitar convite' };

export default function InvitationPage() {
  return <AuthLayout eyebrow="Portal do cliente" title="Acesse sua oficina." description="Ative seu acesso ou entre na sua conta para confirmar o vínculo com a oficina.">
    <Suspense fallback={<p className="hint">Preparando convite…</p>}><InvitationForm/></Suspense>
  </AuthLayout>;
}
