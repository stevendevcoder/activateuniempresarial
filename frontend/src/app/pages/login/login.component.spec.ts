import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { FirebaseAuthService } from '../../core/services/firebase-auth.service';
import { sessionUser } from '../../../testing/test-helpers';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let backend: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;
  let firebase: jasmine.SpyObj<FirebaseAuthService>;
  let navigate: jasmine.Spy;

  const healthUrl = `${environment.apiUrl}/api/health`;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login', 'loginWithFirebase']);
    firebase = jasmine.createSpyObj<FirebaseAuthService>('FirebaseAuthService', ['signInWithGoogle']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: FirebaseAuthService, useValue: firebase },
      ],
    }).compileComponents();

    backend = TestBed.inject(HttpTestingController);
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => backend.verify());

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function fill(email: string, password: string): void {
    component.form.setValue({ email, password });
  }

  it('muestra el estado "en línea" cuando la API y la base responden', () => {
    backend.expectOne(healthUrl).flush({ status: 'ok', db: 'connected' });
    fixture.detectChanges();
    expect(component.serviceStatus()).toBe('online');
    expect(text()).toContain('Sistemas operativos y en línea');
  });

  it('muestra el estado "fuera de línea" si la API no responde', () => {
    backend.expectOne(healthUrl).error(new ProgressEvent('error'));
    expect(component.serviceStatus()).toBe('offline');
  });

  describe('validaciones del formulario', () => {
    beforeEach(() => backend.expectOne(healthUrl).flush({ status: 'ok', db: 'connected' }));

    it('no envía un formulario vacío y marca los campos con error', () => {
      component.onSubmit();
      fixture.detectChanges();

      expect(auth.login).not.toHaveBeenCalled();
      expect(component.emailInvalid).toBeTrue();
      expect(component.passwordInvalid).toBeTrue();
      expect(text()).toContain('Ingresa un correo institucional válido.');
      expect(text()).toContain('La contraseña debe tener al menos 6 caracteres.');
    });

    it('rechaza un correo con formato inválido', () => {
      fill('no-es-correo', 'secreta1');
      component.onSubmit();
      expect(component.form.controls.email.hasError('email')).toBeTrue();
      expect(auth.login).not.toHaveBeenCalled();
    });

    it('exige al menos 6 caracteres en la contraseña', () => {
      fill('ana@uniempresarial.edu.co', '123');
      component.onSubmit();
      expect(component.form.controls.password.hasError('minlength')).toBeTrue();
      expect(auth.login).not.toHaveBeenCalled();
    });

    it('alterna la visibilidad de la contraseña', () => {
      const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[formcontrolname="password"]');
      expect(input?.type).toBe('password');
      component.togglePassword();
      fixture.detectChanges();
      expect(input?.type).toBe('text');
    });
  });

  describe('envío', () => {
    beforeEach(() => backend.expectOne(healthUrl).flush({ status: 'ok', db: 'connected' }));

    it('lleva al administrador a su panel', () => {
      auth.login.and.returnValue(of(sessionUser({ role: 'administrador' })));
      fill('admin@pausas.com', 'secreta1');
      component.onSubmit();

      expect(auth.login).toHaveBeenCalledWith('admin@pausas.com', 'secreta1');
      expect(navigate).toHaveBeenCalledWith(['/admin']);
      expect(component.loading).toBeFalse();
    });

    it('lleva al trabajador a su portal', () => {
      auth.login.and.returnValue(of(sessionUser({ role: 'trabajador' })));
      fill('ana@uniempresarial.edu.co', 'secreta1');
      component.onSubmit();
      expect(navigate).toHaveBeenCalledWith(['/app']);
    });

    it('explica las credenciales inválidas (401)', () => {
      auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
      fill('ana@uniempresarial.edu.co', 'mala123');
      component.onSubmit();
      fixture.detectChanges();

      expect(component.errorMessage).toContain('Credenciales inválidas');
      expect(text()).toContain('Credenciales inválidas');
      expect(navigate).not.toHaveBeenCalled();
    });

    it('avisa del bloqueo por demasiados intentos (429)', () => {
      auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
      fill('ana@uniempresarial.edu.co', 'secreta1');
      component.onSubmit();
      expect(component.errorMessage).toContain('Demasiados intentos');
    });

    it('muestra el mensaje del backend para otros errores', () => {
      auth.login.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: { error: 'Base de datos no disponible' } })),
      );
      fill('ana@uniempresarial.edu.co', 'secreta1');
      component.onSubmit();
      expect(component.errorMessage).toBe('Base de datos no disponible');
    });
  });

  describe('login con Google', () => {
    beforeEach(() => backend.expectOne(healthUrl).flush({ status: 'ok', db: 'connected' }));

    it('canjea el token de Google y entra al portal', async () => {
      firebase.signInWithGoogle.and.resolveTo('id-token');
      auth.loginWithFirebase.and.returnValue(of(sessionUser()));
      await component.onGoogle();
      expect(auth.loginWithFirebase).toHaveBeenCalledWith('id-token');
      expect(navigate).toHaveBeenCalledWith(['/app']);
    });

    it('informa cuando el usuario cierra la ventana de Google', async () => {
      firebase.signInWithGoogle.and.rejectWith(new Error('popup-closed'));
      await component.onGoogle();
      expect(component.errorMessage).toContain('Se canceló');
      expect(component.googleLoading).toBeFalse();
    });

    it('informa cuando el correo de Google no está registrado (401)', async () => {
      firebase.signInWithGoogle.and.resolveTo('id-token');
      auth.loginWithFirebase.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
      await component.onGoogle();
      expect(component.errorMessage).toContain('no está registrado');
    });
  });
});
