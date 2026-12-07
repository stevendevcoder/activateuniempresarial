import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AiService } from './ai.service';
import { AnalyticsService } from './analytics.service';

/** Consumo de la API REST: cada servicio arma la URL, el método y los parámetros correctos. */
describe('Servicios de consumo de la API', () => {
  const api = environment.apiUrl;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  describe('AiService', () => {
    it('pide una recomendación con 10 minutos por defecto', () => {
      TestBed.inject(AiService).recommend().subscribe();
      const req = backend.expectOne(`${api}/api/ai/recommendation`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ availableMinutes: 10 });
      req.flush({ routineType: 'Estiramiento', durationMinutes: 10, reason: 'ok' });
    });

    it('envía los minutos disponibles indicados', () => {
      TestBed.inject(AiService).recommend(5).subscribe();
      const req = backend.expectOne(`${api}/api/ai/recommendation`);
      expect(req.request.body).toEqual({ availableMinutes: 5 });
      req.flush({});
    });
  });

  describe('AnalyticsService', () => {
    let analytics: AnalyticsService;
    beforeEach(() => (analytics = TestBed.inject(AnalyticsService)));

    it('consulta el resumen de cumplimiento', () => {
      analytics.getSummary().subscribe();
      const req = backend.expectOne(`${api}/api/analytics/summary`);
      expect(req.request.method).toBe('GET');
      req.flush({});
    });

    it('envía la granularidad y la fecha inicial de la línea de tiempo', () => {
      analytics.getTimeline('month', '2026-01-01').subscribe();
      const req = backend.expectOne((r) => r.url === `${api}/api/analytics/timeline`);
      expect(req.request.params.get('granularity')).toBe('month');
      expect(req.request.params.get('start')).toBe('2026-01-01');
      req.flush([]);
    });

    it('omite la fecha inicial si no se indica', () => {
      analytics.getTimeline().subscribe();
      const req = backend.expectOne((r) => r.url === `${api}/api/analytics/timeline`);
      expect(req.request.params.get('granularity')).toBe('day');
      expect(req.request.params.has('start')).toBeFalse();
      req.flush([]);
    });

    it('descarga los reportes PDF y Excel como archivos binarios', () => {
      analytics.exportPdf().subscribe();
      analytics.exportExcel().subscribe();
      const pdf = backend.expectOne(`${api}/api/analytics/export/pdf`);
      const xlsx = backend.expectOne(`${api}/api/analytics/export/xlsx`);
      expect(pdf.request.responseType).toBe('blob');
      expect(xlsx.request.responseType).toBe('blob');
      pdf.flush(new Blob());
      xlsx.flush(new Blob());
    });
  });
});
