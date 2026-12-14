import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '../components/ui/Page';
import { money } from '../utils/discovery';

const free = ['Presencia en el mapa', 'Ficha del establecimiento', 'Ubicación del carrito'];
const business = ['Todo lo del plan gratuito', 'Información de contacto', 'Horarios de atención', 'Fotografías del local', 'Promociones personalizadas'];

export default function Plans() {
  return <Page title="Planes para negocios" eyebrow="PROMOCIONA TU PICÁ"
    description="Explorar LaPicá es gratis. Si tienes un local o carrito, elige cómo quieres mostrarlo en el mapa.">
    <div className="plan-grid">
      <section className="surface settings-box plan-card">
        <h2>Plan gratuito</h2>
        <p className="plan-price"><strong>{money(0)}</strong> CLP</p>
        <p>Presencia básica.</p>
        <ul>{free.map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul>
        <Link to="/aportar" className="button secondary">Elegir plan gratuito</Link>
      </section>
      <section className="surface settings-box plan-card plan-business">
        <h2>Plan Negocio</h2>
        <p className="plan-price"><strong>{money(2999)}</strong> CLP/mes</p>
        <p>Más formas de mostrar tu local.</p>
        <ul>{business.map((feature) => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul>
        <p className="hint">Próximamente: estadísticas de visitas y menú digital con QR.</p>
        <button type="button" className="button primary" disabled>Contáctame</button>
        <small className="hint">Contacto por habilitar.</small>
      </section>
    </div>
  </Page>;
}
