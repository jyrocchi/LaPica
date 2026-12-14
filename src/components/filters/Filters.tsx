import { useEffect, useId, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useCatalog } from '../../app/context';
import { payments, services } from '../../data/catalog';
import type { Filters as FilterValues, Sort } from '../../types/domain';
import { initialBudget, initialRadius, sortLabels } from '../../utils/discovery';

export function QuickSearch({ value, onSearch }: { value: string; onSearch: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft.trim() === value) return;
    const timer = window.setTimeout(() => onSearch(draft.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [draft, value, onSearch]);
  return <form className="search-field" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(draft.trim()); }}>
    <Search size={19} /><input value={draft} onChange={(event) => setDraft(event.target.value)} aria-label="Buscar establecimientos" placeholder="Busca una comida, local o comuna" maxLength={150} />
    {draft && <button type="button" className="icon-button" aria-label="Limpiar búsqueda" onClick={() => { setDraft(''); onSearch(''); }}><X size={16} /></button>}
  </form>;
}
export function Filters({ filters, update, clear, hasCenter }: { filters: FilterValues; update: (fields: Partial<FilterValues>) => void; clear: () => void; hasCenter: boolean }) {
  const [show, setShow] = useState(false);
  const catalog = useCatalog();
  const id = useId();
  return <div className="filters">
    <div className="filter-toolbar">
      <button className={`button secondary ${show ? 'active' : ''}`} type="button" aria-expanded={show} aria-controls={id} onClick={() => setShow(!show)}><SlidersHorizontal size={16} /> Filtros</button>
      <button className={`chip ${filters.open ? 'active' : ''}`} aria-pressed={filters.open} type="button" onClick={() => update({ open: !filters.open })}>Abierto ahora</button>
      <button className={`chip ${filters.promotion ? 'active' : ''}`} aria-pressed={filters.promotion} type="button" onClick={() => update({ promotion: !filters.promotion })}>Promos</button>
      <button className="text-button clear-filters" type="button" onClick={clear}>Limpiar filtros</button>
    </div>
    <div className="filter-fields" id={id} hidden={!show}>
      <label>Tipo de comida<select value={filters.category} onChange={(event) => update({ category: event.target.value })}><option value="">Todas</option>
        {catalog.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Tipo de establecimiento<select value={filters.type} onChange={(event) => update({ type: event.target.value })}><option value="">Todos</option>
        {catalog.types.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Región<select value={filters.region} onChange={(event) => update({ region: event.target.value, commune: '' })}><option value="">Todas</option>
        {catalog.regions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Comuna<select value={filters.commune} onChange={(event) => update({ commune: event.target.value })}><option value="">Todas</option>
        {catalog.places.filter((item) => !filters.region || item.region === filters.region).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Presupuesto máximo (CLP)<input type="number" min="1" max="1000000" placeholder={String(initialBudget)}
        value={filters.budget ?? ''} onChange={(event) => update({ budget: event.target.valueAsNumber || undefined })} /></label>
      <label>Distancia máxima (km)<input type="number" min="1" max="200" placeholder={String(initialRadius)} disabled={!hasCenter}
        value={filters.radius ?? ''} onChange={(event) => update({ radius: event.target.valueAsNumber || undefined })} /></label>
      <label>Calificación mínima<select value={filters.minimumRating ?? ''} onChange={(event) => update({ minimumRating: Number(event.target.value) || undefined })}>
        <option value="">Cualquiera</option>{[3, 3.5, 4, 4.5, 5].map((rating) => <option key={rating} value={rating}>{rating.toString().replace('.', ',')} estrellas</option>)}
      </select></label>
      <label>Opciones de comida<select value={filters.diet} onChange={(event) => update({ diet: event.target.value })}>
        <option value="">Cualquiera</option><option value="vegetariana">Vegetariana</option><option value="vegana">Vegana</option>
      </select></label>
      <label>Medio de pago<select value={filters.payment} onChange={(event) => update({ payment: event.target.value })}><option value="">Cualquiera</option>
        {payments.map((item) => <option key={item}>{item}</option>)}
      </select></label>
      <label>Modalidad<select value={filters.service} onChange={(event) => update({ service: event.target.value })}><option value="">Cualquiera</option>
        {services.map((item) => <option key={item}>{item}</option>)}
      </select></label>
    </div>
    <label className="sort-control">Ordenar por<select value={filters.sort} onChange={(event) => update({ sort: event.target.value as Sort })}>
      {Object.entries(sortLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
  </div>;
}
