import Image from 'next/image';
import Link from 'next/link';
import { IconArrowUpRight } from '@tabler/icons-react';
import { loginUrl } from '@/lib/site';

export function SiteFooter() {
  return <footer className="nl-site-footer">
    <div className="nl-container nl-footer-grid">
      <div className="nl-footer-about">
        <Link href="/" className="nl-brand" aria-label="NERITECH AUTO — início">
          <Image src="/neritech-logo.svg" alt="" width={222} height={44} className="nl-brand-logo nl-brand-logo--light" />
          <Image src="/neritech-logo-white.svg" alt="" width={222} height={44} className="nl-brand-logo nl-brand-logo--dark" />
        </Link>
        <p>Mais controle na oficina. Mais resultado no caixa.</p>
      </div>

      <nav aria-label="Navegação institucional">
        <h2>NERITECH AUTO</h2>
        <Link href="/">Início</Link>
        <Link href="/funcionalidades">Funcionalidades</Link>
        <Link href="/precos">Planos e preços</Link>
        <Link href="/sobre">Sobre nós</Link>
      </nav>

      <nav aria-label="Informações legais">
        <h2>Informações legais</h2>
        <Link href="/termos-de-uso">Termos de uso</Link>
        <Link href="/politica-de-privacidade">Política de privacidade</Link>
        <Link href="/politica-de-cookies">Política de cookies</Link>
        <Link href="/dpa">Proteção de dados</Link>
      </nav>

      <div className="nl-footer-start">
        <h2>Comece agora</h2>
        <p>Conheça os recursos de orçamento, operação e gestão financeira para oficinas.</p>
        <Link className="nl-footer-cta" href="/teste-gratis">
          Teste grátis <IconArrowUpRight size={17} aria-hidden="true" />
        </Link>
        <a href={loginUrl}>Entrar</a>
      </div>
    </div>

    <div className="nl-container nl-footer-bottom">
      <span>© {new Date().getFullYear()} NERITECH AUTO. Todos os direitos reservados.</span>
      <span>Software de gestão para oficinas mecânicas</span>
    </div>
  </footer>;
}
