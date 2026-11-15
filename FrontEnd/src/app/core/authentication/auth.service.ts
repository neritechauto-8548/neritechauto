import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { BehaviorSubject, catchError, iif, map, merge, of, share, switchMap, tap, take, timeout } from 'rxjs';
import { base64, filterObject, isEmptyObject } from './helpers';
import { User } from './interface';
import { LoginService } from './login.service';
import { TokenService } from './token.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { SettingsService } from '../bootstrap/settings.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly loginService = inject(LoginService);
  private readonly tokenService = inject(TokenService);
  private readonly storage = inject(LocalStorageService);
  private readonly settings = inject(SettingsService);

  private user$ = new BehaviorSubject<User>({});
  private change$ = merge(
    this.tokenService.change(),
    this.tokenService.refresh().pipe(switchMap(() => this.refresh()))
  ).pipe(
    switchMap(() => this.assignUser()),
    share()
  );

  init() {
    return new Promise<void>(resolve => this.change$.subscribe(() => resolve()));
  }

  change() {
    return this.change$;
  }

  check() {
    return this.tokenService.valid();
  }

  login(username: string, password: string, rememberMe = false) {
    return this.loginService.login(username, password, rememberMe).pipe(
      tap(token => {
        // Uma autenticação nova não pode herdar usuário ou empresa da sessão anterior.
        if (!isEmptyObject(this.user$.getValue())) {
          this.user$.next({});
        }
        this.clearTenantState();
        this.setTenantFromToken(token.access_token);
        this.tokenService.set(token);
      }),
      map(() => this.check())
    );
  }

  refresh() {
    return this.loginService
      .refresh(filterObject({ refresh_token: this.tokenService.getRefreshToken() }))
      .pipe(
        catchError(() => of(undefined)),
        tap(token => {
          if (token?.access_token) {
            this.setTenantFromToken(token.access_token);
          }
          this.tokenService.set(token);
        }),
        map(() => this.check())
      );
  }

  logout() {
    // Mesmo que a API de revogação falhe, nunca manter credenciais locais acessíveis.
    // O erro remoto continua propagado para que a UI informe que a revogação não foi confirmada.
    const clearLocalSession = () => {
      this.tokenService.clear();
      this.user$.next({});
      this.clearTenantState();
    };
    return this.loginService.logout().pipe(
      tap({ next: clearLocalSession, error: clearLocalSession }),
      map(() => !this.check())
    );
  }

  user() {
    return this.user$.pipe(share());
  }

  updateThemePreference(theme: 'light' | 'auto' | 'dark') {
    return this.loginService.updateThemePreference(theme).pipe(
      tap(user => this.user$.next(user))
    );
  }

  menu() {
    return iif(() => this.check() || environment.uxPreview, this.loginService.menu(), of([]));
  }

  private assignUser() {
    if (!this.check()) {
      this.clearTenantState();
      return of({}).pipe(tap(user => this.user$.next(user)));
    }

    if (!isEmptyObject(this.user$.getValue())) {
      return of(this.user$.getValue());
    }

    return this.loginService.user().pipe(
      take(1),
      map((user: User) => {
        // O endpoint de perfil pode omitir os papéis que vieram no token de acesso.
        // Repassamos somente os papéis assinados pelo servidor para o shell e os
        // guards de UX; as APIs continuam sendo a autoridade de autorização.
        const papeisToken = this.obterPapeisDoToken();
        const papeisPerfil = Array.isArray(user?.roles) ? user.roles : [];
        return { ...user, roles: Array.from(new Set([...papeisPerfil, ...papeisToken])) };
      }),
      // Conexões móveis e redes lentas podem levar mais de 1 segundo para carregar o perfil.
      timeout(10000),
      catchError(() => {
        // Silenciosamente falha e retorna objeto vazio — o guard tratará o acesso
        return of({} as User);
      }),
      tap((user: User) => {
        this.user$.next(user);
        if (isEmptyObject(user as any)) {
          return;
        }
        // Salva o tenantId (empresaId) no LocalStorage
        const u = user as any;
        let tenantId = u.empresaId || u.tenantId || u.idEmpresa || u.id_empresa || u.companyId;
        
        if (tenantId && typeof tenantId === 'object' && tenantId.id) {
          tenantId = tenantId.id;
        }

        if (tenantId) {
          this.storage.set('tenantId', String(tenantId));
          this.storage.set('empresaId', String(tenantId)); // Dual storage for compatibility
        }

        // Aplica as preferências de tema do usuário se existirem
        if (u.preferencias && !isEmptyObject(u.preferencias)) {
          console.log('🎨 Applying user theme preferences:', u.preferencias);
          this.settings.setOptions(u.preferencias);
          if (u.preferencias.theme) {
            this.settings.setTheme(u.preferencias.theme);
          }
          if (u.preferencias.dir) {
            this.settings.setDirection(u.preferencias.dir);
          }
        }
      })
    );
  }

  private obterPapeisDoToken(): string[] {
    try {
      const token = this.tokenService.getBearerToken().replace(/^\S+\s+/, '');
      const segmento = token.split('.')[1];
      if (!segmento) return [];
      const reivindicacoes = JSON.parse(base64.decode(segmento));
      const papeis = reivindicacoes?.roles ?? reivindicacoes?.authorities ?? [];
      return (Array.isArray(papeis) ? papeis : [papeis])
        .map((papel: any) => typeof papel === 'string' ? papel : papel?.authority ?? papel?.name ?? '')
        .filter((papel: string) => !!papel);
    } catch {
      return [];
    }
  }

  private clearTenantState() {
    if (typeof sessionStorage !== 'undefined') {
      try {
        Object.keys(sessionStorage).filter(key => key.startsWith('neritech-patio-filters:'))
          .forEach(key => sessionStorage.removeItem(key));
      } catch { /* Logout não depende de storage do navegador. */ }
    }
    this.storage.remove('tenantId');
    this.storage.remove('empresaId');
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('tenantId');
      localStorage.removeItem('empresaId');
    }
  }

  private setTenantFromToken(accessToken: string) {
    try {
      if (!accessToken || !accessToken.includes('.')) {
        return;
      }
      const payloadPart = accessToken.split('.')[1];
      const payload = JSON.parse(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')));
      const tenantId = payload.empresaId || payload.tenantId;
      if (tenantId) {
        const cleanId = String(tenantId);
        this.storage.set('tenantId', cleanId);
        this.storage.set('empresaId', cleanId);
        // Direct write to ensure immediate visibility
        localStorage.setItem('tenantId', cleanId);
        localStorage.setItem('empresaId', cleanId);
      }
    } catch (e) {
      console.error('Error parsing token payload', e);
    }
  }
}
