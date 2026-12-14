import { ArrowRight, CircleAlert, CircleCheck, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../stores/app';

export function Empty({ title, text, to, action, error = false }: { title: string; text: string; to?: string; action?: string; error?: boolean }) {
  return <div className="empty">
    <img src={`/illustrations/${error ? 'error' : 'empty'}.svg`} alt="" width="220" height="140" />
    <h2>{title}</h2><p>{text}</p>
    {to && <Link className="button primary" to={to}>{action}<ArrowRight size={17} /></Link>}
  </div>;
}

export function Skeleton() {
  return <div className="skeleton-grid" role="status" aria-label="Cargando">
    {[1, 2, 3].map((index) => <div key={index} className="skeleton" />)}
  </div>;
}

export function Toast() {
  const toast = useAppStore((state) => state.toast);
  const clear = useAppStore((state) => state.clearToast);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(clear, 4300);
    return () => window.clearTimeout(timer);
  }, [toast, clear]);
  return <div className="toast-host" aria-live="polite">
    <AnimatePresence>
      {toast && <m.div key={toast.id} className={`toast ${toast.kind}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
        {toast.kind === 'error' ? <CircleAlert size={20} /> : <CircleCheck size={20} />}
        <span>{toast.message}</span><button className="icon-button" type="button" aria-label="Cerrar aviso" onClick={clear}><X size={17} /></button>
      </m.div>}
    </AnimatePresence>
  </div>;
}
