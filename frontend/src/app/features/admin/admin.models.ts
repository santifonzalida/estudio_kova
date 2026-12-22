import { EstadoReserva, TipoServicio } from '../reserva/reserva.models';

export type EstadoClase = 'ACTIVA' | 'CANCELADA';

export interface ClaseResumen {
  id: number;
  servicioId: number;
  servicio: string;
  profesional: { id: number; nombre: string };
  inicio: string;
  fin: string;
  fecha: string;
  hora: string;
  duracionMin: number;
  cupo: number;
  ocupados: number;
  libres: number;
  sala: string | null;
  estado: EstadoClase;
  serieId: number | null;
}

export interface ClienteBasico {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
}

export interface ClaseDetalle extends ClaseResumen {
  confirmados: number;
  pendientes: number;
  reservas: {
    id: string;
    estado: EstadoReserva;
    primeraVez: boolean;
    venceEn: string;
    /** Alumno con este horario fijo (no una reserva suelta). */
    fija: boolean;
    cliente: ClienteBasico;
  }[];
}

export interface ReservaAdmin {
  id: string;
  inicio: string;
  estado: EstadoReserva;
  primeraVez: boolean;
  venceEn: string;
  createdAt: string;
  confirmadaEn: string | null;
  profesionalId: number;
  cliente: ClienteBasico;
  clase: {
    id: number | null;
    servicio: string;
    profesional: string;
    fecha: string;
    hora: string;
    horaFin: string;
  };
}

/** Resumen del área Pilates. */
export interface ResumenPilates {
  fecha: string;
  /** Lugares ocupados en las clases de hoy. */
  alumnosHoy: number;
  sinConfirmar: number;
  alumnosActivos: number;
  alumnosNuevosMes: number;
  ocupacionSemanal: number | null;
  clasesHoy: ClaseResumen[];
  pendientes: ReservaAdmin[];
}

/** Resumen del área Turnos. */
export interface ResumenTurnos {
  fecha: string;
  turnosHoy: ReservaAdmin[];
  profesionalesHoy: number;
  sinConfirmar: number;
  /** Turnos de hoy al sábado. */
  turnosSemana: number;
  /** Medias horas libres que quedan hoy. */
  libresHoy: number;
  proximoLibre: string | null;
  pendientes: ReservaAdmin[];
}

/** Un profesional en la agenda del día ("HH:mm"). */
export interface AgendaProfesional {
  id: number;
  nombre: string;
  franjas: { desde: string; hasta: string }[];
  turnos: ReservaAdmin[];
  clases: {
    id: number;
    servicio: string;
    hora: string;
    horaFin: string;
    ocupados: number;
    cupo: number;
  }[];
  /** "00:00" y "24:00" si empiezan antes o terminan después del día. */
  bloqueos: { desde: string; hasta: string; motivo: string | null }[];
  libres: number;
  proximoLibre: string | null;
}

export interface AgendaDia {
  fecha: string;
  profesionales: AgendaProfesional[];
}

/** Área de un usuario del panel (su rol). */
export type Area = 'ADMIN' | 'PILATES' | 'TURNOS';

export interface UsuarioAdmin {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  activo: boolean;
  /** null: un usuario con otros roles, que no es de ningún área. */
  area: Area | null;
  debeCambiarPassword: boolean;
  createdAt: string;
}

export interface UsuarioForm {
  nombre: string;
  apellido: string;
  email: string;
  /** Contraseña inicial (al editar, vacía = no se cambia). */
  password: string;
  area: Area;
}

export interface ServicioAdmin {
  id: number;
  nombre: string;
  tipo: TipoServicio;
  activo: boolean;
  duracionMin: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  descripcion: string;
  descripcionLarga: string;
  incluye: string | null;
  indicaciones: string | null;
  /** Solo turnos: minutos libres después de cada uno. */
  margenMin: number;
  /** Solo turnos: horas de anticipación mínima para reservar desde el sitio. */
  anticipacionMinHoras: number;
  categoria: { id: number; nombre: string };
  profesionales: { id: number; nombre: string }[];
}

export interface ServicioForm {
  categoriaId: number;
  nombre: string;
  /** Al editar, solo si cambia: no se puede con clases o turnos por venir. */
  tipo?: TipoServicio;
  duracionMin: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  descripcion: string;
  descripcionLarga: string;
  incluye: string | null;
  indicaciones: string | null;
  margenMin?: number;
  anticipacionMinHoras?: number;
  profesionalIds: number[];
  activo?: boolean;
}

/** Datos de la clase de Pilates que se ven en el sitio (se editan en el Calendario de clases). */
export type DatosClasePilates = Pick<
  ServicioForm,
  | 'nombre'
  | 'duracionMin'
  | 'precioEfectivo'
  | 'precioTransferencia'
  | 'descripcion'
  | 'descripcionLarga'
  | 'incluye'
  | 'indicaciones'
>;

/** Plan mensual de Pilates: cuántas clases por semana y su cuota (null = sin definir). */
export interface PlanPilates {
  id: number;
  clasesSemanales: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
}

export type PrecioPlan = Pick<
  PlanPilates,
  'clasesSemanales' | 'precioEfectivo' | 'precioTransferencia'
>;

/** Una serie semanal de Pilates que se puede asignar como horario fijo. */
export interface HorarioPilates {
  serieId: number;
  /** 1 = lunes … 7 = domingo. */
  diaSemana: number;
  hora: string;
  duracionMin: number;
  cupo: number;
  /** Alumnos fijos que ya lo tienen. */
  inscriptos: number;
  profesional: { id: number; nombre: string };
}

/** Alumno de Pilates: su plan mensual y sus horarios fijos. `id` es el de la inscripción. */
export interface AlumnoPilates {
  id: string;
  cliente: { id: string; nombre: string; apellido: string; email: string; telefono: string };
  plan: Pick<PlanPilates, 'clasesSemanales' | 'precioEfectivo' | 'precioTransferencia'>;
  desde: string;
  hasta: string | null;
  horarios: Omit<HorarioPilates, 'cupo' | 'inscriptos'>[];
  cuotas: ResumenCuotas;
}

export type EstadoCuota = 'PAGADA' | 'PENDIENTE' | 'VENCIDA';
export type MedioPago = 'EFECTIVO' | 'TRANSFERENCIA';

/** La cuota de un mes de un alumno de Pilates. */
export interface CuotaAdmin {
  id: string;
  /** Primer día del mes (YYYY-MM-01). */
  periodo: string;
  clasesSemanales: number;
  /** Clases del mes completo y las que se cobran (menos, el primer mes). */
  clasesMes: number;
  clasesCobradas: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  vence: string;
  estado: EstadoCuota;
  pago: {
    fecha: string;
    medio: MedioPago;
    monto: number;
    nota: string | null;
    registradoPor: string | null;
  } | null;
}

export interface ResumenCuotas {
  /** La cuota del mes en curso (null si no tiene). */
  delMes: Pick<
    CuotaAdmin,
    'id' | 'periodo' | 'estado' | 'vence' | 'precioEfectivo' | 'precioTransferencia'
  > | null;
  /** Cuotas vencidas sin pagar, de cualquier mes. */
  vencidas: number;
}

export interface PagoCuota {
  medio: MedioPago;
  monto: number;
  fecha?: string;
  nota?: string;
}

/** Una serie semanal con sus datos, para "Editar todas las semanas". */
export interface SeriePilates extends HorarioPilates {
  sala: string | null;
}

export type CambiosSerie = Partial<
  Pick<SeriePilates, 'diaSemana' | 'hora' | 'duracionMin' | 'cupo' | 'sala'> & {
    profesionalId: number;
  }
>;

export interface SerieEditada {
  serie: SeriePilates;
  clasesActualizadas: number;
  /** Reservas sueltas canceladas por el cambio de día u hora (se les avisó). */
  reservasCanceladas: number;
  /** Clases que no se movieron porque el horario nuevo ya pasó. */
  sinMover: { fecha: string; hora: string }[];
}

export interface AlumnoGuardado {
  alumno: AlumnoPilates;
  /** Clases de sus horarios que estaban completas: en esas no tiene lugar. */
  sinLugar: { fecha: string; hora: string }[];
}

export interface AlumnoPilatesForm {
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  clasesSemanales: number;
  serieIds: number[];
  desde?: string;
}

/** Lo que sigue en pie si se desactiva un servicio. */
export interface ImpactoDesactivar {
  clasesFuturas: number;
  reservasActivas: number;
  ultimaClase: string | null;
  seriesActivas: number;
}

export interface CategoriaAdmin {
  id: number;
  nombre: string;
  orden: number;
  activa: boolean;
  /** Solo Pilates: en las demás, los servicios son siempre turnos. */
  permiteClases: boolean;
}

export interface ProfesionalAdmin {
  id: number;
  nombre: string;
  especialidad: string;
  email: string | null;
  telefono: string | null;
  activo: boolean;
  mostrarEnSitio: boolean;
  orden: number;
  servicios: { id: number; nombre: string }[];
  clasesSemana: number;
  alumnos: number;
}

export interface ProfesionalForm {
  nombre: string;
  especialidad: string;
  email: string | null;
  telefono: string | null;
  mostrarEnSitio: boolean;
  servicioIds: number[];
  activo?: boolean;
}

/** Horario semanal de atención: 1 = lunes … 7 = domingo. */
export interface Franja {
  diaSemana: number;
  desde: string;
  hasta: string;
}

export interface Bloqueo {
  id: number;
  /** null = todo el estudio. */
  profesional: { id: number; nombre: string } | null;
  desde: string;
  hasta: string;
  /** null = días enteros. */
  horaDesde: string | null;
  horaHasta: string | null;
  motivo: string | null;
}

export interface NuevoBloqueo {
  profesionalId: number | null;
  desde: string;
  hasta: string;
  horaDesde?: string;
  horaHasta?: string;
  motivo: string | null;
}

/** Lo ya reservado dentro de un bloqueo nuevo: se mantiene. */
export type BloqueoCreado = Bloqueo & { afectados: { turnos: number; clases: number } };

export interface NuevoTurno extends DatosAlumno {
  servicioId: number;
  profesionalId: number;
  fecha: string;
  hora: string;
}

export interface NuevaClase {
  servicioId: number;
  profesionalId: number;
  fecha: string;
  hora: string;
  duracionMin: number;
  cupo: number;
  sala: string | null;
  repetirSemanal: boolean;
}

export type CambiosClase = Partial<
  Pick<NuevaClase, 'profesionalId' | 'fecha' | 'hora' | 'duracionMin' | 'cupo' | 'sala'>
>;

export type EstadoCliente = 'ACTIVO' | 'INVITADO' | 'INACTIVO';
export type FiltroAlumnos = 'activos' | 'invitados' | 'inactivos';

export interface ClienteAdmin extends ClienteBasico {
  activo: boolean;
  estado: EstadoCliente;
  createdAt: string;
  proximaClase: { inicio: string; fecha: string; hora: string; servicio: string } | null;
}

export interface ListadoClientes {
  items: ClienteAdmin[];
  totales: { todos: number; activos: number; invitados: number; inactivos: number };
}

export interface FichaCliente extends ClienteAdmin {
  reservas: {
    id: string;
    estado: EstadoReserva;
    servicio: string;
    profesional: string;
    inicio: string;
    fecha: string;
    hora: string;
  }[];
}

export interface DatosAlumno {
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
}
