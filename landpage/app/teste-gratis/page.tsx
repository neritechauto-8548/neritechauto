import Image from 'next/image';
import { TrialForm } from '@/components/trial-form';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata(
  'Teste grátis',
  'Inicie seu teste grátis na NERITECH AUTO e receba o acesso por e-mail.',
  '/teste-gratis',
);

export default function Page() {
  return <main id="conteudo" className="nl-page">
    <section className="nl-trial-stage" aria-label="Cadastro de teste grátis">
      <Image className="nl-trial-background" src="/images/home/oficina-cliente.png" alt="" fill sizes="100vw" priority />
      <div className="nl-trial-stage-shade" aria-hidden="true" />
      <div className="nl-trial-stage-inner"><TrialForm /></div>
    </section>
  </main>;
}
