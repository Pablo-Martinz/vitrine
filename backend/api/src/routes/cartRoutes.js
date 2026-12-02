import { Router } from 'express';
import { addCartItem, getCart, removeCartItem, updateCartItem } from '../controllers/cartController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../validators/auth.js';
import { addCartItemSchema, quantitySchema } from '../validators/commerce.js';

const router = Router();
router.use(authenticate);
router.get('/', getCart);
router.post('/items', validate(addCartItemSchema), addCartItem);
router.patch('/items/:variationId', validate(quantitySchema), updateCartItem);
router.delete('/items/:variationId', removeCartItem);

export default router;