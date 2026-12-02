import { z } from 'zod';

const postalCode = z.string().trim().regex(/^\d{5}-?\d{3}$/, 'Informe um CEP válido.');
const stateCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Informe uma UF válida.');

export const addressSchema = z.object({
  nome_destinatario: z.string().trim().min(2).max(150),
  cep: postalCode,
  rua: z.string().trim().min(2).max(150),
  numero: z.string().trim().max(20).optional().default(''),
  complemento: z.string().trim().max(100).optional().default(''),
  bairro: z.string().trim().max(100).optional().default(''),
  cidade: z.string().trim().min(2).max(100),
  estado: stateCode,
  pais: z.string().trim().min(2).max(60).optional().default('Brasil'),
  principal: z.boolean().optional().default(false),
});

export const addressUpdateSchema = addressSchema.partial().refine(value => Object.keys(value).length > 0);

export const addCartItemSchema = z.object({
  id_variacao: z.coerce.number().int().positive(),
  quantidade: z.coerce.number().int().min(1).max(50).default(1),
});

export const quantitySchema = z.object({
  quantidade: z.coerce.number().int().min(0).max(50),
});

export const checkoutSchema = z.object({
  id_endereco: z.coerce.number().int().positive(),
  codigo_cupom: z.string().trim().max(50).optional(),
  metodo_pagamento: z.enum(['pix', 'cartao_credito', 'cartao_debito', 'boleto']),
  parcelas: z.coerce.number().int().min(1).max(12).default(1),
});

export const couponSchema = z.object({
  codigo: z.string().trim().min(2).max(50).transform(value => value.toUpperCase()),
});

export const reviewSchema = z.object({
  nota: z.coerce.number().int().min(1).max(5),
  titulo: z.string().trim().min(3).max(150),
  comentario: z.string().trim().min(10).max(3000),
});

export const adminProductSchema = z.object({
  id_categoria: z.coerce.number().int().positive(),
  id_marca: z.coerce.number().int().positive().nullable().optional(),
  nome: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descricao: z.string().trim().max(10000).optional().default(''),
  especificacoes: z.record(z.string(), z.unknown()).optional().default({}),
  preco: z.coerce.number().positive(),
  preco_promocional: z.coerce.number().positive().nullable().optional(),
  peso: z.coerce.number().min(0).optional().default(0),
  destaque: z.boolean().optional().default(false),
  imagens: z.array(z.string().url().max(500)).min(1).max(10),
  variacoes: z.array(z.object({
    sku: z.string().trim().min(2).max(80),
    nome_variacao: z.string().trim().max(150).optional(),
    cor: z.string().trim().max(50).optional(),
    tamanho: z.string().trim().max(30).optional(),
    atributos: z.record(z.string(), z.unknown()).optional().default({}),
    preco_adicional: z.coerce.number().min(0).optional().default(0),
    quantidade: z.coerce.number().int().min(0),
  })).min(1).max(50),
}).refine(value => !value.preco_promocional || value.preco_promocional < value.preco, {
  path: ['preco_promocional'], message: 'O preço promocional deve ser menor que o preço normal.',
});

export const adminProductUpdateSchema = z.object({
  nome: z.string().trim().min(2).max(180).optional(),
  descricao: z.string().trim().max(10000).nullable().optional(),
  preco: z.coerce.number().positive().optional(),
  preco_promocional: z.coerce.number().positive().nullable().optional(),
  ativo: z.boolean().optional(),
  destaque: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0);

export const stockAdjustmentSchema = z.object({
  tipo: z.enum(['entrada', 'saida', 'ajuste']),
  quantidade: z.coerce.number().int().positive(),
  motivo: z.string().trim().min(3).max(255),
});

export const orderStatusSchema = z.object({
  status: z.enum(['em_separacao', 'enviado', 'entregue', 'cancelado']),
  observacao: z.string().trim().max(255).optional(),
  transportadora: z.string().trim().max(100).optional(),
  codigo_rastreio: z.string().trim().max(100).optional(),
});

export const userAdminSchema = z.object({
  ativo: z.boolean().optional(),
  tipo: z.enum(['cliente', 'admin', 'vendedor']).optional(),
}).refine(value => Object.keys(value).length > 0);

export const couponAdminSchema = z.object({
  codigo: z.string().trim().min(2).max(50).transform(value => value.toUpperCase()),
  tipo: z.enum(['percentual', 'valor_fixo']),
  valor: z.coerce.number().positive(),
  valor_minimo: z.coerce.number().min(0).default(0),
  desconto_maximo: z.coerce.number().positive().nullable().optional(),
  limite_uso: z.coerce.number().int().positive().nullable().optional(),
  limite_por_usuario: z.coerce.number().int().positive().default(1),
  inicio: z.string().datetime().nullable().optional(),
  validade: z.string().datetime().nullable().optional(),
  ativo: z.boolean().default(true),
}).refine(value => !value.inicio || !value.validade || new Date(value.validade) > new Date(value.inicio), {
  path: ['validade'], message: 'A validade precisa ser posterior ao início.',
}).refine(value => value.tipo !== 'percentual' || value.valor <= 100, {
  path: ['valor'], message: 'O percentual do cupom não pode exceder 100%.',
});

export const couponStatusSchema = z.object({ ativo: z.boolean() });
export const reviewModerationSchema = z.object({ aprovado: z.boolean() });

export const categoryAdminSchema = z.object({
  nome: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descricao: z.string().trim().max(5000).optional().default(''),
  id_categoria_pai: z.coerce.number().int().positive().nullable().optional(),
  ativa: z.boolean().default(true),
});

export const categoryUpdateSchema = categoryAdminSchema.partial().refine(value => Object.keys(value).length > 0);

export const brandAdminSchema = z.object({
  nome: z.string().trim().min(2).max(100),
  descricao: z.string().trim().max(5000).optional().default(''),
  site: z.string().url().max(255).nullable().optional(),
});

export const brandUpdateSchema = brandAdminSchema.partial().refine(value => Object.keys(value).length > 0);

export const newsletterSchema = z.object({
  email: z.string().trim().email().max(150).transform(value => value.toLowerCase()),
  consent: z.literal('true'),
});