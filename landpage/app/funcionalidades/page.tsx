import { ReplicaPage } from '@/components/replica-page';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata(
  'Funcionalidades',
  'Explore recursos de orçamentos, ordens de serviço, gestão de pátio, estoque, compras e financeiro para oficinas.',
  '/funcionalidades',
);

export default function Page() {
  return <ReplicaPage page="funcionalidades" />;
}
