import { PortalAccountEmail } from '@/components/portal-account-email';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, ShieldCheck } from 'lucide-react';

export const metadata = { title: 'Minha conta' };

export default function AccountPage() {
  return <div className="portal-page">
    <header className="portal-page-heading">
      <h1>Minha conta</h1>
      <p className="portal-page-intro">Gerencie com segurança o endereço usado para entrar no Portal.</p>
    </header>
    <Card>
      <CardHeader><Mail size={20} aria-hidden="true"/><CardTitle>E-mail de acesso</CardTitle></CardHeader>
      <CardContent><PortalAccountEmail/></CardContent>
    </Card>
    <p className="portal-context-note"><ShieldCheck size={16} aria-hidden="true"/> Para proteger sua conta, a alteração exige sua senha atual e confirmação do novo endereço.</p>
  </div>;
}
