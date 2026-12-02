import { useCallback, useEffect, useState } from 'react';
import { api } from './services/api.js';
import AuthDialog from './components/AuthDialog.jsx';
import CheckoutDialog from './components/CheckoutDialog.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import PasswordReset from './pages/PasswordReset.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AddressBook from './pages/AddressBook.jsx';
import OrderHistory from './pages/OrderHistory.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

const CATEGORIES = ['Tecnologia', 'Casa', 'Moda', 'Esportes', 'Beleza'];
const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
const priceOf = product => Number(product.promoPrice ?? product.price);

function Icon({ name }) {
  const paths = {
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.7-3.5 3.2-5.3 7-5.3s6.3 1.8 7 5.3" /></>,
    heart: <path d="M20.2 8.7c0 4.3-8.2 10-8.2 10s-8.2-5.7-8.2-10a4.2 4.2 0 0 1 7.8-2.1l.4.6.4-.6a4.2 4.2 0 0 1 7.8 2.1Z" />,
    cart: <><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}


function Brand() {
  return (
    <a className="brand" href="/" aria-label="Vitrine, início">
      <span className="brand-mark">
        <span />
        <span />
        <span />
      </span>
      <span>
        vitrine<span className="brand-period">.</span>
      </span>
    </a>
  );
}


function Header({ count, query, setQuery, onSearch, onCart, onFavorites, onCategory, onAccount, user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const chooseCategory = category => {
    onCategory(category);
    setMenuOpen(false);
  };

  return <>
    <div className="announcement"><span className="announcement-dot" />Semana de ofertas: descontos que deixam seu dia melhor <a href="#ofertas">Ver ofertas <span>↗</span></a></div>
    <header className="site-header">
      <div className="header-main shell">
        <Brand />
        <div className="delivery"><span className="pin-icon">⌖</span><span><small>Enviar para</small><strong>São Paulo, SP</strong></span><span className="chevron">⌄</span></div>
        <form className="search" role="search" onSubmit={onSearch}>
          <label className="sr-only" htmlFor="search-input">Buscar produtos</label>
          <input id="search-input" type="search" placeholder="Buscar produtos, marcas e muito mais" value={query} onChange={event => setQuery(event.target.value)} />
          <button type="submit" aria-label="Buscar"><Icon name="search" /></button>
        </form>
        <a className="header-promo" href="#ofertas"><span className="promo-spark">✳</span><span>Até <strong>50% OFF</strong><small>em seleção especial</small></span></a>
        <div className="header-actions">
          <button className="icon-action" type="button" aria-label="Minha conta" onClick={onAccount}><Icon name="user" /><span>{user?.nome || 'Conta'}</span></button>
          <button className="icon-action" type="button" aria-label="Ver favoritos" onClick={onFavorites}><Icon name="heart" /><span>Favoritos</span></button>
          <button className="icon-action" type="button" aria-label="Abrir carrinho" onClick={onCart}><span className="cart-icon-wrap"><Icon name="cart" /><b>{count}</b></span><span>Carrinho</span></button>
        </div>
      </div>
      <nav className="category-nav shell" aria-label="Categorias">
        <button className="nav-categories" type="button" onClick={() => setMenuOpen(value => !value)}><span className="menu-lines">☰</span> Categorias <span className="chevron">⌄</span></button>
        <a href="#ofertas" onClick={() => chooseCategory('Ofertas')}>Ofertas do dia</a>
        {CATEGORIES.map(category => <a href="#produtos" key={category} onClick={() => chooseCategory(category)}>{category === 'Casa' ? 'Casa & decoração' : category}</a>)}
        <span className="nav-spacer" /><a className="sell-link" href="#vender">Vender na Vitrine <span>↗</span></a>
      </nav>
      {menuOpen && <div className="category-menu"><div className="category-menu-inner shell">
        <button type="button" onClick={() => chooseCategory('Todos')}>Todas as categorias <span>›</span></button>
        {CATEGORIES.map(category => <button type="button" key={category} onClick={() => chooseCategory(category)}>{category} <span>›</span></button>)}
        <button type="button" onClick={() => chooseCategory('Ofertas')}>Ofertas do dia <span>›</span></button>
      </div></div>}
    </header>
  </>;
}

function ProductCard({ product, favorite, onAdd, onFavorite, onOpen, index }) {
  const price = priceOf(product);
  const installments = Math.min(product.installments || 6, 10);
  const tag = product.tag || (product.promoPrice ? 'OFERTA' : 'FRETE GRÁTIS');
  return <article className="product-card" style={{ animationDelay: `${Math.min(index * 35, 280)}ms` }}>
    <div className="product-image-wrap"><img src={product.image} alt={product.name} loading="lazy" />
      <span className={`product-tag ${tag === 'NOVO' ? 'tag-new' : tag === 'FRETE GRÁTIS' ? 'tag-freeship' : ''}`}>{tag}</span>
      <button className={`favorite-button ${favorite ? 'is-favorite' : ''}`} type="button" onClick={() => onFavorite(product.id)} aria-label={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}>{favorite ? '♥' : '♡'}</button>
    </div>
    <div className="product-info"><span className="product-brand">{product.brand}</span><button className="product-name product-open-link" type="button" onClick={() => onOpen(product)}>{product.name}</button>
      <span className="product-rating">★★★★★ <small>{Number(product.rating || 0).toFixed(1)} ({product.reviewCount || 0})</small></span>
      <div className="product-price-row"><strong className="product-price">{money(price)}</strong>{product.promoPrice && <del className="product-old-price">{money(product.price)}</del>}</div>
      <div className="product-installments">{installments}x de {money(price / installments)} sem juros</div><div className="pix-discount">5% OFF no Pix</div>
    </div>
    <button className="card-add" type="button" onClick={() => onAdd(product, product.variations?.[0], 1)} aria-label={`Adicionar ${product.name} ao carrinho`}>+</button>
  </article>;
}

function CartDrawer({ open, items, user, onClose, onQuantity, onRemove, onCheckout, onValidateCoupon }) {
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const count = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce((total, item) => total + (priceOf(item.product) + Number(item.variation?.priceAdditional || item.product.priceAdditional || 0)) * item.quantity, 0);
  const discount = couponApplied ? couponDiscount : 0;
  const total = subtotal - discount;

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKeyDown);
    document.body.classList.add('drawer-open');
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('drawer-open');
    };
  }, [open, onClose]);

  const applyCoupon = async () => {
    setCouponBusy(true);
    setCouponMessage('');
    try {
      const result = await onValidateCoupon(coupon);
      setCouponApplied(true);
      setCouponDiscount(Number(result.discount));
      setCouponMessage(`Cupom aplicado: ${money(result.discount)} de desconto`);
    } catch (error) {
      setCouponApplied(false);
      setCouponDiscount(0);
      setCouponMessage(error.message);
    } finally {
      setCouponBusy(false);
    }
  };

  return <>
    {open && <button className="overlay" type="button" aria-label="Fechar carrinho" onClick={onClose} />}
    <aside className={`cart-drawer ${open ? 'open' : ''}`} aria-labelledby="cart-title" aria-modal="true" role="dialog" aria-hidden={!open}>
      <div className="drawer-head"><div><span className="eyebrow">SUA SELEÇÃO</span><h2 id="cart-title">Seu carrinho <span>({count})</span></h2></div><button className="close-drawer" type="button" onClick={onClose} aria-label="Fechar carrinho">×</button></div>
      {count > 0 && <div className="shipping-progress"><div className="shipping-message">Frete calculado pelo servidor após selecionar o endereço.</div></div>}
      <div className="cart-items">{items.map(({ product, quantity, variation, variationId }) => {
        const unitPrice = priceOf(product) + Number(variation?.priceAdditional || product.priceAdditional || 0);
        return <article className="cart-item" key={`${product.id}-${variationId}`}>
        <img src={product.image} alt="" /><div className="cart-item-main"><span className="cart-item-brand">{product.brand}</span><h3 className="cart-item-name">{product.name}</h3>{variation?.name && <small className="cart-variation">{variation.name}{variation.color ? ` · ${variation.color}` : ''}{variation.size ? ` · ${variation.size}` : ''}</small>}<span className="cart-item-price">{money(unitPrice)}</span>
          <div className="quantity-control"><button type="button" onClick={() => onQuantity(product.id, variationId, -1, quantity)} aria-label="Diminuir quantidade">−</button><span>{quantity}</span><button type="button" onClick={() => onQuantity(product.id, variationId, 1, quantity)} aria-label="Aumentar quantidade">+</button></div>
        </div><div className="cart-item-end"><strong className="cart-item-total">{money(unitPrice * quantity)}</strong><button className="remove-item" type="button" onClick={() => onRemove(product.id, variationId)}>Remover</button></div>
      </article>;
      })}</div>
      {count === 0 ? <div className="cart-empty"><span className="empty-cart-icon">⌑</span><strong>Seu carrinho está descansando.</strong><p>Encontre algo que tenha a sua cara.</p><button type="button" onClick={onClose}>Explorar produtos <span>↗</span></button></div> : <div className="drawer-bottom">
        <div className="coupon-entry"><input aria-label="Cupom de desconto" value={coupon} onChange={event => { setCoupon(event.target.value); setCouponApplied(false); setCouponDiscount(0); }} placeholder="Cupom de desconto" /><button type="button" onClick={applyCoupon} disabled={couponBusy || !coupon.trim()}>{couponBusy ? '...' : 'Aplicar'}</button></div>
        <div className={`coupon-message ${couponMessage && !couponApplied ? 'error' : ''}`} aria-live="polite">{couponMessage}</div>
        <div className="subtotal-line"><span>Subtotal{discount ? ' com desconto' : ''}</span><strong>{money(total)}</strong></div><div className="freight-line"><span>Frete</span><strong>A calcular</strong></div>
        <button className="checkout-button" type="button" onClick={() => { onClose(); onCheckout(couponApplied ? coupon : ''); }}>Continuar compra <span>→</span></button><small className="secure-note">⌑ Preços e estoque confirmados no servidor</small>
      </div>}
    </aside>
  </>;
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(CATEGORIES);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogReady, setCatalogReady] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 0 });
  const [loadError, setLoadError] = useState('');
  const [category, setCategory] = useState('Todos');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const [brand, setBrand] = useState('');
  const [minimumPrice, setMinimumPrice] = useState('');
  const [maximumPrice, setMaximumPrice] = useState('');
  const [favorites, setFavorites] = useState(() => new Set(JSON.parse(localStorage.getItem('vitrine:favorites') || '[]').map(String)));
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('vitrine:cart') || '[]'));
  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutCoupon, setCheckoutCoupon] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [listView, setListView] = useState(false);
  const [routePath, setRoutePath] = useState(window.location.pathname);
  const [productDetail, setProductDetail] = useState(null);
  const [productDetailLoading, setProductDetailLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(8 * 60 * 60 + 42 * 60 + 16);

  useEffect(() => {
    let active = true;
    Promise.all([api('/categories'), api('/brands')])
      .then(([categoryData, brandData]) => {
        if (!active) return;
        setCategoryOptions(categoryData);
        if (categoryData.length) setCategories(categoryData.map(item => item.name));
        setBrands(brandData.map(item => item.name));
        setLoadError('');
      })
      .catch(() => { if (active) setLoadError('Não foi possível conectar à API. Verifique se o backend está rodando.'); })
      .finally(() => { if (active) setCatalogReady(true); });
    api('/auth/me').then(async result => {
      if (!active) return;
      setUser(result.user);
      const [remoteCart, remoteFavorites] = await Promise.all([api('/cart'), api('/favorites')]);
      if (active) {
        setCart(remoteCart.items.map(item => ({
          id: item.product.id, variationId: item.variationId, quantity: item.quantity,
          variation: { ...item.variation, priceAdditional: item.product.priceAdditional },
        })));
        setFavorites(new Set(remoteFavorites.map(item => String(item.id))));
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!catalogReady) return undefined;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: '8', sort });
    if (query.trim()) params.set('q', query.trim());
    if (category === 'Ofertas') params.set('offers', 'true');
    else if (category !== 'Todos') {
      const option = categoryOptions.find(item => item.name === category);
      if (option?.slug) params.set('category', option.slug);
    }
    if (brand) params.set('brand', brand);
    if (minimumPrice) params.set('minPrice', minimumPrice);
    if (maximumPrice) params.set('maxPrice', maximumPrice);
    const debounce = setTimeout(() => {
      setLoading(true);
      api(`/products?${params.toString()}`, { signal: controller.signal })
        .then(result => {
          setProducts(result.items || []);
          setPagination(result.pagination || { page: 1, limit: 8, total: result.length, totalPages: 1 });
          setLoadError('');
        })
        .catch(error => { if (error.name !== 'AbortError') setLoadError(error.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, query ? 220 : 0);
    return () => { clearTimeout(debounce); controller.abort(); };
  }, [catalogReady, categoryOptions, page, category, query, sort, brand, minimumPrice, maximumPrice]);

  useEffect(() => { localStorage.setItem('vitrine:favorites', JSON.stringify([...favorites])); }, [favorites]);
  useEffect(() => {
    if (user) localStorage.removeItem('vitrine:cart');
    else localStorage.setItem('vitrine:cart', JSON.stringify(cart));
  }, [cart, user]);
  useEffect(() => {
    const handlePopState = () => setRoutePath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const productSlug = routePath.match(/^\/produto\/([^/]+)$/)?.[1];
  useEffect(() => {
    if (!productSlug) { setProductDetail(null); return undefined; }
    let active = true;
    const cached = products.find(product => product.slug === productSlug);
    if (cached) setProductDetail(cached);
    setProductDetailLoading(true);
    api(`/products/${encodeURIComponent(productSlug)}`)
      .then(product => { if (active) setProductDetail(product); })
      .catch(() => { if (active && !cached) setProductDetail(null); })
      .finally(() => { if (active) setProductDetailLoading(false); });
    return () => { active = false; };
  }, [productSlug, products]);
  useEffect(() => {
    const timer = setInterval(() => setSecondsLeft(value => value > 0 ? value - 1 : 8 * 60 * 60 + 42 * 60 + 16), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const visibleProducts = products.filter(product => {
    const categoryMatch = category === 'Todos' || category === 'Ofertas' || product.category === category;
    const searchMatch = `${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'));
    const offerMatch = category !== 'Ofertas' || product.promoPrice;
    const favoriteMatch = !favoritesOnly || favorites.has(String(product.id));
    const brandMatch = !brand || product.brand === brand;
    const price = priceOf(product);
    const priceMatch = (!minimumPrice || price >= Number(minimumPrice)) && (!maximumPrice || price <= Number(maximumPrice));
    return categoryMatch && searchMatch && offerMatch && favoriteMatch && brandMatch && priceMatch;
  }).sort((a, b) => sort === 'price-asc' ? priceOf(a) - priceOf(b) : sort === 'price-desc' ? priceOf(b) - priceOf(a) : sort === 'rating' ? Number(b.rating) - Number(a.rating) : sort === 'popularity' ? Number(b.reviewCount) - Number(a.reviewCount) : 0);

  const visibleCount = favoritesOnly ? visibleProducts.length : pagination.total;
  const featuredProducts = [...products].filter(product => product.promoPrice).sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 3);
  const cartItems = cart.map(item => {
    const product = products.find(candidate => String(candidate.id) === String(item.id));
    const variation = item.variation || product?.variations?.find(candidate => String(candidate.id) === String(item.variationId)) || product?.variations?.[0];
    return { ...item, product, variation, variationId: item.variationId ?? variation?.id };
  }).filter(item => item.product);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const formatCountdown = value => [Math.floor(value / 3600), Math.floor(value % 3600 / 60), value % 60].map(part => String(part).padStart(2, '0'));
  const [hours, minutes, seconds] = formatCountdown(secondsLeft);

  const notify = message => setToast(message);
  const selectCategory = value => { setCategory(value); setPage(1); setFavoritesOnly(false); document.querySelector('#produtos')?.scrollIntoView({ behavior: 'smooth' }); };
  const submitSearch = event => { event.preventDefault(); setCategory('Todos'); setPage(1); setFavoritesOnly(false); document.querySelector('#produtos')?.scrollIntoView({ behavior: 'smooth' }); };
  const loadRemoteCart = async () => {
    const remoteCart = await api('/cart');
    setCart(remoteCart.items.map(item => ({
      id: item.product.id, variationId: item.variationId, quantity: item.quantity,
      variation: { ...item.variation, priceAdditional: item.product.priceAdditional },
    })));
  };
  const addToCart = async (product, variation = product.variations?.[0], quantity = 1) => {
    if (!variation) return notify('Este produto está sem variação disponível.');
    if (user) {
      try {
        await api('/cart/items', { method: 'POST', body: JSON.stringify({ id_variacao: variation.id, quantidade: quantity }) });
        await loadRemoteCart();
      } catch (error) {
        return notify(error.message);
      }
    } else {
      setCart(current => {
        const found = current.find(item => String(item.id) === String(product.id) && String(item.variationId) === String(variation.id));
        return found
          ? current.map(item => String(item.id) === String(product.id) && String(item.variationId) === String(variation.id) ? { ...item, quantity: item.quantity + quantity } : item)
          : [...current, { id: product.id, variationId: variation.id, variation, quantity }];
      });
    }
    notify(`${product.name} adicionado ao carrinho`);
  };
  const changeQuantity = async (id, variationId, delta, quantity) => {
    if (user) {
      try {
        await api(`/cart/items/${encodeURIComponent(variationId)}`, { method: 'PATCH', body: JSON.stringify({ quantidade: quantity + delta }) });
        await loadRemoteCart();
      } catch (error) { notify(error.message); }
      return;
    }
    setCart(current => current.map(item => String(item.id) === String(id) && String(item.variationId) === String(variationId) ? { ...item, quantity: item.quantity + delta } : item).filter(item => item.quantity > 0));
  };
  const removeFromCart = async (id, variationId) => {
    if (user) {
      try {
        await api(`/cart/items/${encodeURIComponent(variationId)}`, { method: 'DELETE' });
        await loadRemoteCart();
      } catch (error) { notify(error.message); }
      return;
    }
    setCart(current => current.filter(item => !(String(item.id) === String(id) && String(item.variationId) === String(variationId))));
  };
  const validateCoupon = code => {
    if (!user) throw new Error('Entre na sua conta para validar um cupom.');
    return api('/coupons/validate', { method: 'POST', body: JSON.stringify({ codigo: code }) });
  };
  const toggleFavorite = async id => {
    const key = String(id);
    const removing = favorites.has(key);
    if (user) {
      try {
        await api(`/favorites/${encodeURIComponent(key)}`, { method: removing ? 'DELETE' : 'POST' });
      } catch (error) { notify(error.message); return; }
    }
    setFavorites(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
    notify(removing ? 'Removido dos favoritos' : 'Adicionado aos favoritos');
  };
  const showFavorites = () => {
    if (!favorites.size) return notify('Toque no coração para salvar seus favoritos');
    setCategory('Todos'); setQuery(''); setPage(1); setFavoritesOnly(true);
    document.querySelector('#produtos')?.scrollIntoView({ behavior: 'smooth' });
  };
  const openProduct = product => {
    const nextPath = `/produto/${encodeURIComponent(product.slug)}`;
    window.history.pushState({}, '', nextPath);
    setProductDetail(product);
    setRoutePath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const backToStore = () => {
    window.history.pushState({}, '', '/');
    setRoutePath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const onAuthenticated = async authenticatedUser => {
    setUser(authenticatedUser);
    setAuthOpen(false);
    try {
      for (const item of cart) {
        const product = products.find(candidate => String(candidate.id) === String(item.id));
        const variation = product?.variations?.find(candidate => String(candidate.id) === String(item.variationId)) || product?.variations?.[0];
        if (variation) await api('/cart/items', { method: 'POST', body: JSON.stringify({ id_variacao: variation.id, quantidade: item.quantity }) });
      }
      const [remoteCart, remoteFavorites] = await Promise.all([api('/cart'), api('/favorites')]);
      setCart(remoteCart.items.map(item => ({ id: item.product.id, variationId: item.variationId, quantity: item.quantity, variation: { ...item.variation, priceAdditional: item.product.priceAdditional } })));
      setFavorites(new Set(remoteFavorites.map(item => String(item.id))));
    } catch (error) { notify(error.message); }
  };
  const onLoggedOut = () => { setUser(null); setCart([]); setFavorites(new Set()); };
  const beginCheckout = code => {
    if (!user) { setAuthOpen(true); notify('Entre ou crie sua conta para continuar.'); return; }
    setCheckoutCoupon(code);
    setCheckoutOpen(true);
  };
  const requireLogin = useCallback(() => setAuthOpen(true), []);

  return <>
    <Header count={cartCount} query={query} setQuery={value => { setQuery(value); setPage(1); }} onSearch={submitSearch} onCart={() => setCartOpen(true)} onFavorites={showFavorites} onCategory={selectCategory} onAccount={() => setAuthOpen(true)} user={user} />
    <main id="inicio">
      {productSlug ? <ProductDetail product={productDetail} loading={productDetailLoading} onBack={backToStore} onAdd={addToCart} favorite={favorites.has(String(productDetail?.id))} onFavorite={toggleFavorite} />
        : routePath === '/senha/redefinir' ? <PasswordReset onBack={backToStore} />
          : routePath === '/admin' ? <AdminDashboard onBack={backToStore} />
          : routePath === '/conta/perfil' ? <ProfilePage onBack={backToStore} onLoginRequired={requireLogin} />
            : routePath === '/conta/enderecos' ? <AddressBook onBack={backToStore} onLoginRequired={requireLogin} />
              : routePath === '/conta/pedidos' ? <OrderHistory onBack={backToStore} onLoginRequired={requireLogin} /> : <>
      <section className="hero shell" aria-label="Destaque de ofertas"><div className="hero-copy"><div className="hero-kicker"><span /> ESCOLHAS QUE VALEM A PENA</div><h1>Seu próximo<br />favorito está <em>aqui.</em></h1><p>Boas descobertas, preços especiais e entrega rápida. Tudo no mesmo lugar.</p><a className="hero-cta" href="#ofertas">Descobrir ofertas <span>↗</span></a><div className="hero-pagination"><span className="page-active" /><span /><span /><small>01 <i>/</i> 03</small></div></div><div className="hero-art" aria-hidden="true"><div className="hero-sun" /><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><img src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=960&q=85" alt="" className="hero-product" /><div className="hero-sticker"><span>ATÉ</span><strong>40%</strong><span>OFF</span></div><div className="hero-note"><span className="note-star">✳</span><span>Achados de<br /><strong>outro nível</strong></span></div></div><div className="hero-side-label">CURADORIA VITRINE <span>—</span> 2026</div></section>
      <section className="benefits shell" aria-label="Benefícios"><div className="benefit"><span className="benefit-icon shipping">↗</span><div><strong>Entrega grátis</strong><small>em compras selecionadas</small></div></div><span className="benefit-divider" /><div className="benefit"><span className="benefit-icon shield">✓</span><div><strong>Compra protegida</strong><small>seu pedido sempre seguro</small></div></div><span className="benefit-divider" /><div className="benefit"><span className="benefit-icon return">↺</span><div><strong>Devolução fácil</strong><small>até 30 dias para decidir</small></div></div><span className="benefit-divider" /><div className="benefit"><span className="benefit-icon pix">⌁</span><div><strong>Pix com desconto</strong><small>pague menos na hora</small></div></div></section>
      <section className="category-section shell" aria-labelledby="category-title"><div className="section-heading compact-heading"><div><span className="eyebrow">UM MUNDO DE POSSIBILIDADES</span><h2 id="category-title">Explore por categoria</h2></div><a className="text-link" href="#produtos">Ver tudo <span>↗</span></a></div><div className="category-tiles">{CATEGORIES.map((item, index) => <button className={`category-tile tile-${['tech', 'home', 'fashion', 'sport', 'beauty'][index]}`} type="button" key={item} onClick={() => selectCategory(item)}><span className="tile-image"><img src={[ 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=320&q=80', 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=320&q=80', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=320&q=80', 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=320&q=80', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=320&q=80'][index]} alt="" /></span><span className="tile-name">{item}</span><span className="tile-count">{['Novidades e mais', 'Seu espaço, seu jeito', 'Estilo para todo dia', 'Vai com tudo', 'Um cuidado a mais'][index]}</span><span className="tile-arrow">↗</span></button>)}</div></section>
      <section className="deals-band" id="ofertas"><div className="deals-inner shell"><div className="deals-intro"><span className="eyebrow light-eyebrow">GARIMPO DO DIA <span className="sparkle">✳</span></span><h2>Ofertas que<br /><em>não esperam.</em></h2><p>Preços especiais por tempo limitado. O próximo achado pode ser seu.</p><div className="countdown-label">A OFERTA ACABA EM</div><div className="countdown"><span><b>{hours}</b><small>h</small></span><i>:</i><span><b>{minutes}</b><small>m</small></span><i>:</i><span><b>{seconds}</b><small>s</small></span></div></div>
        {featuredProducts.length > 0 ? <><div className="deal-feature"><div className="deal-feature-image"><img src={featuredProducts[0].image} alt={featuredProducts[0].name} /><span className="deal-tag">OFERTA</span><span className="deal-image-caption">MOVIMENTO LIVRE <span>01 / 04</span></span></div><div className="deal-feature-info"><div><span className="deal-brand">{featuredProducts[0].brand}</span><h3>{featuredProducts[0].name}</h3><span className="rating">★★★★★ <small>({featuredProducts[0].reviewCount})</small></span></div><div className="deal-price"><del>{money(featuredProducts[0].price)}</del><strong>{money(priceOf(featuredProducts[0]))}</strong><small>em até 6x sem juros</small></div><button className="deal-add" type="button" onClick={() => addToCart(featuredProducts[0], featuredProducts[0].variations?.[0], 1)}>Adicionar <span>+</span></button></div></div><div className="deal-side">{featuredProducts.slice(1).map((product, index) => <div className="deal-side-card" key={product.id}><span className="deal-side-index">0{index + 2} / {index === 0 ? 'EM ALTA' : 'MAIS VENDIDO'}</span><img src={product.image} alt={product.name} /><div><span className="deal-brand">{product.brand}</span><strong>{product.name}</strong><span className="side-price">{money(priceOf(product))} {product.promoPrice && <del>{money(product.price)}</del>}</span></div><button type="button" onClick={() => addToCart(product, product.variations?.[0], 1)} aria-label={`Adicionar ${product.name} ao carrinho`}>+</button></div>)}</div></> : <div className="deal-loading">{loading ? 'Carregando ofertas...' : 'Novas ofertas em breve.'}</div>}</div></section>
      <section className="products-section shell" id="produtos"><div className="section-heading products-heading"><div><span className="eyebrow">FEITOS PARA VOCÊ</span><h2>{favoritesOnly ? 'Seus favoritos' : category === 'Todos' || category === 'Ofertas' ? 'Achados da semana' : `${category} para descobrir`} <span className="heading-spark">{favoritesOnly ? '♥' : '✳'}</span></h2></div><div className="product-controls"><label className="sr-only" htmlFor="sort-select">Ordenar produtos</label><select id="sort-select" value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}><option value="featured">Em destaque</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option><option value="rating">Melhor avaliados</option><option value="popularity">Mais populares</option></select><select aria-label="Filtrar por marca" value={brand} onChange={event => { setBrand(event.target.value); setPage(1); }}><option value="">Todas as marcas</option>{brands.map(item => <option value={item} key={item}>{item}</option>)}</select><label className="price-filter"><span className="sr-only">Preço mínimo</span><input type="number" min="0" placeholder="De R$" value={minimumPrice} onChange={event => { setMinimumPrice(event.target.value); setPage(1); }} /></label><label className="price-filter"><span className="sr-only">Preço máximo</span><input type="number" min="0" placeholder="Até R$" value={maximumPrice} onChange={event => { setMaximumPrice(event.target.value); setPage(1); }} /></label><button className={`view-toggle ${!listView ? 'active' : ''}`} type="button" onClick={() => setListView(false)} aria-label="Visualização em grade">▦</button><button className={`view-toggle ${listView ? 'active' : ''}`} type="button" onClick={() => setListView(true)} aria-label="Visualização em lista">☷</button></div></div>
        <div className="filter-row"><button className={`filter-chip ${category === 'Todos' && !favoritesOnly ? 'active' : ''}`} type="button" onClick={() => { setCategory('Todos'); setFavoritesOnly(false); }}>Tudo <span>{products.length}</span></button>{categories.map(item => <button className={`filter-chip ${category === item && !favoritesOnly ? 'active' : ''}`} type="button" key={item} onClick={() => selectCategory(item)}>{item}</button>)}<button className={`filter-chip ${category === 'Ofertas' ? 'active' : ''}`} type="button" onClick={() => selectCategory('Ofertas')}>Ofertas</button><span className="results-count">{visibleCount} {visibleCount === 1 ? 'produto' : 'produtos'}</span></div>
        {loadError && <p className="api-error" role="status">{loadError}</p>}
        {loading ? <div className="catalog-message">Carregando produtos...</div> : visibleProducts.length ? <div className={`product-grid ${listView ? 'list-view' : ''}`}>{visibleProducts.map((product, index) => <ProductCard key={product.id} product={product} favorite={favorites.has(String(product.id))} onAdd={addToCart} onFavorite={toggleFavorite} onOpen={openProduct} index={index} />)}</div> : <div className="empty-state"><span>⌕</span><h3>Nenhum produto por aqui</h3><p>Tente outro termo ou escolha uma categoria diferente.</p><button className="reset-filters" type="button" onClick={() => { setQuery(''); setCategory('Todos'); setFavoritesOnly(false); setBrand(''); setMinimumPrice(''); setMaximumPrice(''); setPage(1); }}>Limpar filtros</button></div>}
        {!loading && pagination.totalPages > 1 && <div className="pagination-controls"><button type="button" disabled={page <= 1} onClick={() => { setPage(value => value - 1); document.querySelector('#produtos')?.scrollIntoView({ behavior: 'smooth' }); }}>← Anterior</button><span>Página {page} de {pagination.totalPages} <small>· {pagination.total} produtos</small></span><button type="button" disabled={page >= pagination.totalPages} onClick={() => { setPage(value => value + 1); document.querySelector('#produtos')?.scrollIntoView({ behavior: 'smooth' }); }}>Próxima →</button></div>}
      </section>
      <section className="newsletter shell" id="vender"><div className="newsletter-mark">✳</div><div><span className="eyebrow">BOAS DESCOBERTAS, DIRETO NA SUA CAIXA</span><h2>Um e-mail, muitas boas ideias.</h2><p>Receba novidades e ofertas selecionadas. Sem excesso, só o que vale.</p></div><form onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; const data = Object.fromEntries(new FormData(form)); try { const result = await api('/newsletter', { method: 'POST', body: JSON.stringify(data) }); notify(result.message); form.reset(); } catch (error) { notify(error.message); } }}><label className="sr-only" htmlFor="newsletter-email">Seu e-mail</label><input id="newsletter-email" type="email" name="email" placeholder="Seu melhor e-mail" required /><label className="newsletter-consent"><input type="checkbox" name="consent" value="true" required />Concordo em receber novidades por e-mail.</label><button type="submit">Quero receber <span>↗</span></button><small>Você pode cancelar o recebimento quando quiser.</small></form></section>
      </>}
    </main>
    <footer className="site-footer"><div className="footer-main shell"><div className="footer-brand"><Brand /><p>Escolhas inteligentes para<br />uma vida mais leve.</p><div className="social-links"><a href="#instagram" aria-label="Instagram">ig</a><a href="#tiktok" aria-label="TikTok">tk</a><a href="#youtube" aria-label="YouTube">▶</a></div></div><div className="footer-column"><strong>Comprar</strong><a href="#ofertas">Ofertas do dia</a><a href="#produtos">Mais vendidos</a><a href="#produtos">Novidades</a><a href="#produtos">Categorias</a></div><div className="footer-column"><strong>Ajuda</strong><a href="#ajuda">Central de ajuda</a><a href="#entregas">Entregas e prazos</a><a href="#devolucoes">Trocas e devoluções</a><a href="#contato">Fale com a gente</a></div><div className="footer-column"><strong>Vender</strong><a href="#vender">Comece a vender</a><a href="#vender">Conheça a plataforma</a><a href="#vender">Central do vendedor</a></div><div className="footer-column footer-contact"><strong>Tem alguma dúvida?</strong><span>Nosso time está por aqui.</span><a className="contact-link" href="mailto:oi@vitrine.com.br">oi@vitrine.com.br <span>↗</span></a></div></div><div className="footer-bottom shell"><span>© 2026 Vitrine. Feito para encontrar.</span><div><a href="#privacidade">Privacidade</a><a href="#termos">Termos de uso</a></div><span className="payment-methods">PIX <b>VISA</b> <b>mastercard</b></span></div></footer>
    <CartDrawer open={cartOpen} items={cartItems} user={user} onClose={() => setCartOpen(false)} onQuantity={changeQuantity} onRemove={removeFromCart} onCheckout={beginCheckout} onValidateCoupon={validateCoupon} />
    {authOpen && <AuthDialog user={user} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated} onLoggedOut={onLoggedOut} />}
    {checkoutOpen && <CheckoutDialog couponCode={checkoutCoupon} onClose={() => setCheckoutOpen(false)} onSuccess={() => setCart([])} />}
    <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">{toast}</div>
  </>;
}