import { Component } from 'react';

// Ako neka stranica pukne, umesto prazne stranice prikaži poruku i dugme za osvežavanje.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Nešto je pošlo naopako</h1>
          <p className="muted">Stranica se nije učitala kako treba.</p>
          <button className="btn pri" onClick={() => window.location.reload()}>Osveži stranicu</button>
        </div>
      </div>
    );
  }
}
