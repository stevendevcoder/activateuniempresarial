import { avatarKind } from './avatar.component';

describe('avatarKind', () => {
  it('asigna el avatar de administrador sin importar el id', () => {
    expect(avatarKind(7, true)).toBe('admin');
  });

  it('es determinista: el mismo usuario siempre tiene el mismo avatar', () => {
    expect(avatarKind(42)).toBe(avatarKind(42));
  });

  it('tolera ids nulos o negativos', () => {
    expect(avatarKind(null)).toBe(avatarKind(0));
    expect(avatarKind(-3)).toBe(avatarKind(3));
  });
});
