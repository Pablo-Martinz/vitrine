export const demoProducts = [
  { id: 1, name: 'Fone Pulse Pro sem fio', brand: 'SONORA', category: 'Tecnologia', categorySlug: 'tecnologia', price: 279, promoPrice: 219, rating: 4.9, reviewCount: 248, tag: 'MAIS VENDIDO', image: 'https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=700&q=82', installments: 6, availableStock: 22 },
  { id: 2, name: 'Luminária Arco de mesa', brand: 'CASA CLARA', category: 'Casa', categorySlug: 'casa', price: 189.9, promoPrice: 149.9, rating: 4.8, reviewCount: 96, tag: '−21%', image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=700&q=82', installments: 3, availableStock: 14 },
  { id: 3, name: 'Mochila Everyday 20L', brand: 'NORTE', category: 'Moda', categorySlug: 'moda', price: 249.9, promoPrice: null, rating: 4.7, reviewCount: 154, tag: 'FRETE GRÁTIS', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=700&q=82', installments: 5, availableStock: 9 },
  { id: 4, name: 'Smartwatch Active S2', brand: 'TEMPO STUDIO', category: 'Tecnologia', categorySlug: 'tecnologia', price: 499.9, promoPrice: 379.9, rating: 4.8, reviewCount: 312, tag: '−24%', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=82', installments: 8, availableStock: 8 },
  { id: 5, name: 'Garrafa térmica Flow 750ml', brand: 'VIVA', category: 'Esportes', categorySlug: 'esportes', price: 119.9, promoPrice: 89.9, rating: 4.9, reviewCount: 426, tag: '−25%', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=700&q=82', installments: 2, availableStock: 47 },
  { id: 6, name: 'Tênis Urban Flow', brand: 'RUN CLUB', category: 'Esportes', categorySlug: 'esportes', price: 499.9, promoPrice: 324.9, rating: 4.9, reviewCount: 248, tag: '−35%', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=700&q=82', installments: 6, availableStock: 11 },
  { id: 7, name: 'Relógio Minimal', brand: 'TEMPO STUDIO', category: 'Moda', categorySlug: 'moda', price: 269.9, promoPrice: 189.9, rating: 4.6, reviewCount: 88, tag: '−29%', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=82', installments: 4, availableStock: 18 },
  { id: 8, name: 'Óculos solar Terra', brand: 'ÓTICA AMORA', category: 'Moda', categorySlug: 'moda', price: 199.9, promoPrice: null, rating: 4.7, reviewCount: 62, tag: 'NOVO', image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=700&q=82', installments: 4, availableStock: 16 },
  { id: 9, name: 'Kit skincare essencial', brand: 'BOTÂNICA', category: 'Beleza', categorySlug: 'beleza', price: 159.9, promoPrice: 129.9, rating: 4.9, reviewCount: 201, tag: '−19%', image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=700&q=82', installments: 3, availableStock: 31 },
  { id: 10, name: 'Vaso orgânico em cerâmica', brand: 'CASA CLARA', category: 'Casa', categorySlug: 'casa', price: 139.9, promoPrice: null, rating: 4.8, reviewCount: 74, tag: 'FEITO À MÃO', image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=700&q=82', installments: 3, availableStock: 7 },
  { id: 11, name: 'Caixa de som Mini Beat', brand: 'SONORA', category: 'Tecnologia', categorySlug: 'tecnologia', price: 229, promoPrice: 179, rating: 4.7, reviewCount: 139, tag: '−22%', image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=700&q=82', installments: 4, availableStock: 25 },
  { id: 12, name: 'Bolsa tiracolo Aurora', brand: 'NORTE', category: 'Moda', categorySlug: 'moda', price: 219.9, promoPrice: 189.9, rating: 4.8, reviewCount: 113, tag: 'NOVO', image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=700&q=82', installments: 4, availableStock: 13 },
];

export const demoCategories = [...new Map(demoProducts.map(product => [product.categorySlug, { name: product.category, slug: product.categorySlug }])).values()];

for (const product of demoProducts) {
  product.slug = product.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const sizes = product.id === 6 ? ['38', '39', '40', '41'] : [null];
  product.variations = sizes.map((size, index) => ({
    id: product.id * 100 + index + 1,
    sku: `DEMO-${product.id}-${index + 1}`,
    name: size ? `Tamanho ${size}` : 'Padrão',
    color: null,
    size,
    priceAdditional: 0,
    stock: product.availableStock,
  }));
}

export const demoBrands = [...new Set(demoProducts.map(product => product.brand))].sort().map(name => ({ name }));

export function filterDemoProducts({ search, category, brand, minPrice, maxPrice, offers, sort }) {
  const normalizedSearch = search?.trim().toLocaleLowerCase('pt-BR');
  const filtered = demoProducts.filter(product => {
    const matchesSearch = !normalizedSearch || `${product.name} ${product.brand} ${product.category}`.toLocaleLowerCase('pt-BR').includes(normalizedSearch);
    const matchesCategory = !category || product.categorySlug === category;
    const matchesBrand = !brand || product.brand.toLocaleLowerCase('pt-BR') === brand.toLocaleLowerCase('pt-BR');
    const price = product.promoPrice ?? product.price;
    const matchesPrice = (minPrice === undefined || price >= minPrice) && (maxPrice === undefined || price <= maxPrice);
    return matchesSearch && matchesCategory && matchesBrand && matchesPrice && (!offers || product.promoPrice !== null);
  });
  if (sort === 'price-asc') filtered.sort((a, b) => (a.promoPrice ?? a.price) - (b.promoPrice ?? b.price));
  if (sort === 'price-desc') filtered.sort((a, b) => (b.promoPrice ?? b.price) - (a.promoPrice ?? a.price));
  if (sort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
  if (sort === 'popularity') filtered.sort((a, b) => b.reviewCount - a.reviewCount);
  return filtered;
}