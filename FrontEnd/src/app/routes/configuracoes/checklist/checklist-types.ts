export const CHECKLIST_TIPOS_VEICULO = [
  { value: 'CARRO', label: 'Carro' },
  { value: 'HATCH', label: 'Hatch' },
  { value: 'SEDAN', label: 'Sedan' },
  { value: 'SUV', label: 'SUV' },
  { value: 'PICKUP', label: 'Pickup' },
  { value: 'MOTO', label: 'Moto' },
  { value: 'MOTO_NAKED', label: 'Moto Naked' },
  { value: 'MOTO_SCOOTER', label: 'Moto Scooter' },
  { value: 'MOTO_ESPORTIVA', label: 'Moto Esportiva' },
  { value: 'MOTO_OFF_ROAD', label: 'Moto Off-road' },
  { value: 'CAMINHAO', label: 'Caminhão' },
  { value: 'CAMINHAO_BAU', label: 'Caminhão Baú' },
  { value: 'UTILITARIO', label: 'Utilitário' },
  { value: 'OUTRO', label: 'Outro' },
] as const;

const FAMILIAS_TIPO_VEICULO: readonly (readonly string[])[] = [
  ['CARRO', 'HATCH', 'SEDAN', 'SUV', 'PICKUP'],
  ['MOTO', 'MOTO_NAKED', 'MOTO_SCOOTER', 'MOTO_ESPORTIVA', 'MOTO_OFF_ROAD'],
  ['CAMINHAO', 'CAMINHAO_BAU'],
];

export function checklistCompativelComVeiculo(tipoChecklist: string, tipoVeiculo: string): boolean {
  const checklist = tipoChecklist.trim().toLocaleUpperCase('pt-BR');
  const veiculo = tipoVeiculo.trim().toLocaleUpperCase('pt-BR');
  if (checklist === 'OUTRO' || !veiculo || checklist === veiculo) return true;

  const familia = FAMILIAS_TIPO_VEICULO.find(tipos => tipos.includes(veiculo));
  if (!familia) return false;
  const tipoGenerico = familia[0];
  return checklist === tipoGenerico || (veiculo === tipoGenerico && familia.includes(checklist));
}
