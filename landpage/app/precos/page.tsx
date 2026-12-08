import { PricingCatalog } from '@/components/pricing-catalog';
import { getPublicPlans } from '@/lib/trial-api';
import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata(
  'Planos',
  'Conheça os planos NeriTech Pro e NeriTech Ultra e inicie um teste grátis sem cartão de crédito.',
  '/precos',
);

export default async function Page() {
  const plans = await getPublicPlans();

  return <main id="conteudo" className="reference-site nl-page nl-prices-page" data-page="precos">
    <section className="pricing-intro" aria-labelledby="prices-title">
      <div className="pricing-intro-inner narrow-container">
        <p className="pricing-eyebrow">PLANOS NERITECH AUTO</p>
        <h1 id="prices-title">Planos para a rotina <span>da sua oficina.</span></h1>
        <p className="pricing-intro-subtitle">
          Orçamentos, ordens de serviço, estoque e gestão financeira fazem parte de uma operação bem organizada.
          Conheça NeriTech Pro e NeriTech Ultra e comece pelo teste grátis, sem cartão de crédito.
        </p>
      </div>
    </section>
    <section className="nl-prices-catalog pricing-main narrow-container" aria-labelledby="plans-title">
      <div className="pricing-section-head">
        <h2 id="plans-title">Conheça os planos</h2>
        <p>Consulte as condições vigentes e veja qual opção faz sentido para a rotina da sua oficina.</p>
      </div>
      <PricingCatalog plans={plans} />
    </section>
  </main>;
}
