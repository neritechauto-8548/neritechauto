'use client';

import { useEffect, useState } from 'react';
import { IconDeviceFloppy, IconInfoCircle, IconShieldLock } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';

type Finalidade = 'AGENDAMENTO' | 'ORCAMENTO' | 'SERVICO' | 'RETIRADA' | 'MANUTENCAO';
type Canal = 'PORTAL' | 'EMAIL';
type Preferencia = { finalidade: Finalidade; canal: Canal; habilitada: boolean };
type Preferencias = { versao: number; itens: Preferencia[] };

const finalidades: Array<{ value: Finalidade; label: string }> = [
  { value: 'AGENDAMENTO', label: 'Agendamentos' },
  { value: 'ORCAMENTO', label: 'Orçamentos' },
  { value: 'SERVICO', label: 'Serviços' },
  { value: 'RETIRADA', label: 'Retirada do veículo' },
  { value: 'MANUTENCAO', label: 'Manutenção' },
];

export function PortalAccountPreferences() {
  const [salvas, setSalvas] = useState<Preferencias | null>(null);
  const [rascunho, setRascunho] = useState<Preferencia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');

  async function carregar() {
    setCarregando(true);
    setErro('');
    try {
      const response = await fetch('/api/portal/preferencias', { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErro(data.message || 'Não foi possível carregar as preferências.');
        return;
      }
      const preferencias = data as Preferencias;
      setSalvas(preferencias);
      setRascunho(preferencias.itens);
    } catch {
      setErro('Falha de conexão ao carregar as preferências.');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => { void carregar(); }, []);

  const alteradas = salvas !== null && JSON.stringify(salvas.itens) !== JSON.stringify(rascunho);

  function marcar(finalidade: Finalidade, canal: Canal, habilitada: boolean) {
    setRascunho((atuais) => atuais.map((item) => item.finalidade === finalidade && item.canal === canal
      ? { ...item, habilitada }
      : item));
    setMensagem('');
    setErro('');
  }

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!salvas || !alteradas || salvando) return;
    setSalvando(true);
    setErro('');
    setMensagem('');
    try {
      const response = await fetch('/api/portal/preferencias', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ versao: salvas.versao, itens: rascunho }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 200) {
        const atualizadas = data as Preferencias;
        setSalvas(atualizadas);
        setRascunho(atualizadas.itens);
        setMensagem('Preferências salvas.');
      } else if (response.status === 409) {
        await carregar();
        setErro('As preferências mudaram em outra sessão. Atualizamos os valores; revise-os antes de salvar novamente.');
      } else {
        setErro(data.message || 'Não foi possível salvar as preferências.');
      }
    } catch {
      setErro('Falha de conexão ao salvar as preferências. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  return <div aria-busy={carregando || salvando}>
    <p className="portal-pref-intro">Escolha onde receber atualizações operacionais da oficina.</p>
    <div className="portal-pref-essential" role="note">
      <IconShieldLock size={18} aria-hidden="true" />
      <span>Avisos de segurança e comunicações essenciais continuam ativos.</span>
    </div>
    {carregando ? <p className="portal-pref-status" role="status">Carregando preferências…</p> : null}
    {!carregando && erro && !salvas ? <p className="portal-pref-feedback portal-pref-error" role="alert"><IconInfoCircle size={18} aria-hidden="true" />{erro}</p> : null}
    {salvas ? <form className="portal-pref-form" onSubmit={salvar}>
      <div className="portal-pref-header" aria-hidden="true">
        <span>Finalidade</span><span>No Portal</span><span>Por e-mail</span>
      </div>
      {finalidades.map((finalidade) => <fieldset className="portal-pref-row" key={finalidade.value} disabled={carregando || salvando}>
        <legend>{finalidade.label}</legend>
        {(['PORTAL', 'EMAIL'] as const).map((canal) => {
          const preferencia = rascunho.find((item) => item.finalidade === finalidade.value && item.canal === canal);
          return <label className="portal-pref-option" key={canal}>
            <span className="portal-pref-option-mobile">{canal === 'PORTAL' ? 'No Portal' : 'Por e-mail'}</span>
            <input type="checkbox" name={`${finalidade.value}-${canal}`} checked={preferencia?.habilitada ?? false}
              onChange={(event) => marcar(finalidade.value, canal, event.currentTarget.checked)} />
            <span className="sr-only">Receber atualizações de {finalidade.label.toLowerCase()} {canal === 'PORTAL' ? 'no Portal' : 'por e-mail'}</span>
          </label>;
        })}
      </fieldset>)}
      {erro ? <p className="portal-pref-feedback portal-pref-error" role="alert"><IconInfoCircle size={18} aria-hidden="true" />{erro}</p> : null}
      {mensagem ? <p className="portal-pref-feedback portal-pref-success" role="status">{mensagem}</p> : null}
      <div className="portal-pref-actions">
        <Button type="submit" disabled={carregando || salvando || !alteradas}>
          <IconDeviceFloppy size={17} aria-hidden="true" />{salvando ? 'Salvando…' : 'Salvar preferências'}
        </Button>
      </div>
    </form> : null}
  </div>;
}
