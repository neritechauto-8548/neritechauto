import { pageMetadata } from '@/lib/site';

export const metadata = pageMetadata(
  'Quem somos',
  'Conheça o propósito, a missão, a visão e os valores da NERITECH AUTO.',
  '/sobre',
);

export default function Page() {
  return <div className="reference-site about-page" data-page="sobre">
    <main id="conteudo" className="about-institutional">
      <section className="about-institutional-heading" aria-labelledby="about-title">
        <span className="section-kicker">Identidade institucional</span>
        <h1 id="about-title">Quem somos</h1>
        <p>A identidade institucional da NERITECH AUTO expressa nossa razão de existir, o impacto que buscamos gerar e os princípios que orientam nossas decisões, nossa tecnologia e nosso relacionamento com o setor automotivo.</p>
      </section>

      <section className="about-direction narrow-container" aria-labelledby="about-direction-title">
        <h2 id="about-direction-title" className="heading-line">Nossa direção</h2>
        <div className="about-info">
          <article>
            <span className="eyebrow">Por que existimos?</span>
            <h2>Propósito</h2>
            <p>Transformar a realidade dos empreendedores do setor automotivo por meio da tecnologia.</p>
          </article>
          <article>
            <span className="eyebrow">O que fazemos?</span>
            <h2>Missão</h2>
            <p>Ajudar oficinas mecânicas a trabalhar com mais organização, produtividade e rentabilidade por meio de uma tecnologia simples, segura e inteligente.</p>
          </article>
          <article>
            <span className="eyebrow">Aonde queremos chegar?</span>
            <h2>Visão</h2>
            <p>Ser a maior e mais confiável plataforma de gestão de oficinas mecânicas do Brasil, elevando o padrão de excelência do setor automotivo.</p>
          </article>
        </div>
      </section>

      <section className="about-values narrow-container" aria-labelledby="about-values-title">
        <h2 id="about-values-title" className="heading-line">Nossos valores</h2>
        <p className="about-values-intro">Nossos valores orientam a maneira como desenvolvemos produtos, atendemos clientes e construímos uma empresa preparada para crescer.</p>
        <div className="value-mosaic">
          {[0, 1].map(column => <div className="value-col" key={column}>
            {valores.slice(column * 4, column * 4 + 4).map((value, index) => {
              const number = column * 4 + index + 1;
              return <article key={value.name}>
                <span aria-hidden="true">{String(number).padStart(2, '0')}</span>
                <h3>{value.name}</h3>
                <p>{value.description}</p>
              </article>;
            })}
          </div>)}
        </div>
      </section>
    </main>
  </div>;
}

const valores = [
  { name: 'Excelência e confiança', description: 'Priorizamos a qualidade das nossas entregas e a confiança dos clientes acima da velocidade de crescimento.' },
  { name: 'Foco no cliente', description: 'Orientamos nossas prioridades pelas necessidades reais e comprovadas das oficinas, estando dispostos a rever nossas escolhas quando as evidências indicarem um caminho melhor.' },
  { name: 'Integridade e transparência', description: 'Agimos com ética e transparência diante de falhas relevantes, comunicando os clientes afetados e assumindo responsabilidade pela resolução, mesmo diante de possíveis impactos comerciais.' },
  { name: 'Inovação com propósito', description: 'Utilizamos a tecnologia para resolver problemas reais e gerar valor comprovável, em vez de adotar novidades apenas para acompanhar tendências.' },
  { name: 'Simplicidade inteligente', description: 'Transformamos processos complexos em experiências intuitivas, eficientes e acessíveis, sem comprometer a qualidade, as regras de negócio ou os controles essenciais.' },
  { name: 'Segurança e privacidade', description: 'Tratamos a proteção das informações como um compromisso inegociável, incorporado desde a concepção dos produtos e durante toda a operação, mesmo quando isso exige investimentos adicionais.' },
  { name: 'Responsabilidade e compromisso', description: 'Honramos os compromissos assumidos e priorizamos a continuidade operacional dos clientes existentes quando houver conflitos relevantes com a expansão comercial ou o desenvolvimento de novas funcionalidades.' },
  { name: 'Crescimento sustentável', description: 'Buscamos crescer com responsabilidade financeira, eficiência operacional e visão de longo prazo, evitando uma expansão descontrolada, mesmo que alcançar a liderança nacional leve mais tempo.' },
];
