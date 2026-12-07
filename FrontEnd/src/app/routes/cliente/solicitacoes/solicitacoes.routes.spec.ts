import { permissionGuard } from '@core';
import { routes } from '../cliente.routes';

describe('Rota de agendamento do cliente',()=>{
  it('protege a consulta com a permissão de visualizar agendamentos',()=>{
    const route=routes.find(item=>item.path==='agendamento');
    expect(route?.canActivate).toContain(permissionGuard);
    expect(route?.data?.['requiredPermissions']).toBe('GERAL_AGENDAMENTO_VISUALIZAR');
    expect(route?.loadComponent).toBeDefined();
  });

  it('redireciona o endereço anterior para agendamento', () => {
    const route = routes.find(item => item.path === 'solicitacoes');
    expect(route?.redirectTo).toBe('agendamento');
    expect(route?.pathMatch).toBe('full');
  });
});
