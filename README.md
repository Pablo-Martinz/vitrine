# Vitrine

Marketplace full stack construído com React, Vite, Tailwind CSS, Node.js, Express e PostgreSQL. O schema de referência está em `backend/api/sql.sql`; migrations adicionais e seed ficam em `backend/api/src/database/`.

## Requisitos

- Node.js 20 ou superior e npm.
- Docker Desktop com Compose para iniciar PostgreSQL localmente, ou uma instância PostgreSQL 14+ acessível.
- Conta SMTP para envio de redefinição de senha.
- Credenciais Mercado Pago para criar cobranças e receber webhooks em ambiente real.

## Instalação

Na raiz do projeto:

```powershell
npm install
npm install --prefix frontend
npm install --prefix backend/api
Copy-Item backend/api/.env.example backend/api/.env
```

Edite `backend/api/.env`: configure `DATABASE_URL` e gere `JWT_SECRET` com pelo menos 32 caracteres. Para criar um segredo no PowerShell:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Inicie o PostgreSQL local e prepare as tabelas e o catálogo de demonstração:

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
```

`db:seed` carrega categorias, marcas, produtos, imagens, SKUs/variações, estoque e o cupom de teste `DEMO10`. O seed é repetível; remova os dados de exemplo antes de usar o catálogo em produção.

Inicie os dois servidores:

```powershell
npm run dev
```

Frontend: `http://localhost:5173`  
API: `http://localhost:3001/api`

Para criar uma conta administrativa, cadastre um usuário e promova-o manualmente em uma sessão SQL confiável:

```sql
UPDATE usuarios SET tipo = 'admin' WHERE email = 'admin@sualoja.com';
```

## Banco e migrations

- `001_initial_schema`: usa `backend/api/sql.sql` como baseline; bancos já existentes com `usuarios` são marcados como baseline.
- `002_commerce_guards`: índices para e-mail sem distinção de caixa, pagamentos/transações, cupons, pedidos e estoque.
- `003_password_recovery`: tokens de recuperação hasheados, expiração e revogação de sessões após redefinição.
- `004_newsletter`: assinantes com consentimento e e-mail único sem distinção de caixa.

O runner `npm run db:migrate` registra versões em `schema_migrations` e aplica cada migration em transação. `npm test` executa schema, migrations, seed, consultas de catálogo, checkout e assinaturas usando PostgreSQL embarcado PGlite. O banco operacional continua sendo PostgreSQL configurado em `DATABASE_URL`.

## Segurança e configuração

- Senhas são armazenadas com bcrypt; JWT fica em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- Endpoints autenticados revalidam a conta e o papel atual no banco; painel exige `tipo = 'admin'`.
- Consultas usam parâmetros PostgreSQL; ordenação aceita apenas opções allowlist.
- Carrinho, cupons, estoque e totais são verificados no servidor. Checkout bloqueia estoque em transação e grava snapshots dos itens.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `EMAIL_FROM` para redefinição de senha.
- Configure `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` e `MERCADOPAGO_WEBHOOK_URL` para checkout e webhook. O projeto não recebe nem armazena número/CVV de cartão.
- `FRONTEND_ORIGIN` aceita uma origem ou lista separada por vírgula. Nunca use o segredo de desenvolvimento em produção.
- Sem `DATABASE_URL`, a API entra em modo de catálogo de demonstração: leitura pública funciona, mas cadastro, carrinho persistido, checkout e administração retornam erro de configuração em vez de gravar dados fictícios.

## Rotas da API

Todas as rotas usam prefixo `/api`. Rotas privadas aceitam o cookie de sessão emitido pelo login/cadastro; clientes não devem enviar valores monetários como fonte de verdade.

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| GET | `/health` | Público | Saúde da API e estado do PostgreSQL |
| GET | `/categories` | Público | Categorias ativas |
| GET | `/brands` | Público | Marcas |
| POST | `/newsletter` | Público, rate limited | Inscrever e-mail com consentimento |
| GET | `/products?q=&category=&brand=&minPrice=&maxPrice=&offers=&sort=&page=&limit=` | Público | Catálogo filtrado e paginado |
| GET | `/products/:slug` | Público | Detalhe, imagens, especificações e variações |
| GET/POST | `/products/:slug/reviews` | Público / cliente | Avaliações aprovadas; criar avaliação para moderação |
| POST | `/auth/register` | Público, rate limited | Cadastro e sessão |
| POST | `/auth/login` | Público, rate limited | Login |
| POST | `/auth/logout` | Sessão | Encerrar sessão |
| GET/PATCH | `/auth/me` | Sessão | Consultar/alterar perfil |
| POST | `/auth/forgot-password` | Público, rate limited | Enviar link por SMTP |
| POST | `/auth/reset-password` | Público, rate limited | Redefinir com token de uso único |
| GET/POST | `/addresses` | Sessão | Listar/criar endereços |
| PATCH/DELETE | `/addresses/:addressId` | Sessão | Alterar/remover endereço próprio |
| GET | `/cart` | Sessão | Consultar carrinho persistido |
| POST | `/cart/items` | Sessão | Adicionar variação e validar estoque |
| PATCH/DELETE | `/cart/items/:variationId` | Sessão | Alterar quantidade/remover |
| GET/POST/DELETE | `/favorites` e `/favorites/:productId` | Sessão | Consultar, salvar e remover favoritos |
| POST | `/coupons/validate` | Sessão | Validar cupom contra o carrinho |
| POST | `/orders/checkout` | Sessão | Revalidar preço/estoque, reservar itens e criar pedido/pagamento |
| GET | `/orders` | Sessão/admin | Histórico próprio ou pedidos gerais para admin |
| GET | `/orders/:orderId` | Proprietário/admin | Itens, pagamento, entrega, tracking e histórico |
| POST | `/webhooks/mercadopago` | Gateway assinado | Processar status de pagamento de forma idempotente |
| GET | `/admin/dashboard` | Admin | Métricas, vendas, baixo estoque e mais vendidos |
| GET/POST/PATCH/DELETE | `/admin/products` | Admin | Consultar, cadastrar, editar/desativar produtos |
| PATCH | `/admin/stock/:variationId` | Admin | Movimentar/ajustar estoque com auditoria |
| PATCH | `/admin/orders/:orderId/status` | Admin | Transições válidas, cancelamento e rastreio |
| GET/PATCH | `/admin/users` e `/admin/users/:userId` | Admin | Consultar/alterar papel e ativação |
| GET/POST/PATCH | `/admin/coupons` e `/admin/coupons/:couponId` | Admin | Criar/listar/ativar cupons |
| GET | `/admin/payments` | Admin | Consultar pagamentos sem dados de cartão |
| GET/PATCH | `/admin/reviews` e `/admin/reviews/:reviewId` | Admin | Moderar avaliações |
| POST/PATCH | `/admin/categories` e `/admin/categories/:categoryId` | Admin | Criar/editar categorias |
| POST/PATCH | `/admin/brands` e `/admin/brands/:brandId` | Admin | Criar/editar marcas |

## Desenvolvimento e testes

```powershell
npm test
npm run build
```

O checkout cria pedido e pagamento pendente mesmo sem token Mercado Pago, mas não simula aprovação. Para concluir pagamento e atualizar status automaticamente é necessário configurar o gateway e registrar a URL pública do webhook. O frete atual é uma estimativa por CEP/peso; substitua a regra em `backend/api/src/services/shippingService.js` por contrato de transportadora antes da operação comercial.