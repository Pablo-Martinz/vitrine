import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { subscribe } from '../controllers/newsletterController.js';
import { validate } from '../validators/auth.js';
import { newsletterSchema } from '../validators/commerce.js';

const router = Router();
router.post('/', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false }), validate(newsletterSchema), subscribe);

export default router;