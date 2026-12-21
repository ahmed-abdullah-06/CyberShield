import { sendSuccess } from '../utils/api-response.js';

export function createDashboardController({ dashboardService }) {
  return {
    async summary(req, res) {
      const summary = await dashboardService.getUserSummary({ userId: req.user.id });
      return sendSuccess(res, { message: 'Dashboard summary retrieved', data: { summary } });
    },

    async activity(req, res) {
      const activity = await dashboardService.getUserActivity({ userId: req.user.id });
      return sendSuccess(res, { message: 'Dashboard activity retrieved', data: { activity } });
    },

    async adminDashboard(req, res) {
      const dashboard = await dashboardService.getAdminDashboard();
      return sendSuccess(res, { message: 'Administrator dashboard retrieved', data: { dashboard } });
    },

    async adminAnalytics(req, res) {
      const analytics = await dashboardService.getAdminAnalytics();
      return sendSuccess(res, { message: 'Administrator analytics retrieved', data: { analytics } });
    }
  };
}
