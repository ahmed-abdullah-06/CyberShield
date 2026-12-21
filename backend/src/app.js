// Express application factory. Keeping it a factory lets tests inject fake
// repositories and session stores without opening a real database.

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHealthRoutes } from './routes/health.routes.js';
import { createHealthController } from './controllers/health.controller.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import { createUserRoutes } from './routes/user.routes.js';
import { createAdminRoutes } from './routes/admin.routes.js';
import { createScanRoutes } from './routes/scan.routes.js';
import { createLearningRoutes } from './routes/learning.routes.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { ensureCsrfToken, csrfProtection } from './middleware/csrf.js';
import { createSessionMiddleware } from './config/session.js';
import { createAuthService } from './services/auth.service.js';
import { createScanService } from './services/scan-service.js';
import { createThreatIntelAdapter } from './services/threat-intel/index.js';
import { createThreatCheckRepository } from './repositories/threat-check.repository.js';
import { createLearningRepository } from './repositories/learning.repository.js';
import { createLearningService } from './services/learning.service.js';
import { createQuizRepository } from './repositories/quiz.repository.js';
import { createQuizService } from './services/quiz.service.js';
import { createQuizRoutes } from './routes/quiz.routes.js';
import { createDashboardRoutes } from './routes/dashboard.routes.js';
import * as defaultUserRepository from './repositories/user.repository.js';
import { createDashboardRepository } from './repositories/dashboard.repository.js';
import { createAchievementRepository } from './repositories/achievement.repository.js';
import { createAchievementService } from './services/achievement.service.js';
import { createDashboardService } from './services/dashboard.service.js';
import { notFound } from './middleware/not-found.js';
import { errorHandler } from './middleware/error-handler.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export function createApp({
  checkDatabase,
  userRepository = defaultUserRepository,
  authService = createAuthService({ userRepository }),
  sessionMiddleware = createSessionMiddleware(),
  findUserById = userRepository.findById,
  threatIntelAdapter = createThreatIntelAdapter(),
  threatCheckRepository = createThreatCheckRepository(),
  scanService = createScanService({ threatIntelAdapter, threatCheckRepository }),
  learningRepository = createLearningRepository(),
  learningService = createLearningService({ learningRepository }),
  quizRepository = createQuizRepository(),
  quizService = createQuizService({ quizRepository }),
  dashboardRepository = createDashboardRepository(),
  achievementRepository = createAchievementRepository(),
  achievementService = createAchievementService({ achievementRepository }),
  dashboardService = createDashboardService({ dashboardRepository, achievementService })
} = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Order matters: load the session first, then attach the CSRF token to that
  // session, then validate tokens on state-changing API requests.
  app.use(sessionMiddleware);
  app.use('/api', ensureCsrfToken);
  app.use('/api', csrfProtection);

  const authenticate = createAuthenticate({ findUserById });

  app.use('/api/health', createHealthRoutes(createHealthController({ checkDatabase })));
  app.use('/api/auth', createAuthRoutes({ authService, authenticate }));
  app.use('/api/users', createUserRoutes({ authenticate, userRepository }));
  app.use('/api/admin', createAdminRoutes({
    authenticate,
    userRepository,
    learningService,
    quizService,
    dashboardService
  }));
  app.use('/api/dashboard', createDashboardRoutes({ authenticate, dashboardService }));
  app.use('/api/scans', createScanRoutes({ authenticate, scanService }));
  app.use('/api', createQuizRoutes({ authenticate, quizService }));
  app.use('/api', createLearningRoutes({ authenticate, learningService }));

  // Same-origin frontend. Cookies are first-party, so no CORS layer is needed.
  const frontendDir = path.resolve(currentDir, '../../frontend');
  app.use(express.static(frontendDir, { index: 'index.html' }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
