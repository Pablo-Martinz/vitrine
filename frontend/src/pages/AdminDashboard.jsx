import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0));
const orderNext = { aguardando_pagamento: 'cancelado', pagamento_aprovado: 'em_separacao', em_separacao: 'enviado', enviado: 'entregue' };
const orderName = { aguardando_pagamento: 'Aguardando pagamento', pagamento_aprovado: 'Pagamento aprovado', em_separacao: 'Em separação', enviado: 'Enviado', entregue: 'Entregue', cancelado: 'Cancelado', reembolsado: 'Reembolsado' };

export default function AdminDashboard({ onBack }) {
  const [section, setSection] = useState('dashboard');
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [createProduct, setCreateProduct] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState(null);
  const [brandDraft, setBrandDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = async () => {
    setLoading(true); setError('');
    try {
      const [metrics, productRows, orderRows, userRows, couponRows, paymentRows, reviewRows, categoryRows, brandRows] = await Promise.all([
        api('/admin/dashboard'), api('/admin/products'), api('/orders'), api('/admin/users'),
        api('/admin/coupons'), api('/admin/payments'), api('/admin/reviews'), api('/categories'), api('/brands'),
      ]);
      setDashboard(metrics); setProducts(productRows); setOrders(orderRows); setUsers(userRows);
      setCoupons(couponRows); setPayments(paymentRows); setReviews(reviewRows);
      setCategories(categoryRows); setBrands(brandRows);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadData(); }, []);

  const action = async (path, method, body, message) => {
    setBusy(true); setError(''); setNotice('');
    try { await api(path, { method, body: body ? JSON.stringify(body) : undefined }); setNotice(message); await loadData(); return true; }
    catch (requestError) { setError(requestError.message); return false; }
    finally { setBusy(false); }
  };

  const submitProduct = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const imageUrls = String(data.imagens || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    action('/admin/products', 'POST', {
      id_categoria: Number(data.id_categoria), id_marca: data.id_marca ? Number(data.id_marca) : null,
      nome: data.nome, slug: data.slug, descricao: data.descricao, especificacoes: {},
      preco: Number(data.preco), preco_promocional: data.preco_promocional ? Number(data.preco_promocional) : null,
      peso: Number(data.peso || 0), destaque: false, imagens: imageUrls,
      variacoes: [{ sku: data.sku, nome_variacao: data.nome_variacao || 'Padrão', cor: data.cor || '', tamanho: data.tamanho || '', atributos: {}, preco_adicional: 0, quantidade: Number(data.quantidade) }],
    }, 'Produto cadastrado.').then(saved => { if (saved) form.reset(); });
  };

  const submitCoupon = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const form = event.currentTarget;
    action('/admin/coupons', 'POST', { codigo: data.codigo, tipo: data.tipo, valor: Number(data.valor), valor_minimo: Number(data.valor_minimo || 0), limite_por_usuario: 1, ativo: true }, 'Cupom criado.').then(saved => { if (saved) form.reset(); });
  };

  const submitCategory = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const payload = { nome: data.nome, slug: data.slug, descricao: data.descricao, ativa: true };
    const request = categoryDraft?.id
      ? action(`/admin/categories/${categoryDraft.id}`, 'PATCH', payload, 'Categoria atualizada.')
      : action('/admin/categories', 'POST', payload, 'Categoria criada.');
    request.then(saved => { if (saved) { setCategoryDraft(null); form.reset(); } });
  };

  const submitBrand = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const payload = { nome: data.nome, descricao: data.descricao, site: data.site || null };
    const request = brandDraft?.id
      ? action(`/admin/brands/${brandDraft.id}`, 'PATCH', payload, 'Marca atualizada.')
      : action('/admin/brands', 'POST', payload, 'Marca criada.');
    request.then(saved => { if (saved) { setBrandDraft(null); form.reset(); } });
  };

  const adjustStock = (event, variation) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    action(`/admin/stock/${variation.id}`, 'PATCH', { tipo: data.tipo, quantidade: Number(data.quantidade), motivo: data.motivo }, 'Estoque atualizado.');
  };

  const changeOrder = (event, order) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const nextStatus = orderNext[order.status];
    action(`/admin/orders/${order.id}/status`, 'PATCH', {
      status: nextStatus,
      transportadora: data.transportadora || undefined,
      codigo_rastreio: data.codigo_rastreio || undefined,
    }, `Pedido ${order.code} atualizado.`);
  };

  const maximumRevenue = Math.max(1, ...(dashboard?.salesByDay || []).map(day => Number(day.revenue)));
  const sections = [['dashboard','Visão geral'],['products','Produtos e estoque'],['categories','Categorias'],['brands','Marcas'],['orders','Pedidos'],['users','Clientes'],['coupons','Cupons'],['payments','Pagamentos'],['reviews','Avaliações']];

  return <section className="admin-page shell min-h-screen">
    <div className="admin-topline flex items-center justify-between"><button className="text-link" type="button" onClick={onBack}>← Voltar à loja</button><span className="eyebrow">ÁREA RESTRITA</span></div>
    <div className="admin-heading flex items-center justify-between gap-4"><div><span className="eyebrow">VITRINE · OPERAÇÕES</span><h1>Painel administrativo</h1></div><button className="admin-refresh" type="button" onClick={loadData} disabled={loading}>Atualizar ↻</button></div>
    <nav className="admin-tabs flex flex-wrap" aria-label="Seções administrativas">{sections.map(([key,label]) => <button key={key} type="button" className={section === key ? 'active' : ''} onClick={() => setSection(key)}>{label}</button>)}</nav>
    {error && <p className="form-error admin-message" role="alert">{error}</p>}{notice && <p className="form-success admin-message" role="status">{notice}</p>}
    {loading ? <p className="catalog-message">Carregando dados administrativos...</p> : section === 'dashboard' && dashboard && <>
      <div className="admin-metrics"><article><span>Faturamento</span><strong>{money(dashboard.revenue)}</strong><small>pedidos pagos e concluídos</small></article><article><span>Pedidos hoje</span><strong>{dashboard.ordersToday}</strong><small>criados desde 00h</small></article><article><span>Clientes ativos</span><strong>{dashboard.customers}</strong><small>contas habilitadas</small></article><article><span>Produtos ativos</span><strong>{dashboard.activeProducts}</strong><small>publicados na loja</small></article></div>
      <div className="admin-dashboard-grid"><section className="admin-panel"><div className="admin-panel-heading"><div><span className="eyebrow">ÚLTIMOS 30 DIAS</span><h2>Vendas por dia</h2></div></div><div className="sales-chart" role="img" aria-label="Gráfico diário de faturamento">{dashboard.salesByDay.map(day => <div className="sales-bar" key={day.date} title={`${day.date}: ${money(day.revenue)}`}><span style={{ height: `${Math.max(3, Number(day.revenue) / maximumRevenue * 100)}%` }} /></div>)}</div><div className="chart-caption"><span>{dashboard.salesByDay[0]?.date}</span><span>{dashboard.salesByDay.at(-1)?.date}</span></div></section><section className="admin-panel"><div className="admin-panel-heading"><div><span className="eyebrow">ATENÇÃO</span><h2>Estoque baixo</h2></div></div>{dashboard.lowStock.length ? dashboard.lowStock.map(item => <div className="low-stock-row" key={`${item.id}-${item.sku}`}><span><strong>{item.name}</strong><small>{item.sku}</small></span><b>{item.available} / mín. {item.minimum}</b></div>) : <p className="catalog-message">Nenhum item abaixo do mínimo.</p>}</section></div>
      <section className="admin-panel admin-top-products"><div className="admin-panel-heading"><div><span className="eyebrow">MAIS VENDIDOS</span><h2>Produtos em destaque</h2></div></div>{dashboard.topProducts.map((item,index)=><div className="top-product-row" key={item.name}><b>{String(index+1).padStart(2,'0')}</b><strong>{item.name}</strong><span>{item.units} unidades</span><span>{money(item.revenue)}</span></div>)}</section>
    </>}
    {!loading && section === 'products' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">CATÁLOGO</span><h2>Produtos e estoque</h2></div><button className="admin-primary" type="button" onClick={() => setCreateProduct(value => !value)}>{createProduct ? 'Cancelar' : '+ Novo produto'}</button></div>
      {createProduct && <form className="admin-product-form" onSubmit={submitProduct}><label>Nome<input name="nome" required maxLength="180" /></label><label>Slug<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></label><label>Categoria<select name="id_categoria" required>{categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Marca<select name="id_marca"><option value="">Sem marca</option>{brands.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Preço<input name="preco" type="number" min="0.01" step="0.01" required /></label><label>Preço promocional<input name="preco_promocional" type="number" min="0.01" step="0.01" /></label><label>Peso (kg)<input name="peso" type="number" min="0" step="0.001" defaultValue="0" /></label><label>SKU<input name="sku" required maxLength="80" /></label><label>Variação<input name="nome_variacao" placeholder="Ex.: Preto · 40" /></label><label>Cor<input name="cor" /></label><label>Tamanho<input name="tamanho" /></label><label>Quantidade inicial<input name="quantidade" type="number" min="0" required /></label><label className="admin-wide">Descrição<textarea name="descricao" rows="3" /></label><label className="admin-wide">URLs das imagens, uma por linha<textarea name="imagens" rows="3" required placeholder="https://..." /></label><button className="admin-primary" disabled={busy}>Cadastrar produto</button></form>}
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Produto</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Variações</th><th>Estado</th><th /></tr></thead><tbody>{products.map(product=><tr key={product.id}><td><strong>{product.name}</strong><small>{product.slug}</small></td><td>{product.category}</td><td>{money(product.promoPrice ?? product.price)}</td><td>{product.stock}</td><td><details className="stock-details"><summary>Gerenciar</summary>{product.variations.map(variation=><form className="stock-adjust-form" key={variation.id} onSubmit={event=>adjustStock(event,variation)}><span>{variation.sku} · {variation.stock}</span><select name="tipo"><option value="entrada">Entrada</option><option value="saida">Saída</option><option value="ajuste">Definir</option></select><input name="quantidade" type="number" min="1" required placeholder="Qtd."/><input name="motivo" required minLength="3" placeholder="Motivo"/><button disabled={busy}>Aplicar</button></form>)}</details></td><td><span className={product.active?'active-status':'inactive-status'}>{product.active?'Ativo':'Inativo'}</span></td><td><button className="table-action" type="button" disabled={!product.active||busy} onClick={()=>action(`/admin/products/${product.id}`,'DELETE',null,'Produto desativado.')}>Desativar</button></td></tr>)}</tbody></table></div>
    </section>}
    {!loading && section === 'categories' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">TAXONOMIA</span><h2>Categorias</h2></div></div><form className="coupon-admin-form" onSubmit={submitCategory}><label>Nome<input name="nome" defaultValue={categoryDraft?.name || categoryDraft?.nome || ''} required minLength="2" maxLength="100" /></label><label>Slug<input name="slug" defaultValue={categoryDraft?.slug || ''} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></label><label>Descrição<input name="descricao" defaultValue={categoryDraft?.descricao || ''} maxLength="5000" /></label><button className="admin-primary" disabled={busy}>{categoryDraft ? 'Salvar categoria' : 'Criar categoria'}</button>{categoryDraft && <button className="table-action" type="button" onClick={() => setCategoryDraft(null)}>Cancelar edição</button>}</form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nome</th><th>Slug</th><th>Estado</th><th /></tr></thead><tbody>{categories.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.slug}</td><td>{item.ativa===false?'Inativa':'Ativa'}</td><td><button className="table-action" type="button" onClick={()=>setCategoryDraft(item)}>Editar</button></td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'brands' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">CATÁLOGO</span><h2>Marcas</h2></div></div><form className="coupon-admin-form" onSubmit={submitBrand}><label>Nome<input name="nome" defaultValue={brandDraft?.name || brandDraft?.nome || ''} required minLength="2" maxLength="100" /></label><label>Site<input name="site" type="url" defaultValue={brandDraft?.site || ''} placeholder="https://..." /></label><label>Descrição<input name="descricao" defaultValue={brandDraft?.descricao || ''} maxLength="5000" /></label><button className="admin-primary" disabled={busy}>{brandDraft ? 'Salvar marca' : 'Criar marca'}</button>{brandDraft && <button className="table-action" type="button" onClick={() => setBrandDraft(null)}>Cancelar edição</button>}</form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Marca</th><th>Site</th><th>Descrição</th><th /></tr></thead><tbody>{brands.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.site || '—'}</td><td>{item.descricao || '—'}</td><td><button className="table-action" type="button" onClick={()=>setBrandDraft(item)}>Editar</button></td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'orders' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">OPERAÇÃO</span><h2>Pedidos</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Código</th><th>Status</th><th>Total</th><th>Data</th><th>Próxima ação</th></tr></thead><tbody>{orders.map(order=><tr key={order.id}><td><strong>{order.code}</strong></td><td>{orderName[order.status]||order.status}</td><td>{money(order.total)}</td><td>{new Date(order.criado_em).toLocaleDateString('pt-BR')}</td><td>{orderNext[order.status] ? <form className="order-action-form" onSubmit={event=>changeOrder(event,order)}>{orderNext[order.status]==='enviado'&&<><input name="transportadora" placeholder="Transportadora"/><input name="codigo_rastreio" placeholder="Rastreamento" required/></>}<button disabled={busy}>{orderNext[order.status]==='cancelado'?'Cancelar':orderNext[order.status]==='enviado'?'Despachar':`Marcar ${orderName[orderNext[order.status]]}`}</button></form>:'—'}</td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'users' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">CONTAS</span><h2>Clientes e permissões</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Cliente</th><th>E-mail</th><th>Perfil</th><th>Conta</th><th /></tr></thead><tbody>{users.map(item=><tr key={item.id}><td>{item.nome} {item.sobrenome}</td><td>{item.email}</td><td>{item.tipo}</td><td>{item.ativo?'Ativa':'Desativada'}</td><td><button className="table-action" type="button" disabled={busy} onClick={()=>action(`/admin/users/${item.id}`,'PATCH',{ativo:!item.ativo},'Conta atualizada.')}>{item.ativo?'Desativar':'Ativar'}</button></td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'coupons' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">PROMOÇÕES</span><h2>Cupons</h2></div></div><form className="coupon-admin-form" onSubmit={submitCoupon}><label>Código<input name="codigo" required maxLength="50" /></label><label>Tipo<select name="tipo"><option value="percentual">Percentual</option><option value="valor_fixo">Valor fixo</option></select></label><label>Valor<input name="valor" type="number" min="0.01" step="0.01" required /></label><label>Subtotal mínimo<input name="valor_minimo" type="number" min="0" step="0.01" defaultValue="0" /></label><button className="admin-primary" disabled={busy}>Criar cupom</button></form><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Código</th><th>Desconto</th><th>Uso</th><th>Validade</th><th>Estado</th><th /></tr></thead><tbody>{coupons.map(item=><tr key={item.id}><td><strong>{item.codigo}</strong></td><td>{item.tipo==='percentual'?`${item.valor}%`:money(item.valor)}</td><td>{item.usos_realizados}{item.limite_uso?` / ${item.limite_uso}`:''}</td><td>{item.validade?new Date(item.validade).toLocaleDateString('pt-BR'):'Sem validade'}</td><td>{item.ativo?'Ativo':'Pausado'}</td><td><button className="table-action" type="button" onClick={()=>action(`/admin/coupons/${item.id}`,'PATCH',{ativo:!item.ativo},'Cupom atualizado.')}>{item.ativo?'Pausar':'Ativar'}</button></td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'payments' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">FINANCEIRO</span><h2>Pagamentos</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Pedido</th><th>Método</th><th>Valor</th><th>Status</th><th>Data</th></tr></thead><tbody>{payments.map(item=><tr key={item.id}><td>{item.order_code}</td><td>{item.metodo.replaceAll('_',' ')}</td><td>{money(item.valor)}</td><td>{item.status}</td><td>{new Date(item.criado_em).toLocaleDateString('pt-BR')}</td></tr>)}</tbody></table></div></section>}
    {!loading && section === 'reviews' && <section className="admin-section"><div className="admin-section-heading"><div><span className="eyebrow">MODERAÇÃO</span><h2>Avaliações</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Produto</th><th>Nota</th><th>Avaliação</th><th>Compra</th><th>Estado</th><th /></tr></thead><tbody>{reviews.map(item=><tr key={item.id}><td>{item.product}</td><td>{item.rating}/5</td><td><strong>{item.title}</strong><small>{item.comment}</small></td><td>{item.verified?'Verificada':'Não verificada'}</td><td>{item.approved?'Publicada':'Pendente'}</td><td><button className="table-action" type="button" onClick={()=>action(`/admin/reviews/${item.id}`,'PATCH',{aprovado:!item.approved},'Moderação atualizada.')}>{item.approved?'Ocultar':'Aprovar'}</button></td></tr>)}</tbody></table></div></section>}
  </section>;
}