// Health check reports both application status and database reachability.
// A database failure degrades to 503; it never throws to the error handler.

import { sendSuccess, sendError } from '../utils/api-response.js';
import { checkDatabase as defaultCheckDatabase, getPool } from '../config/database.js';

export function createHealthController({ checkDatabase } = {}) {
  const checkDb = checkDatabase || (() => defaultCheckDatabase(getPool()));

  return async function getHealth(req, res) {
    const startedAt = Date.now();

    try {
      const connected = await checkDb();
      if (!connected) {
        return sendError(res, {
          status: 503,
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database connection unavailable',
          details: { status: 'degraded', database: 'unavailable', responseMs: Date.now() - startedAt }
        });
      }

      return sendSuccess(res, {
        message: 'Service healthy',
        data: {
          status: 'ok',
          database: 'connected',
          uptimeSeconds: Math.round(process.uptime()),
          responseMs: Date.now() - startedAt,
          timestamp: new Date().toISOString()
        }
      });
    } catch {
      return sendError(res, {
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection unavailable',
        details: { status: 'degraded', database: 'unavailable' }
      });
    }
  };
}
