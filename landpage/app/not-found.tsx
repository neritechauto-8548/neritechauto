import Link from 'next/link';

export default function NotFound() {
  return <main id="conteudo" className="site-not-found" tabIndex={-1}>
    <p className="site-not-found-kicker">NERITECH AUTO</p>
    <h1>Esta página não foi encontrada.</h1>
    <p>O endereço pode ter mudado ou não estar mais disponível.</p>
    <Link href="/">Voltar ao início</Link>
  </main>;
}
