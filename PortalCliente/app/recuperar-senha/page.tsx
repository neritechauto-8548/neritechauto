import { AuthLayout } from '@/components/auth-layout';
import { PasswordRecoveryForm } from '@/components/password-recovery-form';
export const metadata = { title: 'Recuperar acesso' };

export default function RecoverPassword() {
  return <AuthLayout eyebrow="Portal do cliente" title="Recupere seu acesso."
    description="Informe o e-mail associado à sua conta para receber as instruções de recuperação.">
    <PasswordRecoveryForm/>
  </AuthLayout>;
}
