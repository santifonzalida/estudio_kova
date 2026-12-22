import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AlumnoGuardado,
  AlumnoPilates,
  AlumnoPilatesForm,
  Bloqueo,
  CambiosSerie,
  BloqueoCreado,
  CambiosClase,
  AgendaDia,
  CategoriaAdmin,
  DatosClasePilates,
  ClaseDetalle,
  ClaseResumen,
  ClienteAdmin,
  CuotaAdmin,
  DatosAlumno,
  FichaCliente,
  FiltroAlumnos,
  Franja,
  HorarioPilates,
  ImpactoDesactivar,
  ListadoClientes,
  NuevaClase,
  NuevoBloqueo,
  NuevoTurno,
  PagoCuota,
  PlanPilates,
  PrecioPlan,
  ProfesionalAdmin,
  ProfesionalForm,
  ReservaAdmin,
  ResumenPilates,
  ResumenTurnos,
  SerieEditada,
  SeriePilates,
  ServicioAdmin,
  ServicioForm,
  UsuarioAdmin,
  UsuarioForm,
} from './admin.models';

const API = '/api/admin';

/** Endpoints del panel (requieren sesión; el interceptor agrega el token). */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  resumenPilates(): Observable<ResumenPilates> {
    return this.http.get<ResumenPilates>(`${API}/dashboard/pilates`);
  }

  resumenTurnos(): Observable<ResumenTurnos> {
    return this.http.get<ResumenTurnos>(`${API}/dashboard/turnos`);
  }

  /** Turnos, clases, bloqueos y horarios de cada profesional en un día. */
  agenda(fecha: string): Observable<AgendaDia> {
    return this.http.get<AgendaDia>(`${API}/agenda`, { params: { fecha } });
  }

  // ---------- Clases ----------

  clases(desde: string, hasta: string, profesionalId?: number): Observable<ClaseResumen[]> {
    const params: Record<string, string | number> = { desde, hasta };
    if (profesionalId) params['profesionalId'] = profesionalId;
    return this.http.get<ClaseResumen[]>(`${API}/clases`, { params });
  }

  clase(id: number): Observable<ClaseDetalle> {
    return this.http.get<ClaseDetalle>(`${API}/clases/${id}`);
  }

  crearClase(datos: NuevaClase): Observable<ClaseResumen[]> {
    return this.http.post<ClaseResumen[]>(`${API}/clases`, datos);
  }

  editarClase(id: number, cambios: CambiosClase): Observable<ClaseResumen> {
    return this.http.patch<ClaseResumen>(`${API}/clases/${id}`, cambios);
  }

  cancelarClase(id: number): Observable<{ reservasCanceladas: number }> {
    return this.http.post<{ reservasCanceladas: number }>(`${API}/clases/${id}/cancelar`, {});
  }

  agregarAlumno(claseId: number, datos: DatosAlumno): Observable<ReservaAdmin> {
    return this.http.post<ReservaAdmin>(`${API}/clases/${claseId}/reservas`, datos);
  }

  /** La clase de Pilates: sus datos son los que se muestran en el sitio. */
  clasePilates(): Observable<ServicioAdmin> {
    return this.http.get<ServicioAdmin>(`${API}/pilates/clase`);
  }

  editarClasePilates(datos: DatosClasePilates): Observable<ServicioAdmin> {
    return this.http.patch<ServicioAdmin>(`${API}/pilates/clase`, datos);
  }

  // ---------- Alumnos de Pilates ----------

  horariosPilates(): Observable<HorarioPilates[]> {
    return this.http.get<HorarioPilates[]>(`${API}/pilates/horarios`);
  }

  seriePilates(id: number): Observable<SeriePilates> {
    return this.http.get<SeriePilates>(`${API}/pilates/series/${id}`);
  }

  editarSeriePilates(id: number, cambios: CambiosSerie): Observable<SerieEditada> {
    return this.http.patch<SerieEditada>(`${API}/pilates/series/${id}`, cambios);
  }

  alumnosPilates(): Observable<AlumnoPilates[]> {
    return this.http.get<AlumnoPilates[]>(`${API}/pilates/alumnos`);
  }

  crearAlumnoPilates(datos: AlumnoPilatesForm): Observable<AlumnoGuardado> {
    return this.http.post<AlumnoGuardado>(`${API}/pilates/alumnos`, datos);
  }

  editarAlumnoPilates(
    id: string,
    datos: Partial<Omit<AlumnoPilatesForm, 'desde'>>,
  ): Observable<AlumnoGuardado> {
    return this.http.patch<AlumnoGuardado>(`${API}/pilates/alumnos/${id}`, datos);
  }

  bajaAlumnoPilates(id: string, hasta?: string): Observable<AlumnoPilates> {
    return this.http.post<AlumnoPilates>(
      `${API}/pilates/alumnos/${id}/baja`,
      hasta ? { hasta } : {},
    );
  }

  cuotasDeAlumno(id: string): Observable<CuotaAdmin[]> {
    return this.http.get<CuotaAdmin[]>(`${API}/pilates/alumnos/${id}/cuotas`);
  }

  registrarPago(cuotaId: string, pago: PagoCuota): Observable<CuotaAdmin> {
    return this.http.post<CuotaAdmin>(`${API}/pilates/cuotas/${cuotaId}/pago`, pago);
  }

  deshacerPago(cuotaId: string): Observable<CuotaAdmin> {
    return this.http.delete<CuotaAdmin>(`${API}/pilates/cuotas/${cuotaId}/pago`);
  }

  planesPilates(): Observable<PlanPilates[]> {
    return this.http.get<PlanPilates[]>(`${API}/pilates/planes`);
  }

  editarPreciosPlanes(planes: PrecioPlan[]): Observable<PlanPilates[]> {
    return this.http.put<PlanPilates[]>(`${API}/pilates/planes`, { planes });
  }

  // ---------- Turnos ----------

  turnos(desde: string, hasta: string, profesionalId?: number): Observable<ReservaAdmin[]> {
    const params: Record<string, string | number> = { desde, hasta };
    if (profesionalId) params['profesionalId'] = profesionalId;
    return this.http.get<ReservaAdmin[]>(`${API}/turnos`, { params });
  }

  /** Horas libres ("HH:mm") de una profesional en un día. */
  horasLibres(servicioId: number, profesionalId: number, fecha: string): Observable<string[]> {
    return this.http.get<string[]>(`${API}/turnos/disponibles`, {
      params: { servicioId, profesionalId, fecha },
    });
  }

  crearTurno(datos: NuevoTurno): Observable<ReservaAdmin> {
    return this.http.post<ReservaAdmin>(`${API}/turnos`, datos);
  }

  // ---------- Horarios y bloqueos ----------

  horarios(profesionalId: number): Observable<Franja[]> {
    return this.http.get<Franja[]>(`${API}/profesionales/${profesionalId}/horarios`);
  }

  guardarHorarios(profesionalId: number, franjas: Franja[]): Observable<Franja[]> {
    return this.http.put<Franja[]>(`${API}/profesionales/${profesionalId}/horarios`, { franjas });
  }

  bloqueos(profesionalId?: number): Observable<Bloqueo[]> {
    const params: Record<string, number> = profesionalId ? { profesionalId } : {};
    return this.http.get<Bloqueo[]>(`${API}/bloqueos`, { params });
  }

  crearBloqueo(datos: NuevoBloqueo): Observable<BloqueoCreado> {
    return this.http.post<BloqueoCreado>(`${API}/bloqueos`, datos);
  }

  borrarBloqueo(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/bloqueos/${id}`);
  }

  // ---------- Reservas ----------

  confirmarReserva(id: string): Observable<ReservaAdmin> {
    return this.http.post<ReservaAdmin>(`${API}/reservas/${id}/confirmar`, {});
  }

  cancelarReserva(id: string): Observable<ReservaAdmin> {
    return this.http.post<ReservaAdmin>(`${API}/reservas/${id}/cancelar`, {});
  }

  reenviarCorreo(id: string): Observable<ReservaAdmin> {
    return this.http.post<ReservaAdmin>(`${API}/reservas/${id}/reenviar`, {});
  }

  // ---------- Catálogo y profesionales ----------

  servicios(): Observable<ServicioAdmin[]> {
    return this.http.get<ServicioAdmin[]>(`${API}/servicios`);
  }

  crearServicio(datos: ServicioForm): Observable<ServicioAdmin> {
    return this.http.post<ServicioAdmin>(`${API}/servicios`, datos);
  }

  editarServicio(id: number, datos: Partial<ServicioForm>): Observable<ServicioAdmin> {
    return this.http.patch<ServicioAdmin>(`${API}/servicios/${id}`, datos);
  }

  impactoDesactivar(id: number): Observable<ImpactoDesactivar> {
    return this.http.get<ImpactoDesactivar>(`${API}/servicios/${id}/impacto`);
  }

  categorias(): Observable<CategoriaAdmin[]> {
    return this.http.get<CategoriaAdmin[]>(`${API}/categorias`);
  }

  crearCategoria(nombre: string): Observable<CategoriaAdmin> {
    return this.http.post<CategoriaAdmin>(`${API}/categorias`, { nombre });
  }

  editarCategoria(
    id: number,
    datos: Partial<Pick<CategoriaAdmin, 'nombre' | 'activa'>>,
  ): Observable<CategoriaAdmin> {
    return this.http.patch<CategoriaAdmin>(`${API}/categorias/${id}`, datos);
  }

  ordenarCategorias(ids: number[]): Observable<CategoriaAdmin[]> {
    return this.http.put<CategoriaAdmin[]>(`${API}/categorias/orden`, { ids });
  }

  profesionales(): Observable<ProfesionalAdmin[]> {
    return this.http.get<ProfesionalAdmin[]>(`${API}/profesionales`);
  }

  crearProfesional(datos: ProfesionalForm): Observable<ProfesionalAdmin> {
    return this.http.post<ProfesionalAdmin>(`${API}/profesionales`, datos);
  }

  editarProfesional(id: number, datos: Partial<ProfesionalForm>): Observable<ProfesionalAdmin> {
    return this.http.patch<ProfesionalAdmin>(`${API}/profesionales/${id}`, datos);
  }

  // ---------- Alumnos ----------

  alumnos(estado?: FiltroAlumnos, q?: string): Observable<ListadoClientes> {
    const params: Record<string, string> = {};
    if (estado) params['estado'] = estado;
    if (q?.trim()) params['q'] = q.trim();
    return this.http.get<ListadoClientes>(`${API}/clientes`, { params });
  }

  alumno(id: string): Observable<FichaCliente> {
    return this.http.get<FichaCliente>(`${API}/clientes/${id}`);
  }

  crearAlumno(datos: DatosAlumno): Observable<FichaCliente> {
    return this.http.post<FichaCliente>(`${API}/clientes`, datos);
  }

  editarAlumno(
    id: string,
    datos: Partial<DatosAlumno> & { activo?: boolean },
  ): Observable<ClienteAdmin> {
    return this.http.patch<ClienteAdmin>(`${API}/clientes/${id}`, datos);
  }

  // ---------- Usuarios del panel ----------

  usuarios(): Observable<UsuarioAdmin[]> {
    return this.http.get<UsuarioAdmin[]>(`${API}/usuarios`);
  }

  crearUsuario(datos: UsuarioForm): Observable<UsuarioAdmin> {
    return this.http.post<UsuarioAdmin>(`${API}/usuarios`, datos);
  }

  editarUsuario(
    id: string,
    datos: Partial<UsuarioForm> & { activo?: boolean },
  ): Observable<UsuarioAdmin> {
    return this.http.patch<UsuarioAdmin>(`${API}/usuarios/${id}`, datos);
  }
}
