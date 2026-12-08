import Image from 'next/image';
import Link from 'next/link';

export function Brand({inverse=false,href='/'}:{inverse?:boolean;href?:string}){
  return <Link href={href} className={'brand'+(inverse?' brand-inverse':'')} aria-label="NERITECH AUTO — início">
    <span className="brand-logo-stack" aria-hidden="true">
      <Image src="/brand-horizontal-positiva.svg" alt="" width={370} height={92} className="brand-logo brand-logo-light" />
      <Image src="/brand-horizontal-negativa.svg" alt="" width={370} height={92} className="brand-logo brand-logo-dark" />
    </span>
  </Link>;
}
