import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { demoBrands, demoCategories, demoProducts, filterDemoProducts } from './catalog.js';
import { pool } from './database/pool.js';
import authRoutes from './routes/authRoutes.js';
import addressRoutes from './routes/addressRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import favoriteRoutes from './routes/favoriteRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import { createProductReview, listProductReviews } from './controllers/reviewController.js';
import { authenticate } from './middlewares/auth.js';
import { reviewSchema } from './validators/commerce.js';
import { validate } from './validators/auth.js';
import webhookRoutes from './routes/webhookRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import newsletterRoutes from './routes/newsletterRoutes.js';
import { findProductBySlug, listProducts } from './models/productModel.js';

const app = express();
const port = Number(process.env.PORT || 3001);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    const allowed = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',').map(value => value.trim());
    if (!origin || allowed.includes(origin)) return callback(null, true);
    return callback(Object.assign(new Error('Origem não autorizada.'), { status: 403 }));
  },
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/newsletter', newsletterRoutes);

app.get('/api/health', async (_request, response) => {
  if (!pool) return response.json({ status: 'ok', database: 'demo' });
  try {
    await pool.query('SELECT 1');
    return response.json({ status: 'ok', database: 'postgres' });
  } catch {
    return response.status(503).json({ status: 'error', database: 'offline' });
  }
});

app.get('/api/categories', async (_request, response, next) => {
  if (!pool) return response.json(demoCategories);
  try {
    const { rows } = await pool.query('SELECT id_categoria AS id,nome AS name,slug FROM categorias WHERE ativa = TRUE ORDER BY nome');
    return response.json(rows);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/brands', async (_request, response, next) => {
  if (!pool) return response.json(demoBrands);
  try {
    const { rows } = await pool.query('SELECT id_marca AS id, nome AS name FROM marcas ORDER BY nome');
    return response.json(rows);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/products/:slug/reviews', listProductReviews);
app.post('/api/products/:slug/reviews', authenticate, validate(reviewSchema), createProductReview);

app.get('/api/products/:slug', async (request, response, next) => {
  if (!pool) {
    const product = demoProducts.find(item => item.slug === request.params.slug);
    return product ? response.json(product) : response.status(404).json({ error: 'Produto não encontrado.' });
  }
  try {
    const product = await findProductBySlug(pool, request.params.slug);
    if (!product) return response.status(404).json({ error: 'Produto não encontrado.' });
    return response.json(product);
  } catch (error) {
    return next(error);
  }
});

app.get('/api/products', async (request, response, next) => {
  const { q = '', category, brand, offers, sort = 'featured' } = request.query;
  const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(request.query.limit, 10) || 24));
  const minPrice = request.query.minPrice === undefined ? undefined : Number(request.query.minPrice);
  const maxPrice = request.query.maxPrice === undefined ? undefined : Number(request.query.maxPrice);
  if (String(q).length > 100 || (minPrice !== undefined && !Number.isFinite(minPrice)) || (maxPrice !== undefined && !Number.isFinite(maxPrice))) {
    return response.status(400).json({ error: 'Parâmetros de busca inválidos.' });
  }
  if (!pool) {
    const filtered = filterDemoProducts({ search: q, category, brand, minPrice, maxPrice, offers: offers === 'true', sort });
    return response.json({ items: filtered.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit) } });
  }

  try {
    return response.json(await listProducts(pool, {
      search: String(q), category, brand, minPrice, maxPrice,
      offers: offers === 'true', sort, page, limit,
    }));
  } catch (error) {
    return next(error);
  }
});

app.use((error, request, response, _next) => {
  console.error('ERRO NA API:');
  console.error('Rota:', request.method, request.originalUrl);
  console.error('Mensagem:', error.message);
  console.error('Stack:', error.stack);

  return response.status(error.status || 500).json({
    error: error.status && error.status < 500
      ? error.message
      : 'Erro interno do servidor.',
  });
});

const server = app.listen(port, () => {
  console.log(`Vitrine API disponível em http://localhost:${port} (${pool ? 'PostgreSQL' : 'modo demonstração'})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => {
    await pool?.end();
    process.exit(0);
  }));
}