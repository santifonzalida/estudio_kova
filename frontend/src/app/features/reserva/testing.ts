import { DatosReserva } from './reserva.models';

/** Reserva de ejemplo para los tests de las páginas del correo. */
export const DATOS: DatosReserva = {
  estado: 'CONFIRMADA',
  cliente: { nombre: 'Sofía', apellido: 'Pérez', email: 'sofia@mail.com' },
  servicio: 'Clase de Pilates',
  profesional: 'Lucía Ferreyra',
  fecha: '2026-12-01',
  hora: '11:00',
  horaFin: '11:50',
  inicio: '2026-12-01T14:00:00.000Z',
  fin: '2026-12-01T14:50:00.000Z',
  sala: null,
  indicaciones: 'Traé medias antideslizantes.',
  venceEn: '2026-11-30T23:00:00.000Z',
  cancelableHasta: '2026-12-01T11:00:00.000Z',
};
