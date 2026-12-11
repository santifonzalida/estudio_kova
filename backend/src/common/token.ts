import { createHash, randomBytes } from 'crypto';

/** Token aleatorio para enlaces (256 bits, apto para URL). */
export function generarToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Los tokens son aleatorios y largos: SHA-256 alcanza para guardarlos
 * (no hace falta bcrypt) y permite buscarlos por índice.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
