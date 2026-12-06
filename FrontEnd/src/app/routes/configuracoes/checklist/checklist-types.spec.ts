import { checklistCompativelComVeiculo } from './checklist-types';

describe('checklistCompativelComVeiculo', () => {
  it('aceita o tipo exato e o tipo genérico da mesma família', () => {
    expect(checklistCompativelComVeiculo('HATCH', 'HATCH')).toBeTrue();
    expect(checklistCompativelComVeiculo('CARRO', 'HATCH')).toBeTrue();
  });

  it('não oferece um checklist de outra categoria', () => {
    expect(checklistCompativelComVeiculo('MOTO_NAKED', 'HATCH')).toBeFalse();
    expect(checklistCompativelComVeiculo('CAMINHAO_BAU', 'MOTO')).toBeFalse();
  });

  it('permite o modelo genérico Outro e mantém veículos legados sem tipo', () => {
    expect(checklistCompativelComVeiculo('OUTRO', 'HATCH')).toBeTrue();
    expect(checklistCompativelComVeiculo('SUV', '')).toBeTrue();
  });
});
