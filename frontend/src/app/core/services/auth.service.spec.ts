import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { fakeJwt, meResponse, seedSession, sessionUser } from '../../../testing/test-helpers';
import { AuthService } from './auth.service';
import { PushService } from './push.service';

describe('AuthService', () => {
  const api = environment.apiUrl;
  let http: HttpTestingController;
  let push: jasmine.SpyObj<PushService>;

  function setup(): AuthService {
    push = jasmine.createSpyObj<PushService>('PushService', ['forgetDevice']);
    push.forgetDevice.and.resolveTo();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: PushService, useValue: push },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    http?.verify();
    localStorage.clear();
  });

  it('inicia sesión: guarda el token y carga el perfil de un administrador', () => {
    const auth = setup();
    let loggedRole: string | undefined;

    auth.login('  admin@pausas.com ', 'secreta1').subscribe((user) => (loggedRole = user.role));

    const login = http.expectOne(`${api}/api/login`);
    expect(login.request.method).toBe('POST');
    expect(login.request.body).toEqual({ email: 'admin@pausas.com', password: 'secreta1' });
    const token = fakeJwt();
    login.flush({ message: 'ok', token });

    http.expectOne(`${api}/api/me`).flush(meResponse({ role: 'Administrador', permissions: ['*'] }));

    expect(localStorage.getItem('activate_token')).toBe(token);
    expect(loggedRole).toBe('administrador');
    expect(auth.isAdmin()).toBeTrue();
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('mapea un trabajador sin área con valores por defecto legibles', () => {
    const auth = setup();
    auth.login('ana@uniempresarial.edu.co', 'secreta1').subscribe();
    http.expectOne(`${api}/api/login`).flush({ message: 'ok', token: fakeJwt() });
    http.expectOne(`${api}/api/me`).flush(meResponse({ role: 'Trabajador', area: null }));

    const user = auth.user();
    expect(user?.role).toBe('trabajador');
    expect(user?.area).toBe('Sin área asignada');
    expect(auth.isAdmin()).toBeFalse();
  });

  it('canjea el ID token de Firebase por el JWT de la app', () => {
    const auth = setup();
    auth.loginWithFirebase('id-token-google').subscribe();

    const req = http.expectOne(`${api}/api/login/firebase`);
    expect(req.request.body).toEqual({ idToken: 'id-token-google' });
    req.flush({ message: 'ok', token: fakeJwt() });
    http.expectOne(`${api}/api/me`).flush(meResponse());

    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('no considera autenticada una sesión con el token vencido y la limpia al iniciar', () => {
    seedSession(sessionUser(), -60);
    const auth = setup();

    expect(auth.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('activate_token')).toBeNull();
    expect(auth.user()).toBeNull();
  });

  it('restaura una sesión vigente guardada en localStorage', () => {
    seedSession(sessionUser({ name: 'Luis Pérez' }));
    const auth = setup();

    expect(auth.isAuthenticated()).toBeTrue();
    expect(auth.firstName()).toBe('Luis');
  });

  it('ignora un token mal formado', () => {
    localStorage.setItem('activate_token', 'no-es-un-jwt');
    localStorage.setItem('activate_user', JSON.stringify(sessionUser()));
    const auth = setup();
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('el permiso comodín "*" concede cualquier permiso', () => {
    seedSession(sessionUser({ permissions: ['*'] }));
    const auth = setup();
    expect(auth.hasPermission('users.delete')).toBeTrue();
  });

  it('solo concede los permisos asignados', () => {
    seedSession(sessionUser({ permissions: ['routines.read'] }));
    const auth = setup();
    expect(auth.hasPermission('routines.read')).toBeTrue();
    expect(auth.hasPermission('routines.delete')).toBeFalse();
  });

  it('guarda las preferencias combinadas con los valores por defecto', () => {
    const auth = setup();
    auth.setPreference('dnd', true);

    expect(auth.preferences().dnd).toBeTrue();
    expect(auth.preferences().notifications).toBeTrue();
    expect(JSON.parse(localStorage.getItem('activate_preferences') ?? '{}').dnd).toBeTrue();
  });

  it('cierra la sesión: limpia el almacenamiento, olvida el dispositivo push y vuelve al login', () => {
    seedSession();
    const auth = setup();
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);

    auth.logout();

    expect(localStorage.getItem('activate_token')).toBeNull();
    expect(localStorage.getItem('activate_user')).toBeNull();
    expect(auth.user()).toBeNull();
    expect(push.forgetDevice).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('pide el enlace de recuperación con el correo sin espacios', () => {
    const auth = setup();
    auth.forgotPassword('  ana@uniempresarial.edu.co  ').subscribe();

    const req = http.expectOne(`${api}/api/password/forgot`);
    expect(req.request.body).toEqual({ email: 'ana@uniempresarial.edu.co' });
    req.flush({ message: 'enviado' });
  });

  it('codifica el token al validar un enlace de restablecimiento', () => {
    const auth = setup();
    auth.validateResetToken('a/b c').subscribe();
    http.expectOne(`${api}/api/password/reset/a%2Fb%20c`).flush({ valid: true });
  });
});
