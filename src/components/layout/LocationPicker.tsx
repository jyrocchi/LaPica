import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LocateFixed, MapPin, X } from 'lucide-react';
import { useCatalog } from '../../app/context';
import { useGeo } from '../../hooks/useGeo';
import { placeLabel, useAppStore } from '../../stores/app';

export function LocationPicker() {
  const catalog = useCatalog();
  const { place, gps, setPlace } = useAppStore();
  const [region, setRegion] = useState(place.region);
  const [commune, setCommune] = useState(place.commune);
  const dialog = useRef<HTMLDialogElement>(null);
  const geo = useGeo();
  const [open, setOpen] = useState(false);
  const locationKind = gps ? 'Ubicación del dispositivo' : 'Ubicación seleccionada';
  const locationName = gps ? 'Mi ubicación' : placeLabel(place, catalog);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  return <>
    <button className="location-trigger" type="button" aria-labelledby="where-label where-action" aria-haspopup="dialog" onClick={() => {
      setRegion(place.region); setCommune(place.commune); setOpen(true);
    }}>
      <MapPin size={18} />
      <span id="where-label"><small>{locationKind}</small>{' '}<strong>{locationName}</strong></span>
      <span id="where-action" className="sr-only">Cambiar ubicación</span>
      <ChevronDown size={14} />
    </button>
    <dialog ref={dialog} className="dialog" onClose={() => setOpen(false)} aria-labelledby="location-title">
      <div className="dialog-heading"><h2 id="location-title">¿Dónde buscas?</h2><button type="button" className="icon-button" aria-label="Cerrar ubicación" onClick={() => setOpen(false)}><X size={20} /></button></div>
      <p>Elige una región o comuna para ver las picadas del sector.</p>
      <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        const next = catalog.places.find((item) => item.id === commune) ?? catalog.regions.find((item) => item.id === region);
        if (next) { setPlace({ region, commune, center: next.center }); setOpen(false); }
      }}>
        <label>Región<select value={region} onChange={(event) => { setRegion(event.target.value); setCommune(''); }}>
          {catalog.regions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>Comuna o ciudad<select value={commune} onChange={(event) => setCommune(event.target.value)}>
          <option value="">Toda la región</option>
          {catalog.places.filter((item) => item.region === region).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <button className="button primary" type="submit">Usar ubicación seleccionada</button>
        <button className="button secondary" type="button" disabled={geo.busy} onClick={async () => { if (await geo.locate()) setOpen(false); }}>
          <LocateFixed size={17} /> {geo.busy ? 'Buscando ubicación…' : 'Usar mi ubicación actual'}
        </button>
        {geo.error && <p className="field-error" role="alert">{geo.error}</p>}
      </form>
    </dialog>
  </>;
}
