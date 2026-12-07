import { AuthLayout } from '@/components/auth-layout';
import { EmailConfirmation } from '@/components/email-confirmation';

export const metadata = { title: 'Confirmar novo e-mail' };

export default function ConfirmEmailPage() {
  return <AuthLayout eyebrow="Portal do cliente" title="Confirme seu novo e-mail."
    description="A confirmação atualiza o endereço de acesso e encerra as sessões existentes por segurança.">
    <EmailConfirmation/>
  </AuthLayout>;
}
