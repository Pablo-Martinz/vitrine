import { Router } from 'express';
import { createAddress, deleteAddress, listAddresses, updateAddress } from '../controllers/addressController.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../validators/auth.js';
import { addressSchema, addressUpdateSchema } from '../validators/commerce.js';

const router = Router();
router.use(authenticate);
router.get('/', listAddresses);
router.post('/', validate(addressSchema), createAddress);
router.patch('/:addressId', validate(addressUpdateSchema), updateAddress);
router.delete('/:addressId', deleteAddress);

export default router;