export type TipoServicio = 'CLASE' | 'TURNO';
export type EstadoReserva = 'PENDIENTE' | 'CONFIRMADA' | 'VENCIDA' | 'CANCELADA';

export interface Servicio {
  id: number;
  categoriaId: number;
  categoria: string;
  nombre: string;
  tipo: TipoServicio;
  duracionMin: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
  descripcion: string;
  descripcionLarga: string;
  incluye: string | null;
  profesionales: { id: number; nombre: string }[];
  /** Solo la clase de Pilates: los planes mensuales que tienen precio. */
  planes: PlanMensual[];
}

export interface PlanMensual {
  clasesSemanales: number;
  precioEfectivo: number | null;
  precioTransferencia: number | null;
}

export interface Categoria {
  id: number;
  nombre: string;
  servicios: Servicio[];
}

export interface Profesional {
  id: number;
  nombre: string;
  especialidad: string;
}

export interface ClaseDisponible {
  id: number;
  inicio: string;
  fin: string;
  fecha: string;
  hora: string;
  duracionMin: number;
  cupo: number;
  libres: number;
  profesional: { id: number; nombre: string };
}

/** Horarios libres de un servicio TURNO. */
export interface TurnosDisponibles {
  duracionMin: number;
  profesionales: { id: number; nombre: string }[];
  /** Todos los días del período, también los que no tienen lugar. */
  dias: { fecha: string; horarios: HorarioDisponible[] }[];
}

export interface HorarioDisponible {
  hora: string;
  /** Quiénes pueden atender; la primera es la que se asigna sin preferencia. */
  profesionalIds: number[];
}

export interface TurnoElegido {
  /** null = "Sin preferencia": la asigna el servidor al reservar. */
  preferencia: number | null;
  profesional: { nombre: string };
  fecha: string;
  hora: string;
  horaFin: string;
}

export interface DatosReservaForm {
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  primeraVez: boolean;
}

export interface ReservaCreada {
  estado: EstadoReserva;
  email: string;
  servicio: string;
  profesional: string;
  fecha: string;
  hora: string;
  horaFin: string;
  venceEn: string;
}

export interface DatosReserva {
  estado: EstadoReserva;
  cliente: { nombre: string; apellido: string; email: string };
  servicio: string;
  profesional: string;
  fecha: string;
  hora: string;
  horaFin: string;
  inicio: string;
  fin: string;
  sala: string | null;
  /** Lo que el estudio pide tener en cuenta para este servicio. */
  indicaciones: string | null;
  venceEn: string;
  cancelableHasta: string;
}
