import { ReplicaPage } from '@/components/replica-page';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata(
  'Mais controle na oficina. Mais resultado no caixa.',
  'Cada orçamento conta. Cada resultado importa. Organize orçamentos, acompanhe serviços e consulte as informações da operação em um só lugar.',
  '/',
);

export default function Page() {
  return <ReplicaPage page="home" />;
}
