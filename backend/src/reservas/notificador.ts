import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Datos mínimos de una reserva para avisarle al cliente. */
export interface AvisoReserva {
  email: string;
  nombre: string;
  servicio: string;
  profesional: string;
  fecha: string;
  hora: string;
  horaFin: string;
}

/**
 * Canal por el que se le avisa al cliente. Hoy solo hay una implementación
 * que escribe los enlaces en el log (para desarrollo); el envío de correos
 * real se agrega después implementando esta misma interfaz.
 */
export abstract class Notificador {
  abstract reservaCreada(
    aviso: AvisoReserva & { venceEn: Date },
    tokens: { confirmacion: string; cancelacion: string },
  ): Promise<void>;

  abstract claseCancelada(avisos: AvisoReserva[]): Promise<void>;

  /** El estudio canceló un turno. */
  abstract turnoCancelado(aviso: AvisoReserva): Promise<void>;

  /**
   * La clase cambió de día u horario y la reserva suelta se canceló: la
   * persona puede volver a reservar en el horario nuevo o en otro.
   */
  abstract horarioCambiado(
    avisos: (AvisoReserva & { nuevaFecha: string; nuevaHora: string })[],
  ): Promise<void>;
}

@Injectable()
export class LogNotificador extends Notificador {
  private readonly logger = new Logger('Notificador');
  private readonly appUrl: string;

  constructor(config: ConfigService) {
    super();
    this.appUrl = config.get<string>('APP_URL', 'http://localhost:4200');
  }

  async reservaCreada(
    aviso: AvisoReserva & { venceEn: Date },
    tokens: { confirmacion: string; cancelacion: string },
  ): Promise<void> {
    this.logger.log(
      [
        `Reserva pendiente de ${aviso.nombre} <${aviso.email}>: ` +
          `${aviso.servicio} ${aviso.fecha} ${aviso.hora}–${aviso.horaFin} con ${aviso.profesional}` +
          ` (vence ${aviso.venceEn.toISOString()})`,
        `  Confirmar: ${this.appUrl}/reserva/confirmar?token=${tokens.confirmacion}`,
        `  Cancelar:  ${this.appUrl}/reserva/cancelar?token=${tokens.cancelacion}`,
      ].join('\n'),
    );
  }

  async turnoCancelado(a: AvisoReserva): Promise<void> {
    this.logger.log(
      `Aviso de turno cancelado a ${a.nombre} <${a.email}>: ${a.servicio} ${a.fecha} ${a.hora}`,
    );
  }

  async horarioCambiado(
    avisos: (AvisoReserva & { nuevaFecha: string; nuevaHora: string })[],
  ): Promise<void> {
    for (const a of avisos) {
      this.logger.log(
        `Aviso de cambio de horario a ${a.nombre} <${a.email}>: su reserva de ${a.servicio} ${a.fecha} ${a.hora} se canceló; la clase pasa al ${a.nuevaFecha} ${a.nuevaHora}. Puede volver a reservar.`,
      );
    }
  }

  async claseCancelada(avisos: AvisoReserva[]): Promise<void> {
    for (const a of avisos) {
      this.logger.log(
        `Aviso de clase cancelada a ${a.nombre} <${a.email}>: ${a.servicio} ${a.fecha} ${a.hora}`,
      );
    }
  }
}
