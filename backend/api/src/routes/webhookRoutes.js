import { Router } from 'express';
import { mercadoPagoWebhook } from '../controllers/paymentWebhookController.js';

const router = Router();
router.post('/mercadopago', mercadoPagoWebhook);

export default router;