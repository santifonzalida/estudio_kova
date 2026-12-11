import { HttpErrorResponse } from '@angular/common/http';

/** Traduce errores HTTP de auth a un mensaje para mostrar en el formulario. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0:
        return 'No se pudo conectar con el servidor.';
      case 401:
        return 'Email o contraseña incorrectos.';
      case 429:
        return 'Demasiados intentos. Esperá un minuto y volvé a probar.';
    }
  }
  return 'Ocurrió un error inesperado. Intentá de nuevo.';
}

/** Solo rutas internas, para evitar redirecciones a otros sitios. Por defecto, el panel. */
export function safeReturnUrl(url: string | null): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : '/admin';
}
