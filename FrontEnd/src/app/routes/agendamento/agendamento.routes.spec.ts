import { routes } from './agendamento.routes';

describe('Rotas de agendamento', () => {
  it('redireciona a antiga Agenda ao agendamento no módulo Clientes', () => {
    const route = routes.find(item => item.path === 'calendario');
    expect(route?.redirectTo).toBe('/cliente/agendamento');
    expect(route?.pathMatch).toBe('full');
    expect(route?.component).toBeUndefined();
  });

  it('protege aniversários e mantém a comunicação segura no componente dedicado', () => {
    const route = routes.find(item => item.path === 'aniversario');

    expect(route).toBeDefined();
    expect(route?.component).toBeDefined();
    expect(route?.loadComponent).toBeUndefined();
    expect(route?.canActivate).toBeDefined();
    expect(route?.data?.['permissions']).toEqual(['GERAL_USUARIO']);
  });
});
