import {Brand} from './brand';
export function AuthLayout({children,eyebrow,title,description}:{children:React.ReactNode;eyebrow:string;title?:string;description:string}){
  return <main className="auth-grid">
    <aside className="auth-image" aria-hidden="true" />
    <section className="auth-main"><div className="auth-content">
      <div className="auth-brand"><Brand/></div>
      <p className="eyebrow">{eyebrow}</p>
      {title ? <h1>{title}</h1> : null}<p className="intro">{description}</p>
      {children}
      <p className="fineprint">As informações deste portal são disponibilizadas pela oficina responsável.</p>
    </div></section>
  </main>;
}
