import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { validateStatusUpdate } from '../validators/user.validators.js';

export function createAdminController({ userRepository }) {
  return {
    async listUsers(req, res) {
      const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
      const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
      const users = await userRepository.list({ limit, offset });

      // No password hashes and no private URL contents are exposed here.
      return sendSuccess(res, {
        message: 'Users retrieved',
        data: { users, pagination: { limit, offset } }
      });
    },

    async setStatus(req, res) {
      const { is_active } = validateStatusUpdate(req.body);

      if (String(req.params.userId) === String(req.user.id)) {
        throw new AppError('You cannot change your own account status', 400, 'SELF_STATUS_CHANGE');
      }

      const user = await userRepository.setActive(req.params.userId, is_active);
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }

      return sendSuccess(res, {
        message: 'Account status updated',
        data: {
          user: {
            user_id: user.user_id,
            name: user.name,
            email: user.email,
            is_active: user.is_active
          }
        }
      });
    }
  };
}
