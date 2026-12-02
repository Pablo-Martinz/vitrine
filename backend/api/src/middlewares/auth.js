import jwt from 'jsonwebtoken';
import { requireDatabase } from '../database/pool.js';

const tokenCookie = 'vitrine_token';

function jwtSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    const error = new Error('Autenticação indisponível: configure um JWT_SECRET com pelo menos 32 caracteres.');
    error.status = 503;
    throw error;
  }
  return process.env.JWT_SECRET;
}

export function issueSession(response, user) {
  const secret = jwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '2h';
  const passwordChangedAt = user.senha_alterada_em?.toISOString() || null;
  const token = jwt.sign({ role: user.tipo, passwordChangedAt }, secret, { subject: String(user.id_usuario), expiresIn, issuer: 'vitrine-api', audience: 'vitrine-web' });
  response.cookie(tokenCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
    maxAge: 2 * 60 * 60 * 1000,
  });
}

export function clearSession(response) {
  response.clearCookie(tokenCookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api' });
}

export async function authenticate(request, _response, next) {
  try {
    const token = request.cookies?.[tokenCookie] || request.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return next(Object.assign(new Error('Autenticação necessária.'), { status: 401 }));
    const claims = jwt.verify(token, jwtSecret(), { issuer: 'vitrine-api', audience: 'vitrine-web' });
    const database = requireDatabase();
    const { rows } = await database.query(
      `SELECT id_usuario, nome, sobrenome, email, telefone, tipo, senha_alterada_em
       FROM usuarios WHERE id_usuario = $1 AND ativo = TRUE`,
      [claims.sub],
    );
    if (!rows[0]) return next(Object.assign(new Error('Sessão inválida.'), { status: 401 }));
    const currentPasswordChangedAt = rows[0].senha_alterada_em?.toISOString() || null;
    if ((claims.passwordChangedAt || null) !== currentPasswordChangedAt) {
      return next(Object.assign(new Error('A senha foi alterada. Entre novamente.'), { status: 401 }));
    }
    request.user = rows[0];
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(Object.assign(new Error('Sessão inválida ou expirada.'), { status: 401 }));
    }
    return next(error);
  }
}

export function authorize(...roles) {
  return (request, _response, next) => {
    if (!request.user || !roles.includes(request.user.tipo)) {
      return next(Object.assign(new Error('Você não tem permissão para esta operação.'), { status: 403 }));
    }
    return next();
  };
}

export function requireJwtConfiguration() {
  jwtSecret();
}