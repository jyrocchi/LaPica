import { lazy, useEffect } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { LazyMotion, MotionConfig } from 'motion/react';
import { Layout } from '../components/layout/Layout';
import { Empty, Skeleton } from '../components/ui/Feedback';
import Home from '../pages/Home';
import type { Repository } from '../repositories/repository';
import type { Role } from '../types/domain';
import { RepositoryContext, useProfile, useRepository } from './context';

const Explore = lazy(() => import('../pages/Explore'));
const Detail = lazy(() => import('../pages/Detail'));
const Favorites = lazy(() => import('../pages/Favorites'));
const Suggest = lazy(() => import('../pages/Suggest'));
const Profile = lazy(() => import('../pages/Profile'));
const Auth = lazy(() => import('../pages/Auth'));
const Promotions = lazy(() => import('../pages/Promotions'));
const Business = lazy(() => import('../pages/Business'));
const Plans = lazy(() => import('../pages/Plans'));
const BusinessEdit = lazy(() => import('../pages/BusinessEdit'));
const BusinessLocation = lazy(() => import('../pages/BusinessLocation'));
const Admin = lazy(() => import('../pages/Admin'));
const AdminPlaces = lazy(() => import('../pages/AdminPlaces'));
const AdminSuggestions = lazy(() => import('../pages/AdminSuggestions'));
const AdminRequests = lazy(() => import('../pages/AdminRequests'));
const Legal = lazy(() => import('../pages/Legal'));

function Guard({ roles }: { roles?: Role[] }) {
  const profile = useProfile();
  const location = useLocation();
  if (profile.isPending || profile.isFetching && !profile.data) return <Skeleton />;
  if (profile.isError) return <Empty error title="No pudimos comprobar tu sesión" text="Revisa la conexión e inténtalo nuevamente." />;
  if (!profile.data) return <Navigate replace to="/login" state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(profile.data.role)) return <Navigate replace to="/perfil" state={{ forbidden: true }} />;
  return <Outlet />;
}

function AuthEvents() {
  const repository = useRepository();
  const queryClient = useQueryClient();
  useEffect(() => repository.watchAuth(() => {
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    queryClient.removeQueries({ queryKey: ['managed'], type: 'inactive' });
    queryClient.removeQueries({ queryKey: ['admin'], type: 'inactive' });
  }), [queryClient, repository]);
  return null;
}

const businessRoles: Role[] = ['propietario', 'administrador'];
const adminRoles: Role[] = ['administrador'];
const loadAnimations = () => import('./animations').then((module) => module.default);

export function App({ repository }: { repository: Repository }) {
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: 1, staleTime: 20_000, networkMode: repository.mode === 'demo' ? 'always' : 'offlineFirst' },
  } });
  return <RepositoryContext.Provider value={repository}>
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user" transition={{ duration: .24 }}>
        <LazyMotion features={loadAnimations}>
        <BrowserRouter>
          <AuthEvents />
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="/explorar" element={<Explore />} />
                <Route path="/local/:slug" element={<Detail />} />
                <Route path="/guardados" element={<Favorites />} />
                <Route path="/promociones" element={<Promotions />} />
                <Route path="/planes" element={<Plans />} />
                <Route path="/perfil" element={<Profile />} />
                <Route path="/login" element={<Auth />} />
                <Route path="/registro" element={<Navigate replace to="/login" />} />
                <Route path="/aportar" element={<Suggest />} />
                <Route element={<Guard roles={businessRoles} />}>
                  <Route path="/negocio" element={<Business />} />
                  <Route path="/negocio/editar" element={<BusinessEdit />} />
                  <Route path="/negocio/ubicacion" element={<BusinessLocation />} />
                </Route>
                <Route element={<Guard roles={adminRoles} />}>
                  <Route path="/admin" element={<Admin />} />
                  <Route path="/admin/locales" element={<AdminPlaces />} />
                  <Route path="/admin/sugerencias" element={<AdminSuggestions />} />
                  <Route path="/admin/solicitudes" element={<AdminRequests />} />
                </Route>
                <Route path="/privacidad" element={<Legal />} />
                <Route path="/terminos" element={<Legal terms />} />
                <Route path="*" element={<Empty title="Esta picá no está en el mapa" text="La página que buscas no existe." to="/" action="Volver al inicio" error />} />
              </Route>
            </Routes>
        </BrowserRouter>
        </LazyMotion>
      </MotionConfig>
    </QueryClientProvider>
  </RepositoryContext.Provider>;
}
