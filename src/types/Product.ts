export type ProductCategory = 'Lanches' | 'Bebidas' | 'Doces' | 'Refeições';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  category: ProductCategory;
  image: string;
  popular?: boolean;
  stock?: number;
  available?: boolean;
}
