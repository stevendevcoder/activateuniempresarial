import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth.service';
import { authInterceptor, errorInterceptor } from './auth.interceptor';

describe('Interceptores HTTP', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    localStorage.clear();
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['logout']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  it('agrega el token Bearer cuando hay sesión', () => {
    localStorage.setItem('activate_token', 'abc.def.ghi');
    http.get('/api/me').subscribe();
    const req = backend.expectOne('/api/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc.def.ghi');
    req.flush({});
  });

  it('no agrega cabecera de autorización sin sesión', () => {
    http.get('/api/health').subscribe();
    const req = backend.expectOne('/api/health');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('cierra la sesión ante un 401', () => {
    http.get('/api/me').subscribe({ error: () => undefined });
    backend.expectOne('/api/me').flush({ error: 'No autenticado' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).toHaveBeenCalled();
  });

  it('cierra la sesión ante un 403 por token inválido', () => {
    http.get('/api/me').subscribe({ error: () => undefined });
    backend.expectOne('/api/me').flush({ error: 'Token inválido o expirado' }, { status: 403, statusText: 'Forbidden' });
    expect(auth.logout).toHaveBeenCalled();
  });

  it('no cierra la sesión ante un 403 por falta de permisos', () => {
    http.get('/api/analytics/summary').subscribe({ error: () => undefined });
    backend
      .expectOne('/api/analytics/summary')
      .flush({ error: 'No tienes permiso para esta acción' }, { status: 403, statusText: 'Forbidden' });
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('no cierra la sesión cuando falla el propio login (credenciales inválidas)', () => {
    let status = 0;
    http.post('http://localhost:3000/api/login', {}).subscribe({ error: (e) => (status = e.status) });
    backend
      .expectOne('http://localhost:3000/api/login')
      .flush({ error: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).not.toHaveBeenCalled();
    expect(status).toBe(401);
  });
});
