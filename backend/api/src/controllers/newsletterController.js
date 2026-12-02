import { requireDatabase } from '../database/pool.js';

export async function subscribe(request, response, next) {
  try {
    await requireDatabase().query(
      `INSERT INTO assinantes_newsletter (email) VALUES ($1)
       ON CONFLICT DO NOTHING`,
      [request.validatedBody.email],
    );
    return response.status(202).json({ message: 'Cadastro recebido.' });
  } catch (error) { return next(error); }
}