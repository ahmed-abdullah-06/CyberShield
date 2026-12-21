import { sendSuccess } from '../utils/api-response.js';
import { AppError } from '../utils/app-error.js';
import { validateProfileUpdate } from '../validators/user.validators.js';

export function createUserController({ userRepository }) {
  return {
    async getProfile(req, res) {
      const user = await userRepository.findById(req.user.id);
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      return sendSuccess(res, { message: 'Profile retrieved', data: { user } });
    },

    async updateProfile(req, res) {
      const input = validateProfileUpdate(req.body);
      try {
        const user = await userRepository.updateProfile(req.user.id, input);
        return sendSuccess(res, { message: 'Profile updated', data: { user } });
      } catch (error) {
        if (error.code === '23505') {
          throw new AppError('That email address is already in use', 409, 'EMAIL_IN_USE');
        }
        throw error;
      }
    },

    async getUserById(req, res) {
      const user = await userRepository.findById(req.params.userId);
      if (!user) {
        throw new AppError('User not found', 404, 'USER_NOT_FOUND');
      }
      return sendSuccess(res, { message: 'User retrieved', data: { user } });
    }
  };
}
