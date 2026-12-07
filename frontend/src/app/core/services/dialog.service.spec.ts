import { TestBed } from '@angular/core/testing';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  let dialog: DialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    dialog = TestBed.inject(DialogService);
  });

  it('abre un diálogo de confirmación y emite true al aceptar', () => {
    const results: boolean[] = [];
    dialog.confirm({ title: 'Eliminar área', message: '¿Seguro?', danger: true }).subscribe((r) => results.push(r));

    expect(dialog.state()?.options.type).toBe('confirm');
    expect(dialog.state()?.options.danger).toBeTrue();

    dialog.close(true);
    expect(results).toEqual([true]);
    expect(dialog.state()).toBeNull();
  });

  it('emite false al cancelar', () => {
    let result: boolean | undefined;
    dialog.confirm({ title: 'Salir', message: '¿Cerrar sesión?' }).subscribe((r) => (result = r));
    dialog.close(false);
    expect(result).toBeFalse();
  });

  it('una alerta completa sin valor al cerrarse', () => {
    let done = false;
    dialog.alert({ title: 'Listo', message: 'Rutina guardada' }).subscribe({ complete: () => (done = true) });
    expect(dialog.state()?.options.type).toBe('alert');
    dialog.close(true);
    expect(done).toBeTrue();
  });

  it('un diálogo nuevo reemplaza y completa al anterior', () => {
    let firstCompleted = false;
    dialog.confirm({ title: 'A', message: 'a' }).subscribe({ complete: () => (firstCompleted = true) });
    dialog.confirm({ title: 'B', message: 'b' }).subscribe();

    expect(firstCompleted).toBeTrue();
    expect(dialog.state()?.options.title).toBe('B');
  });

  it('cerrar sin diálogo abierto no hace nada', () => {
    expect(() => dialog.close(true)).not.toThrow();
  });
});
