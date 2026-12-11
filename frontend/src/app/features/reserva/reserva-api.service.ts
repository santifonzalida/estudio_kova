import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Categoria,
  ClaseDisponible,
  DatosReserva,
  DatosReservaForm,
  Profesional,
  ReservaCreada,
} from './reserva.models';

const API = '/api/public';

/** Endpoints públicos (sin login) del flujo de reserva. */
@Injectable({ providedIn: 'root' })
export class ReservaApi {
  private readonly http = inject(HttpClient);

  categorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(`${API}/categorias`);
  }

  profesionales(): Observable<Profesional[]> {
    return this.http.get<Profesional[]>(`${API}/profesionales`);
  }

  clases(servicioId: number, desde: string, hasta: string): Observable<ClaseDisponible[]> {
    return this.http.get<ClaseDisponible[]>(`${API}/clases`, {
      params: { servicioId, desde, hasta },
    });
  }

  reservar(claseId: number, datos: DatosReservaForm): Observable<ReservaCreada> {
    return this.http.post<ReservaCreada>(`${API}/reservas`, { claseId, ...datos });
  }

  confirmar(token: string): Observable<DatosReserva> {
    return this.http.post<DatosReserva>(`${API}/reservas/confirmar`, { token });
  }

  cancelar(token: string): Observable<DatosReserva> {
    return this.http.post<DatosReserva>(`${API}/reservas/cancelar`, { token });
  }
}
