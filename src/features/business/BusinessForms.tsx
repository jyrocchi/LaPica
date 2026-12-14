import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarPlus, Plus, Save, Trash2 } from 'lucide-react';
import { useAction, useCanWrite, useProfile, useRepository } from '../../app/context';
import { FoodImage } from '../../components/establishments/Card';
import { PlaceFields } from '../../components/establishments/PlaceFields';
import { ErrorText } from '../../components/ui/Page';
import { payments, services } from '../../data/catalog';
import { useDraft } from '../../hooks/useDraft';
import { useAppStore } from '../../stores/app';
import type { Establishment, EstablishmentInput, Promotion } from '../../types/domain';
import { establishmentSchema, imageTypes, promotionSchema } from '../../utils/forms';
import { readLocal } from '../../utils/storage';
import { localDateTime } from '../../utils/dates';
import { hasBusinessPlan } from '../../utils/plans';

const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const nullableNumber = (value: string) => value === '' ? null : Number(value);
const freeFields = { phone: '', whatsapp: '', instagram: '', website: '', hours: [] };
export function SelectBusiness({ items, value, onChange }: { items: Establishment[]; value: string; onChange: (id: string) => void }) {
  return <label className="select-business">Selecciona un negocio<select value={value} onChange={(event) => onChange(event.target.value)}>
    {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
  </select></label>;
}

export function BusinessEditor({ item, admin = false }: { item?: Establishment; admin?: boolean }) {
  const repository = useRepository();
  const profile = useProfile();
  const canWrite = useCanWrite();
  const place = useAppStore((state) => state.place);
  const navigate = useNavigate();
  const premium = hasBusinessPlan(item);
  const key = `lapica:draft:local:${repository.mode}:${profile.data?.id}:${item?.id ?? 'nuevo'}`;
  const defaults: EstablishmentInput = item ? {
    name: item.name, description: item.description, type: item.type, categories: item.categories,
    region: item.region, commune: item.commune, position: item.position, address: item.address,
    minimumPrice: item.minimumPrice, maximumPrice: item.maximumPrice, hours: item.hours, menu: item.menu,
    phone: item.phone, whatsapp: item.whatsapp, instagram: item.instagram, website: item.website,
    payments: item.payments, services: item.services, timezone: item.timezone,
  } : {
    name: '', description: '', type: '', categories: [], region: place.region, commune: place.commune,
    position: place.center, address: '', minimumPrice: null, maximumPrice: null, hours: [], menu: [],
    phone: '', whatsapp: '', instagram: '', website: '', payments: [], services: [], timezone: 'America/Santiago',
  };
  const draft = readLocal(key, defaults);
  const form = useForm({ resolver: zodResolver(establishmentSchema), defaultValues: premium ? draft : { ...draft, ...freeFields } });
  const hours = useFieldArray({ control: form.control, name: 'hours' });
  const menu = useFieldArray({ control: form.control, name: 'menu' });
  useDraft(key, form.watch);
  const submit = useAction(async (data: EstablishmentInput) => {
    await repository.save(item?.id ?? null, premium ? data : { ...data, ...freeFields });
    form.reset(data);
    localStorage.removeItem(key);
    navigate(admin ? '/admin/locales' : `/negocio${item ? `?id=${item.id}` : ''}`);
  }, 'Local guardado.');
  const errors = form.formState.errors;
  return <form className="surface form-panel form-stack" onSubmit={form.handleSubmit((data) => submit.mutate(data))} noValidate>
    <PlaceFields register={form.register} setValue={form.setValue}
      errors={errors} region={form.watch('region')} />
    <div className="field-grid">
      <label>Precio mínimo por persona (CLP)<input type="number" min="0" {...form.register('minimumPrice', { setValueAs: nullableNumber })} /><ErrorText message={errors.minimumPrice?.message} /></label>
      <label>Precio máximo por persona (CLP)<input type="number" min="0" {...form.register('maximumPrice', { setValueAs: nullableNumber })} /><ErrorText message={errors.maximumPrice?.message} /></label>
      {premium && <><label>Teléfono comercial<input type="tel" {...form.register('phone')} /><ErrorText message={errors.phone?.message} /></label>
      <label>WhatsApp comercial<input type="tel" {...form.register('whatsapp')} /><ErrorText message={errors.whatsapp?.message} /></label>
      <label>Instagram<input type="url" {...form.register('instagram')} /><ErrorText message={errors.instagram?.message} /></label>
      <label>Sitio web<input type="url" {...form.register('website')} /><ErrorText message={errors.website?.message} /></label></>}
      <label>Medios de pago<select multiple size={4} {...form.register('payments')}>{payments.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
      <label>Modalidad<select multiple size={3} {...form.register('services')}>{services.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
      <label>Zona horaria<select {...form.register('timezone')}>
        <option value="America/Santiago">Chile continental (Santiago)</option><option value="America/Coyhaique">Aysén</option>
        <option value="America/Punta_Arenas">Magallanes</option><option value="Pacific/Easter">Rapa Nui</option>
      </select><ErrorText message={errors.timezone?.message} /></label>
    </div>
    {premium && <fieldset className="form-stack">
      <legend>Horarios</legend><p className="hint">Si el cierre es anterior a la apertura, termina al día siguiente.</p>
      {hours.fields.map((field, index) => <div className="repeat-row" key={field.id}>
        <label>Día<select {...form.register(`hours.${index}.day`, { valueAsNumber: true })}>{days.map((day, number) => <option key={day} value={number}>{day}</option>)}</select></label>
        <label>Desde<input type="time" {...form.register(`hours.${index}.opens`)} /><ErrorText message={errors.hours?.[index]?.opens?.message} /></label>
        <label>Hasta<input type="time" {...form.register(`hours.${index}.closes`)} /><ErrorText message={errors.hours?.[index]?.closes?.message} /></label>
        <button type="button" className="icon-button" aria-label={`Eliminar horario ${index + 1}`} onClick={() => hours.remove(index)}><Trash2 size={17} /></button>
      </div>)}
      <button type="button" className="button secondary" disabled={hours.fields.length >= 35} onClick={() => hours.append({ day: 1, opens: '10:00', closes: '20:00' })}><Plus size={17} /> Agregar horario</button>
    </fieldset>}
    <fieldset className="form-stack">
      <legend>Menú destacado</legend>
      {menu.fields.map((field, index) => <div className="repeat-row" key={field.id}>
        <label>Producto<input {...form.register(`menu.${index}.name`)} /><ErrorText message={errors.menu?.[index]?.name?.message} /></label>
        <label>Precio (CLP)<input type="number" min="0" {...form.register(`menu.${index}.price`, { valueAsNumber: true })} /><ErrorText message={errors.menu?.[index]?.price?.message} /></label>
        <button type="button" className="icon-button" aria-label={`Eliminar producto ${index + 1}`} onClick={() => menu.remove(index)}><Trash2 size={17} /></button>
      </div>)}
      <button type="button" className="button secondary" disabled={menu.fields.length >= 50} onClick={() => menu.append({ name: '', price: 0 })}><Plus size={17} /> Agregar producto</button>
    </fieldset>
    {!canWrite && <p className="notice">Sin conexión. Tu borrador se conserva en el dispositivo.</p>}
    <div className="actions"><button type="submit" className="button primary" disabled={!canWrite || submit.isPending}><Save size={17} /> Guardar establecimiento</button>
      <Link className="button secondary" to={admin ? '/admin/locales' : '/negocio'}>Volver</Link></div>
  </form>;
}

export function PromotionsEditor({ item }: { item: Establishment }) {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const [promo, setPromo] = useState<Promotion>();
  const save = useAction(async (data: FormData) => {
    const validated = promotionSchema.safeParse({
      id: promo?.id ?? crypto.randomUUID(), title: data.get('title'), description: data.get('description'),
      startsAt: new Date(String(data.get('start'))).toISOString(), expiresAt: new Date(String(data.get('end'))).toISOString(),
    });
    if (!validated.success) throw new Error(validated.error.issues[0].message);
    await repository.savePromotion(item.id, validated.data);
    setPromo(undefined);
  }, 'Promoción guardada.');
  const remove = useAction((id: string) => repository.removePromotion(item.id, id), 'Promoción eliminada.');
  return <section className="surface detail-block">
    <h2><CalendarPlus size={20} /> Promociones</h2>
    {item.promotions.length === 0 && <p>Aún no has publicado promociones.</p>}
    <ul className="lined-list">{item.promotions.map((entry) => <li key={entry.id}><span>{entry.title}</span><div className="actions">
      <button className="text-button" type="button" onClick={() => setPromo(entry)}>Editar</button>
      <button type="button" className="icon-button" disabled={!canWrite || remove.isPending} aria-label={`Eliminar ${entry.title}`} onClick={() => remove.mutate(entry.id)}><Trash2 size={17} /></button>
    </div></li>)}</ul>
    <form key={promo?.id ?? 'new'} className="form-stack inline-form" onSubmit={(event) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
      <h3>{promo ? 'Editar promoción' : 'Nueva promoción'}</h3>
      <label>Título<input name="title" required minLength={3} maxLength={100} defaultValue={promo?.title} /></label>
      <label>Detalle<textarea name="description" required minLength={5} maxLength={500} defaultValue={promo?.description} /></label>
      <div className="field-grid">
        <label>Comienza<input name="start" type="datetime-local" required defaultValue={localDateTime(promo?.startsAt ?? Date.now())} /></label>
        <label>Termina<input name="end" type="datetime-local" required defaultValue={localDateTime(promo?.expiresAt ?? Date.now() + 86_400_000)} /></label>
      </div>
      <div className="actions"><button type="submit" className="button primary" disabled={!canWrite || save.isPending}>Guardar promoción</button>
        {promo && <button className="button secondary" type="button" onClick={() => setPromo(undefined)}>Cancelar</button>}</div>
    </form>
  </section>;
}

export function ImagesEditor({ item }: { item: Establishment }) {
  const repository = useRepository();
  const canWrite = useCanWrite();
  const upload = useAction((file: File) => repository.uploadImage(item.id, file), 'Foto agregada.');
  const remove = useAction((url: string) => repository.removeImage(item.id, url), 'Foto eliminada.');
  return <section className="surface detail-block">
    <h2>Fotografías</h2><div className="manage-photos">{item.images.map((url) => <div key={url}>
      <FoodImage src={url} /><button className="button secondary" type="button" disabled={!canWrite || remove.isPending} onClick={() => remove.mutate(url)}><Trash2 size={15} /> Quitar foto</button>
    </div>)}</div>
    <label>Agregar fotografía<input type="file" accept={imageTypes.join(',')} disabled={!canWrite || upload.isPending} onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      if (file) upload.mutate(file);
      event.currentTarget.value = '';
    }} /></label><p className="hint">JPEG, PNG, WebP o AVIF de hasta 4 MB.</p>
  </section>;
}
