import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getProfile, login, logout, register, requestPasswordReset, resetPassword, updateProfile } from '../controllers/authController.js';
import { authenticate } from '../middlewares/auth.js';
import { forgotPasswordSchema, loginSchema, profileSchema, registerSchema, resetPasswordSchema, validate } from '../validators/auth.js';

const router = Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
});
const recoveryRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false });

router.post('/register', authRateLimit, validate(registerSchema), register);
router.post('/login', authRateLimit, validate(loginSchema), login);
router.post('/forgot-password', recoveryRateLimit, validate(forgotPasswordSchema), requestPasswordReset);
router.post('/reset-password', recoveryRateLimit, validate(resetPasswordSchema), resetPassword);
router.post('/logout', logout);
router.get('/me', authenticate, getProfile);
router.patch('/me', authenticate, validate(profileSchema), updateProfile);

export default router;