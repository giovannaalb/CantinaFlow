import { Coffee, Sandwich, CakeSlice, Salad } from 'lucide-react';
import type { ProductCategory } from '../../types/Product';

const categoryIcons = {
  Lanches: Sandwich,
  Bebidas: Coffee,
  Doces: CakeSlice,
  Refeições: Salad,
};

export default function CategoryCard({
  category,
  selected,
  onClick,
}: {
  category: ProductCategory;
  selected?: boolean;
  onClick: () => void;
}) {
  const Icon = categoryIcons[category];
  return (
    <button className={`category-card ${selected ? 'selected' : ''}`} onClick={onClick}>
      <span className="category-icon"><Icon size={22} /></span>
      <span>{category}</span>
    </button>
  );
}
