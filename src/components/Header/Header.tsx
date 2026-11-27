import { Bell, UserRound, Utensils } from 'lucide-react';
import { useOrderUpdates } from '../../context/OrderUpdatesContext';
import { Link } from 'react-router-dom';


export default function Header() {
  const {unread,markRead}=useOrderUpdates();


  return (
    <header className="site-header">
      <Link to="/" className="brand" aria-label="Cantina - página inicial">
        <span className="brand-name"><Utensils size={23}/> CANTINA<span>.</span></span>
        <span className="brand-tagline">SEU INTERVALO, MAIS PRÁTICO.</span>
      </Link>
      <div className="header-actions">
        <Link to="/pedidos" className="icon-button" aria-label={unread?`Consultar pedidos, ${unread} atualizações` : "Consultar pedidos"} onClick={markRead}>
          <Bell size={19} />{unread>0&&<b className="cart-badge">{unread>99?'99+':unread}</b>}
        </Link>
        <Link to="/perfil" className="icon-button cart-shortcut" aria-label="Perfil">
          <UserRound size={19} />
          
        </Link>
      </div>
    </header>
  );
}
