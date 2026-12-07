import { MeResponse } from '../app/core/api.types';
import { SessionUser } from '../app/core/models';

/** Codifica un objeto como el segmento base64url de un JWT. */
function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Arma un JWT falso (sin firma válida) con la expiración indicada en segundos
 * desde ahora. El frontend solo lee el payload, nunca verifica la firma.
 */
export function fakeJwt(expiresInSeconds = 3600, extra: Record<string, unknown> = {}): string {
  const payload = {
    id: 1,
    email: 'ana@uniempresarial.edu.co',
    id_role: 2,
    idArea: 1,
    role: 'Trabajador',
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    ...extra,
  };
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.firma`;
}

export function meResponse(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    id: 1,
    name: 'Ana Gómez',
    email: 'ana@uniempresarial.edu.co',
    status: 1,
    idRole: 2,
    role: 'Trabajador',
    idArea: 1,
    area: 'Talento Humano',
    photo: null,
    permissions: [],
    ...overrides,
  } as MeResponse;
}

export function sessionUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: 1,
    name: 'Ana Gómez',
    email: 'ana@uniempresarial.edu.co',
    role: 'trabajador',
    roleName: 'Trabajador',
    area: 'Talento Humano',
    idArea: 1,
    photo: null,
    permissions: [],
    ...overrides,
  } as SessionUser;
}

/** Deja en localStorage una sesión iniciada (token + usuario), como tras un login real. */
export function seedSession(user: SessionUser = sessionUser(), expiresInSeconds = 3600): void {
  localStorage.setItem('activate_token', fakeJwt(expiresInSeconds));
  localStorage.setItem('activate_user', JSON.stringify(user));
}
