import { Component, type ReactNode } from 'react';
export default class ErrorBoundary extends Component<{children: ReactNode},{failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="error-fallback" role="alert"><h1>Algo não saiu como esperado</h1><p>Recarregue a página para tentar novamente. Se você estava finalizando um pedido, confira o histórico antes de fazer outro.</p><button className="primary-button" onClick={()=>window.location.reload()}>Recarregar</button><a href="/">Voltar ao início</a></main>;
  }
}
