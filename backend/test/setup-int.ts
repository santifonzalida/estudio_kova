import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AvisoReserva, Notificador } from '../src/reservas/notificador';

/** Guarda lo que se "envía" para poder usar los tokens en las pruebas. */
export class NotificadorFalso extends Notificador {
  creadas: {
    aviso: AvisoReserva & { venceEn: Date };
    tokens: { confirmacion: string; cancelacion: string };
  }[] = [];
  canceladas: AvisoReserva[][] = [];
  turnosCancelados: AvisoReserva[] = [];
  horariosCambiados: (AvisoReserva & {
    nuevaFecha: string;
    nuevaHora: string;
  })[] = [];

  async reservaCreada(
    aviso: AvisoReserva & { venceEn: Date },
    tokens: { confirmacion: string; cancelacion: string },
  ) {
    this.creadas.push({ aviso, tokens });
  }

  async claseCancelada(avisos: AvisoReserva[]) {
    this.canceladas.push(avisos);
  }

  async turnoCancelado(aviso: AvisoReserva) {
    this.turnosCancelados.push(aviso);
  }

  async horarioCambiado(
    avisos: (AvisoReserva & { nuevaFecha: string; nuevaHora: string })[],
  ) {
    this.horariosCambiados.push(...avisos);
  }

  ultimo() {
    return this.creadas[this.creadas.length - 1];
  }

  reset() {
    this.creadas = [];
    this.canceladas = [];
    this.turnosCancelados = [];
    this.horariosCambiados = [];
  }
}

/**
 * Levanta la app completa contra la base de PRUEBA (por defecto
 * estudio_kova_test). Corre las migraciones al iniciar.
 */
export async function crearAppDePrueba(): Promise<{
  app: INestApplication;
  ds: DataSource;
  notificador: NotificadorFalso;
}> {
  process.env.DB_NAME = process.env.TEST_DB_NAME ?? 'estudio_kova_test';
  if (!process.env.DB_NAME.endsWith('_test')) {
    throw new Error(
      'Las pruebas de integración solo corren contra una base *_test',
    );
  }
  process.env.JWT_ACCESS_SECRET ??= 'secreto-de-prueba';

  const notificador = new NotificadorFalso();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Notificador)
    .useValue(notificador)
    .compile();
  const app = moduleRef.createNestApplication({ logger: ['error'] });
  // Igual que main.ts, para las pruebas que hacen requests HTTP.
  app.use(cookieParser());
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, ds: app.get(DataSource), notificador };
}

/** Vacía las tablas del dominio (no toca usuarios, roles ni los planes). */
export async function limpiar(ds: DataSource): Promise<void> {
  await ds.query(
    `TRUNCATE reservas, cuotas, inscripciones, clientes, clases, series_clase, profesional_servicios,
     profesionales, servicios, categorias RESTART IDENTITY CASCADE`,
  );
  // Los planes son fijos (los crea una migración): solo se borran los precios.
  await ds.query(
    `UPDATE planes_pilates SET precio_efectivo = NULL, precio_transferencia = NULL`,
  );
}
