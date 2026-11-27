import {useCart} from '../../context/CartContext';
import { House, LayoutGrid, ShoppingBasket, ReceiptText, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NavLink, useLocation } from 'react-router-dom';

const links = [
  { to: '/', label: 'Início', Icon: House, end: true },
  { to: '/cardapio', label: 'Cardápio', Icon: LayoutGrid },
  { to: '/carrinho', label: 'Carrinho', Icon: ShoppingBasket },
  { to: '/pedidos', label: 'Pedidos', Icon: ReceiptText },
  { to: '/perfil', label: 'Perfil', Icon: UserRound },
];

export default function BottomNav() {
  const {user}=useAuth();
  const {totalItems}=useCart();
  const location=useLocation();
  if(location.pathname === "/admin" && user?.role === "Admin") return null;
  const visible = user?.role === 'Admin' ? [{to:'/admin',label:'Admin',Icon:ReceiptText,end:true},{to:'/perfil',label:'Perfil',Icon:UserRound,end:false}] : links;
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {visible.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className={to==='/carrinho'?'nav-cart-icon':'nav-icon'}><Icon size={20} strokeWidth={1.8} />{to==='/carrinho'&&totalItems>0&&<b className="cart-badge">{totalItems}</b>}</span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
