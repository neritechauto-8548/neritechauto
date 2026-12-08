import Link from 'next/link';
import {Brand} from '@/components/brand';
export default function NotFound(){
  return <main className="centered"><div className="panel notice">
    <Brand/><p className="eyebrow">Página indisponível</p>
    <h1>Não encontramos esta página.</h1><p>Confira o endereço ou volte para o início.</p>
    <Link className="btn btn-primary" href="/">Ir para o início</Link>
  </div></main>;
}
