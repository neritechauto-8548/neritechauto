import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { EMPTY } from 'rxjs';
import { MenuService, SettingsService } from '@core';
import { Sidebar } from '../sidebar/sidebar';
import { NavAccordion } from './nav-accordion';
import { NavAccordionItem } from './nav-accordion-item';
import { isSafeExternalUrl } from './sidemenu';

describe('Sidebar active branches', () => {
  let currentUrl = '/cliente/crm/comunicacao';
  let accordion: NavAccordion;

  beforeEach(() => {
    currentUrl = '/cliente/crm/comunicacao';
    TestBed.configureTestingModule({
      providers: [
        MenuService,
        { provide: Router, useValue: { events: EMPTY, get url() { return currentUrl; } } },
      ],
    });
    accordion = TestBed.runInInjectionContext(() => new NavAccordion());
  });

  it('expands the parent of a deep route even when its parent has no segment', () => {
    const clientes = { type: 'sub', activeWhen: ['/cliente/listar', '/cliente/crm/comunicacao'], expanded: false } as NavAccordionItem;
    const oficina = { type: 'sub', activeWhen: ['/os/listar'], expanded: false } as NavAccordionItem;
    accordion.addItem(clientes);
    accordion.addItem(oficina);
    accordion.checkOpenedItems();
    expect(clientes.expanded).toBeTrue();
    expect(oficina.expanded).toBeFalse();
  });

  it('closes an inactive branch after navigation', () => {
    const clientes = { type: 'sub', activeWhen: ['/cliente/listar', '/cliente/crm/comunicacao'], expanded: true } as NavAccordionItem;
    accordion.addItem(clientes);
    currentUrl = '/home?tab=gerencial';
    accordion.checkOpenedItems();
    expect(clientes.expanded).toBeFalse();
  });
  it('accepts configured HTTP(S) links but rejects placeholders and unsafe schemes', () => {
    expect(isSafeExternalUrl('https://patio.example.com/')).toBeTrue();
    expect(isSafeExternalUrl('http://example.org/app')).toBeTrue();
    expect(isSafeExternalUrl('patio')).toBeFalse();
    expect(isSafeExternalUrl('javascript:alert(1)')).toBeFalse();
    expect(isSafeExternalUrl('https://')).toBeFalse();
    expect(isSafeExternalUrl('https://user:secret@example.com')).toBeFalse();
  });
});

@Component({ template: '' })
class MenuTestPage {}

describe('Expansão da barra lateral ao clicar no menu', () => {
  let fixture: ComponentFixture<Sidebar>;
  let router: Router;
  let expandir: jasmine.Spy;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Sidebar, TranslateModule.forRoot()],
      providers: [
        provideRouter([
          { path: 'home', component: MenuTestPage },
          { path: 'cliente/agendamento', component: MenuTestPage },
          { path: 'empresa', component: MenuTestPage },
        ]),
        { provide: SettingsService, useValue: {} },
      ],
    });
    TestBed.inject(MenuService).set([
      { name: 'Início', route: 'home', type: 'link', icon: 'home' },
      { name: 'Agendamento', route: 'cliente/agendamento', type: 'link', icon: 'calendar' },
      { name: 'Boletos bancários', route: 'boletos', type: 'link', icon: 'document', disabled: true,
        label: { color: 'em-breve', value: 'Em breve' } },
      { name: 'Conciliação bancária', route: 'conciliacao', type: 'link', icon: 'financeiro', disabled: true,
        label: { color: 'em-breve', value: 'Em breve' } },
      { name: 'Administração', route: '', type: 'sub', icon: 'settings', children: [
        { name: 'Empresa', route: 'empresa', type: 'link' },
      ] },
    ]);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(Sidebar);
    fixture.componentRef.setInput('toggleChecked', true);
    expandir = jasmine.createSpy('expandir');
    fixture.componentInstance.toggleCollapsed.subscribe(expandir);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('expande ao clicar em um link e navega para a página', async () => {
    fixture.nativeElement.querySelector('a[aria-label="Início"]').click();
    await fixture.whenStable();

    expect(expandir).toHaveBeenCalledTimes(1);
    expect(router.url).toBe('/home');
  });

  it('mantém Agendamento navegável e deixa opções bancárias futuras desabilitadas', async () => {
    const agendamento = fixture.nativeElement.querySelector('a[aria-label="Agendamento"]') as HTMLAnchorElement;
    expect(agendamento).not.toBeNull();
    expect(agendamento.getAttribute('aria-disabled')).toBeNull();
    expect(agendamento.querySelector('.menu-label')).toBeNull();
    agendamento.click();
    await fixture.whenStable();
    expect(router.url).toBe('/cliente/agendamento');

    const placeholders = Array.from(fixture.nativeElement.querySelectorAll('span.nt-menu-disabled')) as HTMLElement[];
    expect(placeholders.map(item => item.querySelector('.menu-name')?.textContent?.trim()))
      .toEqual(['Boletos bancários', 'Conciliação bancária']);
    for (const item of placeholders) {
      expect(item.getAttribute('aria-disabled')).toBe('true');
      expect(item.querySelector('.menu-label')?.textContent?.trim()).toBe('Em breve');
      expect(item.querySelector('a')).toBeNull();
    }
  });

  it('mantém o submenu ativo aberto ao expandir e volta a alternar na barra aberta', async () => {
    await router.navigateByUrl('/empresa');
    fixture.detectChanges();
    const grupo: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Administração"]');
    expect(grupo.getAttribute('aria-expanded')).toBe('true');

    grupo.click();
    fixture.detectChanges();
    expect(expandir).toHaveBeenCalledTimes(1);
    expect(grupo.getAttribute('aria-expanded')).toBe('true');

    fixture.componentRef.setInput('toggleChecked', false);
    fixture.detectChanges();
    grupo.click();
    fixture.detectChanges();
    expect(expandir).toHaveBeenCalledTimes(1);
    expect(grupo.getAttribute('aria-expanded')).toBe('false');
  });
});
