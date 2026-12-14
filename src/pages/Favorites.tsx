import { useProfile } from '../app/context';
import { EstablishmentCard } from '../components/establishments/Card';
import { Empty, Skeleton } from '../components/ui/Feedback';
import { Page } from '../components/ui/Page';
import { useFavorites } from '../features/discovery/queries';

export default function Favorites() {
  const profile = useProfile();
  const favorites = useFavorites(profile.data?.id);
  const items = favorites.data?.items ?? [];
  return <Page eyebrow="PARA VOLVER" title="Tus guardados" description="Todas esas picadas a las que quieres volver.">
    {favorites.data?.syncedAt && <p className="notice">Última sincronización: {new Date(favorites.data.syncedAt).toLocaleString('es-CL')}</p>}
    {favorites.isError || profile.isError && !favorites.data ? <Empty error title="No pudimos cargar tus guardados" text="Conéctate y vuelve a intentarlo." /> :
      profile.isPending && !favorites.data || favorites.isFetching && !favorites.data ? <Skeleton /> :
        items.length ? <div className="food-grid">{items.map((item) => <EstablishmentCard key={item.id} item={item} offline={Boolean(favorites.data?.syncedAt)} />)}</div> :
          <Empty title="Aún no tienes picadas guardadas" text={profile.data ? 'Toca el corazón en una ficha para guardarla aquí.' : 'Inicia sesión para guardar tus favoritas.'}
            to={profile.data ? '/explorar' : '/login'} action={profile.data ? 'Explorar picadas' : 'Iniciar sesión'} />}
  </Page>;
}
