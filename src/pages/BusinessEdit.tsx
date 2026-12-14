import { useSearchParams } from 'react-router-dom';
import { useProfile } from '../app/context';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { BusinessEditor } from '../features/business/BusinessForms';
import { useManagedSelection } from '../features/business/managed';

export default function BusinessEdit() {
  const { managed, item } = useManagedSelection();
  const profile = useProfile();
  const [params] = useSearchParams();
  const admin = profile.data?.role === 'administrador' && params.get('admin') === '1';
  const creating = admin && params.get('nuevo') === '1';
  return <Page title={creating ? 'Crear establecimiento' : 'Editar establecimiento'} eyebrow="GESTIÓN DE LOCALES" className="narrow">
    {creating ? <BusinessEditor key="new" admin /> : managed.isPending ? <Skeleton /> : item ? <BusinessEditor key={item.id} item={item} admin={admin} /> :
      <Empty title="No encontramos un local editable" text="Elige uno de tus negocios autorizados." to="/negocio" action="Mis negocios" />}
  </Page>;
}
