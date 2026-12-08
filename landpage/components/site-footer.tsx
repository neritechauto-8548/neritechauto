import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { loginUrl } from '@/lib/site';

export function SiteFooter() {
  return <footer className="nl-site-footer"><div className="nl-container nl-footer-grid"><div className="nl-footer-about"><Link href="/" className="nl-brand" aria-label="NERITECH AUTO — início"><Image src="/neritech-logo.svg" alt="" width={222} height={44} className="nl-brand-logo nl-brand-logo--light" /><Image src="/neritech-logo-white.svg" alt="" width={222} height={44} className="nl-brand-logo nl-brand-logo--dark" /></Link><p>Mais controle na oficina. Mais resultado no caixa.</p></div><div><h2>NERITECH AUTO</h2><Link href="/">Início</Link><Link href="/funcionalidades">O sistema</Link><Link href="/precos">Planos</Link><Link href="/sobre">Nossa empresa</Link><Link href="/blog">Blog</Link></div><div><h2>Informações</h2><Link href="/termos-de-uso">Termos de uso</Link><Link href="/politica-de-privacidade">Política de privacidade</Link><Link href="/politica-de-cookies">Cookies</Link><Link href="/dpa">Proteção de dados</Link></div><div><h2>Comece agora</h2><p>Conheça os recursos de orçamento, operação e gestão financeira da oficina.</p><Link className="nl-footer-cta" href="/teste-gratis">Conhecer teste grátis <ArrowUpRight size={16}/></Link><a href={loginUrl}>Já tenho acesso</a></div></div><div className="nl-container nl-footer-bottom"><span>© {new Date().getFullYear()} NERITECH AUTO. Todos os direitos reservados.</span><span>Software de gestão para oficinas mecânicas</span></div></footer>;
}
