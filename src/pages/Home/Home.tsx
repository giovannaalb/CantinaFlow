import { ArrowRight, Clock3, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import Header from '../../components/Header/Header';
import ProductCard from '../../components/ProductCard/ProductCard';
import CategoryCard from '../../components/CategoryCard/CategoryCard';
import { useProducts } from '../../services/api';
import type { ProductCategory } from '../../types/Product';

const categories: ProductCategory[] = ['Lanches', 'Bebidas', 'Doces', 'Refeições'];

export default function Home() {
  const { products, loading, error } = useProducts();
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const [search, setSearch] = useState('');
  const popularProducts = products.filter((product) => product.popular);
  const visibleProducts = (search.trim() || category ? products : popularProducts).filter(product => (!category || product.category === category) && `${product.name} ${product.description}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="page-shell">
      <Header />
      <main className="home-content">
        <div className="welcome-row">
          <div>
            <span className="eyebrow">BEM-VINDA À CANTINA</span>
            <h1>O que vamos pedir <em>hoje?</em></h1>
            <p className="muted">Seu intervalo merece ser mais leve.</p>
          </div>
          <span className="open-indicator"><span /> Cardápio online</span>
        </div>

        <label className="search-box">
          <Search size={19} />
          <input aria-label="Buscar produtos" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por um lanche, bebida..." />
        </label>

        <section className="hero-banner">
          <div className="hero-copy">
            <span className="eyebrow light">MAIS TEMPO PARA VOCÊ</span>
            <h2>BATEU A FOME?<br />PEÇA AQUI.</h2>
            <p>Seu lanche favorito, sem perder o intervalo.</p>
            <Link to="/cardapio" className="primary-button">Pedir agora <ArrowRight size={16} /></Link>
          </div>
          <img src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&q=90" alt="Hambúrguer artesanal" />
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div><span className="eyebrow">ESCOLHA O QUE COMBINA COM VOCÊ</span><h2>Categorias</h2></div>
            <Link to="/cardapio" className="text-link">Ver todas <ArrowRight size={15} /></Link>
          </div>
          <div className="category-list">
            {categories.map((item) => (
              <CategoryCard key={item} category={item} selected={category === item} onClick={() => setCategory(category === item ? null : item)} />
            ))}
          </div>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <div><span className="eyebrow">OS QUERIDINHOS</span><h2>{search.trim() ? 'Resultados da busca' : category ?? 'Mais pedidos'}</h2></div>
            <Link to="/cardapio" className="text-link">Ver cardápio <ArrowRight size={15} /></Link>
          </div>
          {loading && <p>Carregando cardápio...</p>}{error && <p role="alert">{error} <button onClick={()=>window.location.reload()}>Tentar novamente</button></p>}
          <div className="product-grid">
            {visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
          {!loading && !error && visibleProducts.length === 0 && <p className="empty-state">Nenhum produto encontrado.</p>}
        </section>

        <aside className="pickup-note">
          <div className="pickup-icon"><Clock3 size={22} /></div>
          <div><strong>Seu tempo vale muito.</strong><p>Agende a retirada e aproveite melhor seu intervalo.</p></div>
          <ArrowRight className="note-arrow" size={19} />
        </aside>
      </main>
    </div>
  );
}
