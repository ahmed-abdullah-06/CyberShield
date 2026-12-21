import { sendSuccess } from '../utils/api-response.js';
import { validateScanInput, validatePagination } from '../validators/scan.validators.js';

export function createScanController({ scanService }) {
  return {
    async create(req, res) {
      const input = validateScanInput(req.body);
      const report = await scanService.analyzeAndSave({ userId: req.user.id, url: input.url });
      return sendSuccess(res, {
        status: 201,
        message: 'URL analysis saved',
        data: { report }
      });
    },

    async list(req, res) {
      const { limit, offset } = validatePagination(req.query);
      const result = await scanService.list({ userId: req.user.id, limit, offset });
      return sendSuccess(res, {
        message: 'Scan history retrieved',
        data: { ...result, pagination: { limit, offset } }
      });
    },

    async getReport(req, res) {
      const report = await scanService.getReport({ userId: req.user.id, scanId: req.params.scanId });
      return sendSuccess(res, {
        message: 'Scan report retrieved',
        data: { report }
      });
    }
  };
}
