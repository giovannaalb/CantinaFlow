import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { type ReactNode } from 'react';
import { useAuth } from './context/AuthContext';
import AuthPage from './pages/Auth/AuthPage';
import Admin from './pages/Admin/Admin';
import BottomNav from './components/BottomNav/BottomNav';
import Home from './pages/Home/Home';
import Menu from './pages/Menu/Menu';
import Cart from './pages/Cart/Cart';
import Orders from './pages/Orders/Orders';
import Profile from './pages/Profile/Profile';
import Checkout from './pages/Checkout/Checkout';

function Guard({children,role}:{children:ReactNode;role?:'Customer'|'Admin'}){const {user,loading}=useAuth();const location=useLocation();if(loading)return <main className="inner-page">Carregando sessão...</main>;if(!user)return <Navigate to="/login" state={{from:location.pathname}} replace/>;if(role&&user.role!==role)return <Navigate to={user.role==='Admin'?'/admin':'/perfil'} replace/>;return <>{children}</>;}
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cardapio" element={<Menu />} />
        <Route path="/carrinho" element={<Cart />} />
        <Route path="/finalizar" element={<Guard role="Customer"><Checkout /></Guard>} />
        <Route path="/pedidos" element={<Guard role="Customer"><Orders /></Guard>} />
        <Route path="/perfil" element={<Guard><Profile /></Guard>} />
        <Route path="/login" element={<AuthPage key="login"/>}/>
        <Route path="/cadastro" element={<AuthPage key="register" register/>}/>
        <Route path="/admin" element={<Guard role="Admin"><Admin/></Guard>}/>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </>
  );
}
