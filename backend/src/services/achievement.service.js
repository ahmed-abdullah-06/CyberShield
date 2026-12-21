import { createAchievementRepository } from '../repositories/achievement.repository.js';

export function createAchievementService({
  achievementRepository = createAchievementRepository()
} = {}) {
  return {
    awardEligible({ userId }) {
      return achievementRepository.awardEligibleForUser(userId);
    }
  };
}
