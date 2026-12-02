import { Router } from 'express';
import { checkout, getOrder, listOrders } from '../controllers/orderController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../validators/auth.js';
import { checkoutSchema } from '../validators/commerce.js';

const router = Router();
router.use(authenticate);
router.post('/checkout', validate(checkoutSchema), checkout);
router.get('/', listOrders);
router.get('/:orderId', getOrder);

export default router;