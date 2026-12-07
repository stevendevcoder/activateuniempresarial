import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { adminGuard, authGuard, guestGuard, workerGuard } from './auth.guard';

describe('Guards de rutas', () => {
  let auth: { isAuthenticated: jasmine.Spy; isAdmin: jasmine.Spy };
  let router: Router;

  function run(guard: CanActivateFn): boolean | UrlTree {
    return TestBed.runInInjectionContext(
      () => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as boolean | UrlTree,
    );
  }

  function as(state: 'anonimo' | 'trabajador' | 'admin'): void {
    auth.isAuthenticated.and.returnValue(state !== 'anonimo');
    auth.isAdmin.and.returnValue(state === 'admin');
  }

  function path(result: boolean | UrlTree): string | boolean {
    return result instanceof UrlTree ? router.serializeUrl(result) : result;
  }

  beforeEach(() => {
    auth = { isAuthenticated: jasmine.createSpy(), isAdmin: jasmine.createSpy() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    router = TestBed.inject(Router);
  });

  it('authGuard deja pasar con sesión y redirige al login sin ella', () => {
    as('trabajador');
    expect(path(run(authGuard))).toBeTrue();
    as('anonimo');
    expect(path(run(authGuard))).toBe('/login');
  });

  it('guestGuard manda a cada rol a su portal si ya inició sesión', () => {
    as('anonimo');
    expect(path(run(guestGuard))).toBeTrue();
    as('admin');
    expect(path(run(guestGuard))).toBe('/admin');
    as('trabajador');
    expect(path(run(guestGuard))).toBe('/app');
  });

  it('adminGuard solo admite administradores', () => {
    as('admin');
    expect(path(run(adminGuard))).toBeTrue();
    as('trabajador');
    expect(path(run(adminGuard))).toBe('/app');
    as('anonimo');
    expect(path(run(adminGuard))).toBe('/login');
  });

  it('workerGuard envía al administrador a su panel', () => {
    as('trabajador');
    expect(path(run(workerGuard))).toBeTrue();
    as('admin');
    expect(path(run(workerGuard))).toBe('/admin');
    as('anonimo');
    expect(path(run(workerGuard))).toBe('/login');
  });
});
