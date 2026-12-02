import { Router } from 'express';
import { validateCoupon } from '../controllers/couponController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../validators/auth.js';
import { couponSchema } from '../validators/commerce.js';

const router = Router();
router.post('/validate', authenticate, validate(couponSchema), validateCoupon);

export default router;