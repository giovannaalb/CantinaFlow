import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../../components/Header/Header';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
export default function Profile(){const {user,logout}=useAuth();const {clearCart}=useCart();const navigate=useNavigate();const [error,setError]=useState('');return <div className="page-shell"><Header/><main className="inner-page narrow-page"><span className="eyebrow">SUA CONTA</span><h1>Meu perfil</h1><section className="form-card"><h2>{user?.name}</h2><p>{user?.email}</p><p className="muted">{user?.role==='Admin'?'Administrador':'Cliente'}</p>{user?.role==='Admin'&&<Link className="primary-button" to="/admin">Área administrativa</Link>}<button className="primary-button checkout-button" onClick={async()=>{try{await logout();clearCart();navigate('/login',{replace:true});}catch(e){setError(e instanceof Error?e.message:'Não foi possível sair.');}}}>Sair da conta</button>{error&&<p role="alert">{error}</p>}</section></main></div>}
