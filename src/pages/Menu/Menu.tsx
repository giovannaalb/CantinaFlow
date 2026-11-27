import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import Header from '../../components/Header/Header';
import ProductCard from '../../components/ProductCard/ProductCard';
import CategoryCard from '../../components/CategoryCard/CategoryCard';
import { useProducts } from '../../services/api';
import type { ProductCategory } from '../../types/Product';

const categories: ProductCategory[] = ['Lanches', 'Bebidas', 'Doces', 'Refeições'];

export default function Menu() {
  const { products, loading, error } = useProducts();
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => products.filter((product) =>
    (!category || product.category === category) &&
    `${product.name} ${product.description}`.toLowerCase().includes(search.toLowerCase()),
  ), [category, search, products]);

  return (
    <div className="page-shell">
      <Header />
      <main className="inner-page">
        <span className="eyebrow">FEITO PARA O SEU INTERVALO</span>
        <h1>Nosso cardápio</h1>
        <p className="muted">Encontre algo gostoso para aproveitar sua pausa.</p>
        <label className="search-box menu-search"><Search size={19}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar produto..." /></label>
        <div className="category-list menu-categories">
          {categories.map((item) => <CategoryCard key={item} category={item} selected={category === item} onClick={() => setCategory(category === item ? null : item)} />)}
        </div>
        <div className="section-heading menu-result-heading"><h2>{category ?? 'Todos os produtos'}</h2><span className="muted">{filtered.length} itens</span></div>
        {loading && <p>Carregando cardápio...</p>}{error && <p role="alert">{error} <button onClick={()=>window.location.reload()}>Tentar novamente</button></p>}
          <div className="product-grid">{filtered.map((product) => <ProductCard key={product.id} product={product} />)}</div>
        {!loading && !error && filtered.length === 0 && <p className="empty-state">Não encontramos produtos com essa busca.</p>}
      </main>
    </div>
  );
}
