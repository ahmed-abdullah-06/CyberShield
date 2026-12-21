// Scan persistence. User ownership is part of every read query, and the
// scan + its indicators are written in one transaction.

import { getPool } from '../config/database.js';

const REPORT_COLUMNS = `
  scan_id, user_id, submitted_url, normalized_url, risk_score, classification,
  analysis_status, scheme, hostname, url_length, analysis_version, created_at
`;

export function createScanRepository({ pool = getPool() } = {}) {
  return {
    async createScan(data) {
      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        const scanResult = await client.query(
          `INSERT INTO url_scans (
             user_id, submitted_url, normalized_url, risk_score, classification,
             analysis_status, scheme, hostname, url_length, analysis_version
           ) VALUES ($1, $2, $3, $4, $5, 'completed', $6, $7, $8, $9)
           RETURNING scan_id, analysis_status, created_at`,
          [
            data.userId,
            data.submittedUrl,
            data.normalizedUrl,
            data.riskScore,
            data.classification,
            data.scheme,
            data.hostname,
            data.urlLength,
            data.analysisVersion
          ]
        );

        const scan = scanResult.rows[0];

        for (const item of data.indicators) {
          await client.query(
            `INSERT INTO scan_indicators (
               scan_id, indicator_type, title, description, severity, points, evidence
             ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              scan.scan_id,
              item.code,
              item.title,
              item.description,
              item.severity,
              item.points,
              item.evidence
            ]
          );
        }

        await client.query('COMMIT');
        return {
          scanId: scan.scan_id,
          analysisStatus: scan.analysis_status,
          createdAt: scan.created_at
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async listForUser(userId, { limit = 20, offset = 0 } = {}) {
      const { rows } = await pool.query(
        `SELECT scan_id, submitted_url, risk_score, classification, hostname,
                url_length, analysis_status, created_at,
                COUNT(*) OVER() AS total_count
         FROM url_scans
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      return {
        scans: rows.map((row) => ({
          scanId: row.scan_id,
          submittedUrl: row.submitted_url,
          riskScore: row.risk_score,
          classification: row.classification,
          hostname: row.hostname,
          urlLength: row.url_length,
          analysisStatus: row.analysis_status,
          createdAt: row.created_at
        })),
        total: Number(rows[0]?.total_count || 0)
      };
    },

    async findByIdForUser(scanId, userId) {
      const { rows } = await pool.query(
        `SELECT ${REPORT_COLUMNS} FROM url_scans
         WHERE scan_id = $1 AND user_id = $2`,
        [scanId, userId]
      );
      return rows[0] || null;
    },

    async listIndicators(scanId) {
      const { rows } = await pool.query(
        `SELECT indicator_type, title, description, severity, points, evidence
         FROM scan_indicators
         WHERE scan_id = $1
         ORDER BY points DESC, detected_at ASC`,
        [scanId]
      );

      return rows.map((row) => ({
        code: row.indicator_type,
        title: row.title,
        description: row.description,
        severity: row.severity,
        points: row.points,
        evidence: row.evidence
      }));
    }
  };
}
