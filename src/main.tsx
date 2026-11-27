import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { OrderUpdatesProvider } from './context/OrderUpdatesContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary><BrowserRouter>
      <AuthProvider><CartProvider>
        <OrderUpdatesProvider><App /></OrderUpdatesProvider>
      </CartProvider></AuthProvider>
    </BrowserRouter></ErrorBoundary>
  </React.StrictMode>,
);
