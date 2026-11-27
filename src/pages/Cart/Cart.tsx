import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import Header from '../../components/Header/Header';
import { useCart } from '../../context/CartContext';

const money = (value: number) => `R$ ${value.toFixed(2).replace('.', ',')}`;

export default function Cart() {
  const { items, totalPrice, updateQuantity, removeItem } = useCart();

  return (
    <div className="page-shell">
      <Header />
      <main className="inner-page narrow-page">
        <span className="eyebrow">SÓ MAIS UM PASSO</span>
        <h1>Seu carrinho</h1>
        {items.length === 0 ? (
          <div className="empty-cart">
            <span className="empty-cart-icon"><ShoppingBag size={30}/></span>
            <h2>Seu carrinho está vazio</h2>
            <p className="muted">Que tal escolher algo gostoso no nosso cardápio?</p>
            <Link to="/cardapio" className="primary-button">Explorar cardápio</Link>
          </div>
        ) : (
          <>
            <div className="cart-list">
              {items.map(({ product, quantity }) => (
                <article className="cart-item" key={product.id}>
                  <img src={product.image} alt={product.name}/>
                  <div className="cart-item-info"><h3>{product.name}</h3><span>{money(product.price)}</span>
                    <div className="quantity-control">
                      <button onClick={() => updateQuantity(product.id, quantity - 1)} aria-label="Diminuir"><Minus size={14}/></button>
                      <strong>{quantity}</strong>
                      <button onClick={() => updateQuantity(product.id, quantity + 1)} aria-label="Aumentar"><Plus size={14}/></button>
                    </div>
                  </div>
                  <button className="remove-button" onClick={() => removeItem(product.id)} aria-label={`Remover ${product.name}`}><Trash2 size={17}/></button>
                </article>
              ))}
            </div>
            <div className="summary-card">
              <div><span>Subtotal</span><strong>{money(totalPrice)}</strong></div>
              <div><span>Taxa de serviço</span><strong>R$ 0,00</strong></div>
              <div className="summary-total"><span>Total</span><strong>{money(totalPrice)}</strong></div>
              <Link to="/finalizar" className="primary-button checkout-button">Continuar para retirada</Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
