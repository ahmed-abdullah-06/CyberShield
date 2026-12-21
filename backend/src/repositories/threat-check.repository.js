import { getPool } from '../config/database.js';
import { AppError } from '../utils/app-error.js';

export function createThreatCheckRepository({ pool = getPool() } = {}) {
  return {
    async insertForScan(data) {
      const { rows } = await pool.query(
        `INSERT INTO threat_checks (
           scan_id, provider, result, summary, lookup_url_redacted,
           duration_ms, source_reference, error_message
         )
         SELECT s.scan_id, $3, $4, $5, $6, $7, $8, $9
         FROM url_scans s
         WHERE s.scan_id = $1 AND s.user_id = $2
         RETURNING check_id, provider, result, summary, duration_ms, checked_at`,
        [
          data.scanId,
          data.userId,
          data.provider,
          data.status,
          data.summary,
          data.lookupUrlRedacted,
          data.durationMs,
          data.sourceReference,
          data.errorMessage
        ]
      );

      if (!rows[0]) {
        throw new AppError('Threat check could not be saved for this scan', 404, 'THREAT_CHECK_NOT_SAVED');
      }
      return rows[0];
    },

    async listForScanForUser(scanId, userId) {
      const { rows } = await pool.query(
        `SELECT tc.check_id, tc.provider, tc.result, tc.summary,
                tc.duration_ms, tc.checked_at
         FROM threat_checks tc
         JOIN url_scans s ON s.scan_id = tc.scan_id
         WHERE tc.scan_id = $1 AND s.user_id = $2
         ORDER BY tc.checked_at DESC, tc.check_id DESC`,
        [scanId, userId]
      );
      return rows;
    }
  };
}
