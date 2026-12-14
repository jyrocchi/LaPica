import type { FieldErrors, FieldPath, RegisterOptions, UseFormRegisterReturn } from 'react-hook-form';
import { useCatalog } from '../../app/context';
import type { SuggestionInput } from '../../types/domain';
import { ErrorText } from '../ui/Page';

export function PlaceFields({ register, setValue, errors, region }: {
  register: <Name extends FieldPath<SuggestionInput>>(name: Name, options?: Pick<RegisterOptions<SuggestionInput, Name>, 'onChange' | 'valueAsNumber'>) => UseFormRegisterReturn<Name>;
  setValue: { (name: 'commune', value: string): void; (name: 'position', value: SuggestionInput['position']): void };
  errors: FieldErrors<SuggestionInput>; region: string;
}) {
  const catalog = useCatalog();
  return <>
    <label>Nombre del local<input {...register('name')} /><ErrorText message={errors.name?.message} /></label>
    <label>Descripción<textarea rows={3} {...register('description')} /><ErrorText message={errors.description?.message} /></label>
    <div className="field-grid">
      <label>Tipo de establecimiento<select {...register('type')}><option value="">Elige un tipo</option>
        {catalog.types.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select><ErrorText message={errors.type?.message} /></label>
      <label>Categorías de comida<select multiple size={5} {...register('categories')}>
        {catalog.categories.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select><small>Puedes elegir más de una.</small><ErrorText message={errors.categories?.message} /></label>
      <label>Región<select {...register('region', { onChange: (event) => {
        setValue('commune', '');
        const next = catalog.regions.find((entry) => entry.id === event.target.value);
        if (next) setValue('position', next.center);
      } })}><option value="">Elige una región</option>
        {catalog.regions.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select><ErrorText message={errors.region?.message} /></label>
      <label>Comuna<select {...register('commune', { onChange: (event) => {
        const next = catalog.places.find((entry) => entry.id === event.target.value);
        if (next) setValue('position', next.center);
      } })}><option value="">Elige una comuna</option>
        {catalog.places.filter((entry) => entry.region === region).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </select><ErrorText message={errors.commune?.message} /></label>
    </div>
    <label>Dirección o referencia<input placeholder="Ej. a un costado de la plaza" {...register('address')} /><ErrorText message={errors.address?.message} /></label>
    <div className="field-grid">
      <label>Longitud<input type="number" step="any" {...register('position.0', { valueAsNumber: true })} /><ErrorText message={errors.position?.[0]?.message} /></label>
      <label>Latitud<input type="number" step="any" {...register('position.1', { valueAsNumber: true })} /><ErrorText message={errors.position?.[1]?.message} /></label>
    </div>
  </>;
}
