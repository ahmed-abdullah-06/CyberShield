// Authentication business logic, independent of Express.
// Password hashes never leave this service.

import bcrypt from 'bcrypt';
import { AppError } from '../utils/app-error.js';
import * as defaultUserRepository from '../repositories/user.repository.js';

const SALT_ROUNDS = 12;

export function createAuthService({
  userRepository = defaultUserRepository,
  hashPassword = (plain) => bcrypt.hash(plain, SALT_ROUNDS),
  comparePassword = (plain, hash) => bcrypt.compare(plain, hash)
} = {}) {
  return {
    async register({ name, email, password }) {
      const normalisedEmail = email.trim().toLowerCase();
      const existing = await userRepository.findByEmailWithHash(normalisedEmail);
      if (existing) {
        throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
      }

      const passwordHash = await hashPassword(password);

      let created;
      try {
        created = await userRepository.create({
          name: name.trim(),
          email: normalisedEmail,
          passwordHash,
          roleName: 'user'
        });
      } catch (error) {
        // The pre-check above catches normal duplicates; this catches a race
        // where two registrations with the same email arrive together.
        if (error.code === '23505') {
          throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
        }
        throw error;
      }

      if (!created) {
        throw new AppError('Could not create the account', 500, 'ACCOUNT_CREATE_FAILED');
      }
      return created;
    },

    async login({ email, password }) {
      const normalisedEmail = email.trim().toLowerCase();
      const user = await userRepository.findByEmailWithHash(normalisedEmail);

      if (!user || !(await comparePassword(password, user.password_hash))) {
        // One message for both cases so accounts cannot be enumerated.
        throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
      }

      if (!user.is_active) {
        throw new AppError('This account is suspended', 403, 'ACCOUNT_SUSPENDED');
      }

      const { password_hash, ...safeUser } = user;
      return safeUser;
    }
  };
}
