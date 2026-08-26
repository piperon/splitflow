import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

dotenv.config();

let dbPath = process.env.DB_PATH || path.join(process.cwd(), 'data', 'splitflow.db');

// If running natively on host outside Docker container and /app doesn't exist, fallback to local ./data folder
if (dbPath.startsWith('/app/') && !fs.existsSync('/app')) {
  dbPath = path.join(process.cwd(), 'data', 'splitflow.db');
}

const NODE_ENV = process.env.NODE_ENV || 'development';

// Secretos por defecto históricos que NUNCA deben usarse: son públicos.
const INSECURE_JWT_SECRETS = new Set([
  'splitflow_default_dev_secret_change_in_production',
  'default_jwt_secret_change_in_production',
]);

/**
 * Resuelve el secreto JWT de forma segura por defecto:
 * - Si se provee uno fuerte (>= 32 chars y no está en la lista de inseguros), se usa.
 * - En producción, la ausencia o debilidad del secreto ABORTA el arranque.
 * - En desarrollo, se genera un secreto efímero (las sesiones se invalidan al reiniciar).
 */
function resolveJwtSecret(): string {
  const provided = process.env.JWT_SECRET;
  const isStrong = !!provided && provided.length >= 32 && !INSECURE_JWT_SECRETS.has(provided);

  if (isStrong) return provided!;

  if (NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET no está configurado o es inseguro. Defina la variable de entorno JWT_SECRET ' +
      'con un valor aleatorio de al menos 32 caracteres antes de iniciar en producción. ' +
      'Ej: openssl rand -hex 32'
    );
  }

  console.warn(
    '⚠️  JWT_SECRET no definido o débil. Generando un secreto EFÍMERO solo para desarrollo. ' +
    'Las sesiones se invalidarán en cada reinicio. Defina JWT_SECRET para persistirlas.'
  );
  return crypto.randomBytes(48).toString('hex');
}

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 3002,
  JWT_SECRET: resolveJwtSecret(),
  DB_PATH: dbPath,
  NODE_ENV,
  // Contraseña inicial del admin sembrado. Si no se define, se genera una aleatoria.
  ADMIN_INITIAL_PASSWORD: process.env.ADMIN_INITIAL_PASSWORD || '',
  // Marca la cookie de sesión como `secure` (solo se envía por HTTPS).
  // Debe ser false cuando se sirve por HTTP plano (ej. NAS en LAN sin TLS),
  // de lo contrario el navegador descarta la cookie y la sesión no persiste.
  // Poner en 'true' solo si la app está detrás de HTTPS.
  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true',
};
