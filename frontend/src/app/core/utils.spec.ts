import { HttpErrorResponse } from '@angular/common/http';
import {
  apiError,
  assetUrl,
  formatDuration,
  isSameLocalDay,
  isWithinRange,
  minutesFromTime,
  startOfDay,
  timeFromMinutes,
  toMeridiem,
} from './utils';
import { environment } from '../../environments/environment';

describe('utils', () => {
  describe('assetUrl', () => {
    it('deja intactas las URL absolutas, blob y data', () => {
      expect(assetUrl('https://cdn.test/a.mp4')).toBe('https://cdn.test/a.mp4');
      expect(assetUrl('blob:http://x/123')).toBe('blob:http://x/123');
      expect(assetUrl('data:image/png;base64,AAA')).toBe('data:image/png;base64,AAA');
    });

    it('antepone la URL de la API a las rutas relativas', () => {
      expect(assetUrl('/api/uploads/v.mp4')).toBe(`${environment.apiUrl}/api/uploads/v.mp4`);
      expect(assetUrl('api/uploads/v.mp4')).toBe(`${environment.apiUrl}/api/uploads/v.mp4`);
    });
  });

  describe('apiError', () => {
    it('explica la falta de conexión cuando el estado es 0', () => {
      const err = new HttpErrorResponse({ status: 0 });
      expect(apiError(err, 'x')).toContain('No hay conexión');
    });

    it('usa el mensaje "error" que devuelve el backend', () => {
      const err = new HttpErrorResponse({ status: 400, error: { error: 'Correo inválido' } });
      expect(apiError(err, 'x')).toBe('Correo inválido');
    });

    it('usa "message" si no hay "error"', () => {
      const err = new HttpErrorResponse({ status: 500, error: { message: 'Falló' } });
      expect(apiError(err, 'x')).toBe('Falló');
    });

    it('devuelve el texto por defecto para errores desconocidos', () => {
      expect(apiError(new Error('boom'), 'Algo salió mal')).toBe('Algo salió mal');
      expect(apiError(new HttpErrorResponse({ status: 500, error: null }), 'Algo salió mal')).toBe('Algo salió mal');
    });
  });

  describe('conversión de horas', () => {
    it('convierte HH:mm a minutos y de vuelta', () => {
      expect(minutesFromTime('00:00')).toBe(0);
      expect(minutesFromTime('14:30')).toBe(870);
      expect(timeFromMinutes(870)).toBe('14:30');
    });

    it('normaliza los minutos fuera del rango del día', () => {
      expect(timeFromMinutes(1440 + 5)).toBe('00:05');
      expect(timeFromMinutes(-30)).toBe('23:30');
    });

    it('formatea a 12 horas con a.m./p.m.', () => {
      expect(toMeridiem('00:15')).toBe('12:15 a.m.');
      expect(toMeridiem('09:05')).toBe('09:05 a.m.');
      expect(toMeridiem('12:00')).toBe('12:00 p.m.');
      expect(toMeridiem('14:30')).toBe('02:30 p.m.');
    });
  });

  describe('isWithinRange', () => {
    it('evalúa una franja normal (inicio < fin)', () => {
      expect(isWithinRange('10:00', '08:00', '17:00')).toBeTrue();
      expect(isWithinRange('17:00', '08:00', '17:00')).toBeFalse();
      expect(isWithinRange('07:59', '08:00', '17:00')).toBeFalse();
    });

    it('evalúa una franja que cruza la medianoche', () => {
      expect(isWithinRange('23:00', '22:00', '06:00')).toBeTrue();
      expect(isWithinRange('05:59', '22:00', '06:00')).toBeTrue();
      expect(isWithinRange('12:00', '22:00', '06:00')).toBeFalse();
    });
  });

  describe('fechas', () => {
    it('startOfDay pone la hora en 00:00:00.000', () => {
      const d = startOfDay(new Date(2026, 11, 7, 15, 45, 12, 300));
      expect([d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()]).toEqual([0, 0, 0, 0]);
      expect(d.getDate()).toBe(7);
    });

    it('isSameLocalDay compara el día local', () => {
      const day = new Date(2026, 11, 7, 9, 0);
      expect(isSameLocalDay(new Date(2026, 11, 7, 23, 59).toISOString(), day)).toBeTrue();
      expect(isSameLocalDay(new Date(2026, 11, 8, 0, 1).toISOString(), day)).toBeFalse();
    });
  });

  describe('formatDuration', () => {
    it('muestra un guion si no hay duración', () => {
      expect(formatDuration(0)).toBe('—');
      expect(formatDuration(-5)).toBe('—');
    });

    it('usa segundos por debajo de un minuto y minutos redondeados después', () => {
      expect(formatDuration(45)).toBe('45 s');
      expect(formatDuration(90)).toBe('2 min');
      expect(formatDuration(600)).toBe('10 min');
    });
  });
});
