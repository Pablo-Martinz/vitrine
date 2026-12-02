import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

export default function ProductDetail({ product, loading, onBack, onAdd, favorite, onFavorite }) {
  const [variationId, setVariationId] = useState(String(product?.variations?.[0]?.id || ''));
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState(null);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const selectedVariation = product?.variations?.find(variation => String(variation.id) === variationId);
  const price = product ? Number(product.promoPrice ?? product.price) + Number(selectedVariation?.priceAdditional || 0) : 0;

  useEffect(() => {
    setVariationId(String(product?.variations?.[0]?.id || ''));
  }, [product?.id]);

  if (loading || !product) return <section className="product-detail shell"><button className="text-link" type="button" onClick={onBack}>← Voltar à loja</button><p className="catalog-message">{loading ? 'Carregando produto...' : 'Produto não encontrado.'}</p></section>;

  const loadReviews = async () => {
    try {
      const data = await api(`/products/${encodeURIComponent(product.slug)}/reviews`);
      setReviews(data.items || []);
    } catch {
      setReviews([]);
    }
  };

  const submitReview = async event => {
    event.preventDefault();
    setReviewFeedback('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.nota = Number(data.nota);
    try {
      const result = await api(`/products/${encodeURIComponent(product.slug)}/reviews`, { method: 'POST', body: JSON.stringify(data) });
      setReviewFeedback(result.message);
      setReviewFormOpen(false);
      event.currentTarget.reset();
    } catch (error) { setReviewFeedback(error.message); }
  };

  return <section className="product-detail shell">
    <button className="text-link detail-back" type="button" onClick={onBack}>← Voltar à loja</button>
    <div className="product-detail-layout">
      <div className="product-detail-image"><img src={product.images?.[0]?.url || product.image} alt={product.images?.[0]?.alt || product.name} /></div>
      <div className="product-detail-info"><span className="eyebrow">{product.category} · {product.brand}</span><h1>{product.name}</h1>
        <div className="detail-rating"><span>★★★★★</span> {Number(product.rating || 0).toFixed(1)} ({product.reviewCount || 0} avaliações)</div>
        <p className="detail-description">{product.description || 'Produto selecionado pela curadoria Vitrine.'}</p>
        <div className="detail-price"><strong>{money(price)}</strong>{product.promoPrice && <del>{money(product.price)}</del>}<small>em até 6x sem juros</small></div>
        {product.variations?.length > 0 && <fieldset className="variation-options"><legend>Escolha uma opção</legend><div>{product.variations.map(variation => <button type="button" key={variation.id} className={variationId === String(variation.id) ? 'selected' : ''} aria-pressed={variationId === String(variation.id)} disabled={Number(variation.stock) < 1} onClick={() => setVariationId(String(variation.id))}>{variation.name}{variation.color ? ` · ${variation.color}` : ''}{variation.size ? ` · ${variation.size}` : ''}</button>)}</div></fieldset>}
        <div className="detail-stock">{selectedVariation && Number(selectedVariation.stock) > 0 ? `${selectedVariation.stock} disponíveis` : 'Selecione uma opção disponível'}</div>
        <div className="detail-buy"><label>Quantidade<select value={quantity} onChange={event => setQuantity(Number(event.target.value))}>{Array.from({ length: Math.min(10, Number(selectedVariation?.stock || 1)) }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label><button className="checkout-button" type="button" disabled={!selectedVariation || Number(selectedVariation.stock) < 1} onClick={() => onAdd(product, selectedVariation, quantity)}>Adicionar ao carrinho <span>+</span></button></div>
        <button className="detail-favorite" type="button" onClick={() => onFavorite(product.id)}>{favorite ? '♥ Salvo nos favoritos' : '♡ Salvar nos favoritos'}</button>
        {product.specifications && <div className="specifications"><h2>Detalhes</h2>{Object.entries(product.specifications).map(([key, value]) => <div key={key}><span>{key}</span><strong>{String(value)}</strong></div>)}</div>}
      </div>
    </div>
    <section className="reviews-section"><div><span className="eyebrow">OPINIÕES DE QUEM COMPROU</span><h2>Avaliações</h2></div><div className="review-actions"><button className="text-link" type="button" onClick={loadReviews}>Ver avaliações <span>↗</span></button><button className="text-link" type="button" onClick={() => setReviewFormOpen(value => !value)}>Escrever avaliação <span>＋</span></button></div>{reviewFeedback && <p className="form-success review-feedback" role="status">{reviewFeedback}</p>}{reviewFormOpen && <form className="review-form" onSubmit={submitReview}><label>Nota<select name="nota" required defaultValue="5"><option value="5">5 estrelas</option><option value="4">4 estrelas</option><option value="3">3 estrelas</option><option value="2">2 estrelas</option><option value="1">1 estrela</option></select></label><label>Título<input name="titulo" minLength="3" maxLength="150" required /></label><label>Comentário<textarea name="comentario" minLength="10" maxLength="3000" rows="4" required /></label><button className="admin-primary" type="submit">Enviar para moderação</button></form>}{reviews && <div className="reviews-list">{reviews.length ? reviews.map(review => <article key={review.id}><strong>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} · {review.title}</strong><p>{review.comment}</p><small>{review.customer_name || 'Cliente Vitrine'} · {review.verified ? 'Compra verificada' : 'Cliente Vitrine'}</small></article>) : <p>Ainda não há avaliações aprovadas para este produto.</p>}</div>}</section>
  </section>;
}