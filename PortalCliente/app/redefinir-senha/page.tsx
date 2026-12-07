import { AuthLayout } from '@/components/auth-layout';
import { PasswordResetForm } from '@/components/password-reset-form';
export const metadata = { title: 'Redefinir senha' };

export default function ResetPassword() {
  return <AuthLayout eyebrow="Portal do cliente" title="Defina uma nova senha."
    description="Escolha uma nova senha para proteger seu acesso ao Portal.">
    <PasswordResetForm/>
  </AuthLayout>;
}
