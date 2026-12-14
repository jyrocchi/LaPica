import { LocateFixed, MapPin, Power } from 'lucide-react';
import { useState } from 'react';
import { useAction, useCanWrite, useRepository } from '../app/context';
import { Status } from '../components/establishments/Card';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { SelectBusiness } from '../features/business/BusinessForms';
import { useManagedSelection } from '../features/business/managed';
import { getLocation } from '../hooks/useGeo';
import { useMinute } from '../hooks/useMinute';
import type { Establishment, Point, Session } from '../types/domain';
import { isSessionActive } from '../utils/discovery';
import { sessionSchema } from '../utils/forms';
import { localDateTime } from '../utils/dates';

function Journey({ item }: { item: Establishment }) {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const active = isSessionActive(item);
  const [position, setPosition] = useState<[string, string]>(() => (active ? item.session!.position : item.position).map(String) as [string, string]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [endTime, setEndTime] = useState(() => localDateTime(active ? item.session!.expiresAt : Date.now() + 4 * 3_600_000));
  const save = useAction((session: Session) => repository.session(item.id, session), 'Ubicación activa publicada.');
  const end = useAction(() => repository.session(item.id, null), 'Jornada finalizada.');
  useMinute();
  return <section className="surface form-panel">
    <h2>{item.name}</h2><p>Ubicación habitual: {item.address || 'No informado'}</p><Status item={item} />
    {item.session && <p className="hint">Última confirmación: {new Date(item.session.startedAt).toLocaleString('es-CL', { timeZone: item.timezone })}{active ? ` · Hasta las ${new Date(item.session.expiresAt).toLocaleTimeString('es-CL', { timeZone: item.timezone, hour: '2-digit', minute: '2-digit' })}` : ''}</p>}
    <form className="form-stack inline-form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const now = Date.now();
      const point: Point = position.map(Number) as Point;
      const expires = Date.parse(endTime);
      if (!Number.isFinite(expires) || expires <= now || expires - now > 86_400_000) {
        setError('El término debe ser posterior a ahora y dentro de las próximas 24 horas.');
        return;
      }
      const checked = sessionSchema.safeParse({
        position: point, startedAt: new Date(now).toISOString(), expiresAt: new Date(expires).toISOString(), event: data.has('event'),
      });
      if (!checked.success) { setError(checked.error.issues[0].message); return; }
      setError('');
      save.mutate(checked.data);
    }}>
      <div className="field-grid">
        <label>Longitud activa<input required type="number" min="-180" max="180" step="any" value={position[0]} onChange={(event) => setPosition([event.target.value, position[1]])} /></label>
        <label>Latitud activa<input required type="number" min="-90" max="90" step="any" value={position[1]} onChange={(event) => setPosition([position[0], event.target.value])} /></label>
      </div>
      <button className="button secondary" type="button" disabled={busy} onClick={async () => {
        setBusy(true); setError('');
        try { setPosition((await getLocation()).map(String) as [string, string]); }
        catch (error) { setError(error instanceof Error ? error.message : 'No pudimos obtener tu ubicación.'); }
        finally { setBusy(false); }
      }}><LocateFixed size={17} /> Obtener ubicación por GPS</button>
      <label>Término de la jornada<input type="datetime-local" required value={endTime} onChange={(event) => setEndTime(event.target.value)} />
        <small>Usa la hora de este dispositivo. La ficha se muestra en la zona horaria del local.</small>
      </label>
      <label className="check"><input name="event" type="checkbox" defaultChecked={Boolean(item.session?.event && active)} /> Evento temporal</label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button primary" type="submit" disabled={!canWrite || save.isPending || end.isPending}><MapPin size={18} />{active ? 'Actualizar ubicación' : 'Publicar ubicación activa'}</button>
        {active && <button className="button danger" type="button" disabled={!canWrite || save.isPending || end.isPending} onClick={() => end.mutate()}><Power size={17} /> Finalizar jornada</button>}
      </div>
    </form>
  </section>;
}

export default function BusinessLocation() {
  const { managed, items, item, select } = useManagedSelection(true);
  return <Page title="Jornada de atención" eyebrow="UBICACIÓN ACTIVA" description="Publica dónde estás y hasta cuándo atenderás." className="narrow">
    {managed.isPending ? <Skeleton /> : item ? <><SelectBusiness items={items} value={item.id} onChange={select} /><Journey key={item.id} item={item} /></> :
      <Empty title="No tienes un carrito seleccionado" text="Elige un negocio móvil autorizado." to="/negocio" action="Volver a mi negocio" />}
  </Page>;
}
