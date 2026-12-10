'use client';

import Link from 'next/link';
import { IconArrowUpRight } from '@tabler/icons-react';
import type { PublicPlan } from '@/lib/trial-api';

const names = ['NeriTech Pro', 'NeriTech Ultra'] as const;
const descriptions = [
  'Conheça as condições comerciais vigentes para a sua oficina.',
  'Conheça as condições comerciais vigentes para a sua oficina.',
];

export function PricingCatalog({ plans }: { plans: PublicPlan[] | null }) {
  const available = names.every(name => plans?.some(item => item.nome === name));

  return <>
    <div className="pricing-grid pricing-grid-reference">
      {names.map((name, index) => {
        return <article className="card price-card" key={name}>
          <header className="plan-heading">
            <span className="plan-index">PLANO {String(index + 1).padStart(2, '0')}</span>
            <h3>{name}</h3>
            <p>{descriptions[index]}</p>
          </header>
          <div className="price-block">
            <span className="plan-price-caption">Condições comerciais</span>
            <div className="plan-price">
              <strong>Sob consulta</strong>
            </div>
          </div>
          <div className="price-features">
            <h4>Próximo passo</h4>
            <p>Comece com o teste grátis, sem cartão de crédito.</p>
          </div>
          <Link className="button plan-cta" href="/teste-gratis">
            Teste grátis <IconArrowUpRight size={17} aria-hidden="true"/>
          </Link>
        </article>;
      })}
    </div>
    {!available && <p className="plans-state" role="status">O catálogo de planos está indisponível no momento. Tente novamente mais tarde.</p>}
    <p className="pricing-disclaimer">As condições comerciais vigentes são confirmadas antes da contratação.</p>
  </>;
}
