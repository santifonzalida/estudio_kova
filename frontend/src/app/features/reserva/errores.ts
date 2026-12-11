import { HttpErrorResponse } from '@angular/common/http';

/** Mensaje que manda el backend ({ message: string | string[] }), si es texto. */
export function mensajeDelServidor(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const msg = (error.error as { message?: unknown } | null)?.message;
  return typeof msg === 'string' ? msg : null;
}

/** Traduce un error de los endpoints públicos a un texto para la persona. */
export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0:
        return 'No se pudo conectar con el servidor. Revisá tu conexión y volvé a intentar.';
      case 400:
        return mensajeDelServidor(error) ?? 'Revisá los datos ingresados.';
      case 403:
        return 'No tenés permiso para hacer esto.';
      case 429:
        return 'Hiciste muchos intentos seguidos. Esperá un minuto y volvé a probar.';
      case 404:
      case 409:
      case 410:
        return mensajeDelServidor(error) ?? 'No se pudo completar la operación.';
    }
  }
  return 'Ocurrió un error inesperado. Intentá de nuevo en unos minutos.';
}

export function estadoHttp(error: unknown): number | null {
  return error instanceof HttpErrorResponse ? error.status : null;
}
