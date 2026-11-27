import { Plus } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import type { Product } from '../../types/Product';

export default function ProductCard({ product }: { product: Product }) {
  const { addItem, items } = useCart();

  const soldOut = product.available === false || product.stock === 0;
  const limit = (items.find(i=>i.product.id===product.id)?.quantity ?? 0) >= (product.stock ?? 99);
  return (
    <article className="product-card">
      <img className="product-image" src={product.image} alt={product.name} />
      <div className="product-info">
        <div>
          <h3>{product.name}</h3>
          <p>{product.description}</p>
        </div>
        <div className="product-card-footer">
          <strong>R$ {product.price.toFixed(2).replace('.', ',')}</strong>
          {soldOut && <small>Esgotado</small>}<button disabled={soldOut || limit} className="add-button" onClick={() => addItem(product)} aria-label={`Adicionar ${product.name} ao carrinho`}>
            <Plus size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}
