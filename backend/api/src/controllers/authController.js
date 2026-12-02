import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { createHash, randomBytes } from 'node:crypto';
import { requireDatabase } from '../database/pool.js';
import { clearSession, issueSession, requireJwtConfiguration } from '../middlewares/auth.js';

function publicUser(user) {
  return {
    id: user.id_usuario,
    nome: user.nome,
    sobrenome: user.sobrenome,
    email: user.email,
    telefone: user.telefone,
    tipo: user.tipo,
  };
}

export async function register(request, response, next) {
  try {
    requireJwtConfiguration();
    const database = requireDatabase();
    const { nome, sobrenome, email, telefone, password } = request.validatedBody;
    const senhaHash = await bcrypt.hash(password, 12);
    const { rows } = await database.query(
      `INSERT INTO usuarios (nome, sobrenome, email, telefone, senha_hash)
       VALUES ($1, $2, $3, $4, $5)
      RETURNING id_usuario, nome, sobrenome, email, telefone, tipo, senha_alterada_em`,
      [nome, sobrenome || null, email, telefone || null, senhaHash],
    );
    issueSession(response, rows[0]);
    return response.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) {
    if (error.code === '23505') return next(Object.assign(new Error('Este e-mail já possui cadastro.'), { status: 409 }));
    return next(error);
  }
}

export async function login(request, response, next) {
  try {
    requireJwtConfiguration();
    const database = requireDatabase();
    const { email, password } = request.validatedBody;
    const { rows } = await database.query(
      `SELECT id_usuario, nome, sobrenome, email, telefone, tipo, senha_hash, senha_alterada_em
       FROM usuarios WHERE LOWER(email) = $1 AND ativo = TRUE LIMIT 1`,
      [email],
    );
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].senha_hash))) {
      return next(Object.assign(new Error('E-mail ou senha inválidos.'), { status: 401 }));
    }
    issueSession(response, rows[0]);
    return response.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export function logout(_request, response) {
  clearSession(response);
  return response.status(204).end();
}

export async function getProfile(request, response, next) {
  try {
    const database = requireDatabase();
    const { rows } = await database.query(
      `SELECT id_usuario, nome, sobrenome, email, telefone, tipo, criado_em
       FROM usuarios WHERE id_usuario = $1`,
      [request.user.id_usuario],
    );
    return response.json({ user: { ...publicUser(rows[0]), criadoEm: rows[0].criado_em } });
  } catch (error) {
    return next(error);
  }
}

export async function updateProfile(request, response, next) {
  try {
    const database = requireDatabase();
    const { nome, sobrenome, telefone } = request.validatedBody;
    const { rows } = await database.query(
      `UPDATE usuarios SET
         nome = COALESCE($2, nome),
         sobrenome = COALESCE($3, sobrenome),
         telefone = COALESCE($4, telefone)
       WHERE id_usuario = $1 AND ativo = TRUE
       RETURNING id_usuario, nome, sobrenome, email, telefone, tipo`,
      [request.user.id_usuario, nome ?? null, sobrenome ?? null, telefone ?? null],
    );
    return response.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
}

export async function requestPasswordReset(request, response, next) {
  try {
    const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !EMAIL_FROM) {
      return response.status(503).json({ error: 'Recuperação temporariamente indisponível. Configure o serviço SMTP.' });
    }
    const database = requireDatabase();
    const { rows } = await database.query('SELECT id_usuario,email,nome FROM usuarios WHERE LOWER(email) = $1 AND ativo = TRUE LIMIT 1', [request.validatedBody.email]);
    if (!rows[0]) return response.status(202).json({ message: 'Se a conta existir, enviaremos instruções para o e-mail informado.' });

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await database.query(
      `INSERT INTO recuperacoes_senha (id_usuario,token_hash,expira_em)
       VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '30 minutes')`,
      [rows[0].id_usuario, tokenHash],
    );
    const origin = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
    const resetUrl = `${origin}/senha/redefinir?token=${encodeURIComponent(token)}`;
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    });
    await transporter.sendMail({
      from: EMAIL_FROM,
      to: rows[0].email,
      subject: 'Redefina sua senha da Vitrine',
      text: `Olá, ${rows[0].nome}. Use este link nos próximos 30 minutos para redefinir sua senha: ${resetUrl}`,
    });
    return response.status(202).json({ message: 'Se a conta existir, enviaremos instruções para o e-mail informado.' });
  } catch (error) { return next(error); }
}

export async function resetPassword(request, response, next) {
  const database = requireDatabase();
  const client = await database.connect();
  try {
    const tokenHash = createHash('sha256').update(request.validatedBody.token).digest('hex');
    await client.query('BEGIN');
    const recovery = await client.query(
      `SELECT id_recuperacao,id_usuario FROM recuperacoes_senha
       WHERE token_hash = $1 AND utilizado_em IS NULL AND expira_em > CURRENT_TIMESTAMP
       FOR UPDATE`,
      [tokenHash],
    );
    if (!recovery.rows[0]) {
      await client.query('ROLLBACK');
      return response.status(400).json({ error: 'Link inválido ou expirado. Solicite uma nova recuperação.' });
    }
    const passwordHash = await bcrypt.hash(request.validatedBody.password, 12);
    await client.query(
      'UPDATE usuarios SET senha_hash = $2, senha_alterada_em = CURRENT_TIMESTAMP WHERE id_usuario = $1',
      [recovery.rows[0].id_usuario, passwordHash],
    );
    await client.query('UPDATE recuperacoes_senha SET utilizado_em = CURRENT_TIMESTAMP WHERE id_recuperacao = $1', [recovery.rows[0].id_recuperacao]);
    await client.query('UPDATE recuperacoes_senha SET utilizado_em = CURRENT_TIMESTAMP WHERE id_usuario = $1 AND utilizado_em IS NULL', [recovery.rows[0].id_usuario]);
    await client.query('COMMIT');
    return response.json({ message: 'Senha redefinida. Entre novamente com a nova senha.' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally { client.release(); }
}