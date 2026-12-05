import { Injectable } from '@angular/core';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import { environment } from '../../../environments/environment';

/**
 * Autenticación con Firebase (Google).
 *
 * Este servicio SOLO obtiene el ID token de Firebase. Quien decide si el
 * usuario entra a la aplicación es el backend: `AuthService.loginWithFirebase`
 * canjea ese token por el JWT propio, previa verificación de firma.
 *
 * No se inicializa Analytics: el proyecto no lo necesita y agrega cookies de
 * seguimiento sin aportar nada funcional.
 */
@Injectable({ providedIn: 'root' })
export class FirebaseAuthService {
  private readonly app: FirebaseApp = getApps().length ? getApp() : initializeApp(environment.firebase);
  private readonly auth: Auth = getAuth(this.app);

  /**
   * Abre el popup de Google y devuelve el ID token de Firebase ya firmado.
   * @throws Error del SDK si el usuario cancela o el popup se bloquea.
   */
  async signInWithGoogle(): Promise<string> {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(this.auth, provider);
    return credential.user.getIdToken();
  }

  /** Cierra la sesión de Firebase (la de la app la cierra AuthService). */
  async signOut(): Promise<void> {
    await signOut(this.auth);
  }
}
