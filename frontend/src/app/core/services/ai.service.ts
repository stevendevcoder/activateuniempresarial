import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AiRecommendation } from '../api.types';

/**
 * Servicio de recomendaciones con IA.
 *
 * El token lo agrega `authInterceptor`; acá solo se arma la petición. El
 * backend decide si la IA está configurada: si falta la API key responde 503 y
 * el componente muestra el mensaje que trae el error.
 */
@Injectable({ providedIn: 'root' })
export class AiService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/api`;

  /** Pide una recomendación para el trabajador autenticado. */
  recommend(availableMinutes = 10): Observable<AiRecommendation> {
    return this.http.post<AiRecommendation>(`${this.api}/ai/recommendation`, { availableMinutes });
  }
}
