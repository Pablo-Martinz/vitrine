import { Router } from 'express';
import {
  adjustStock, createCoupon, createProduct, dashboard, listAdminProducts,
  listAdminReviews, listCoupons, listPayments, listUsers, moderateReview,
  updateBrand, updateCategory, updateCoupon, updateProduct, updateUser,
  createBrand, createCategory,
} from '../controllers/adminController.js';
import { updateOrderStatus } from '../controllers/orderController.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../validators/auth.js';
import {
  adminProductSchema, adminProductUpdateSchema, couponAdminSchema,
  brandAdminSchema, brandUpdateSchema, categoryAdminSchema, categoryUpdateSchema,
  couponStatusSchema, orderStatusSchema, reviewModerationSchema, stockAdjustmentSchema, userAdminSchema,
} from '../validators/commerce.js';

const router = Router();
router.use(authenticate, authorize('admin'));
router.get('/dashboard', dashboard);
router.get('/products', listAdminProducts);
router.post('/products', validate(adminProductSchema), createProduct);
router.patch('/products/:productId', validate(adminProductUpdateSchema), updateProduct);
router.delete('/products/:productId', (request, response, next) => {
  request.validatedBody = { ativo: false };
  return updateProduct(request, response, next);
});
router.patch('/stock/:variationId', validate(stockAdjustmentSchema), adjustStock);
router.patch('/orders/:orderId/status', validate(orderStatusSchema), updateOrderStatus);
router.get('/users', listUsers);
router.patch('/users/:userId', validate(userAdminSchema), updateUser);
router.get('/coupons', listCoupons);
router.post('/coupons', validate(couponAdminSchema), createCoupon);
router.patch('/coupons/:couponId', validate(couponStatusSchema), updateCoupon);
router.get('/payments', listPayments);
router.get('/reviews', listAdminReviews);
router.patch('/reviews/:reviewId', validate(reviewModerationSchema), moderateReview);
router.post('/categories', validate(categoryAdminSchema), createCategory);
router.patch('/categories/:categoryId', validate(categoryUpdateSchema), updateCategory);
router.post('/brands', validate(brandAdminSchema), createBrand);
router.patch('/brands/:brandId', validate(brandUpdateSchema), updateBrand);

export default router;