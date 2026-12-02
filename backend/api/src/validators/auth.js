import { z } from 'zod';

const name = z.string().trim().min(2).max(120);
const email = z.string().trim().email().max(150).transform(value => value.toLowerCase());

export const registerSchema = z.object({
  nome: name,
  sobrenome: z.string().trim().max(120).optional().default(''),
  email,
  telefone: z.string().trim().max(20).optional().default(''),
  password: z.string().min(10).max(128)
    .regex(/[a-z]/, 'A senha deve conter uma letra minúscula.')
    .regex(/[A-Z]/, 'A senha deve conter uma letra maiúscula.')
    .regex(/[0-9]/, 'A senha deve conter um número.'),
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

export const profileSchema = z.object({
  nome: name.optional(),
  sobrenome: z.string().trim().max(120).optional(),
  telefone: z.string().trim().max(20).optional(),
}).refine(value => Object.keys(value).length > 0);

export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  password: registerSchema.shape.password,
});

export function validate(schema) {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      const error = new Error('Dados inválidos.');
      error.status = 400;
      error.details = result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }));
      return next(error);
    }
    request.validatedBody = result.data;
    return next();
  };
}