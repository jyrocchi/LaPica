import { Page } from '../components/ui/Page';

export default function Legal({ terms = false }: { terms?: boolean }) {
  return <Page eyebrow="INFORMACIÓN" title={terms ? 'Términos de uso' : 'Privacidad'} description="Versión provisional para pruebas de LaPicá." className="narrow">
    <div className="surface detail-block legal">
      {terms ? <>
        <h2>Explorar y aportar</h2><p>LaPicá facilita el descubrimiento de establecimientos. Los horarios, precios y promociones pueden cambiar. Confirma los datos con el negocio antes de desplazarte.</p>
        <h2>Aportes y moderación</h2><p>Comparte información que puedas publicar y que se refiera al local. Las sugerencias requieren aprobación; las reseñas y los reportes pueden ser moderados.</p>
        <h2>Modo DEMO</h2><p>Los locales, precios y ubicaciones de prueba son ficticios y no constituyen ofertas comerciales.</p>
      </> : <>
        <h2>Ubicación</h2><p>Se solicita la ubicación del dispositivo solo cuando tocas el botón para usarla. Se utiliza durante la sesión y puedes usar una comuna seleccionada en su lugar.</p>
        <h2>Datos locales</h2><p>En DEMO, los cambios y aportes quedan en este navegador. Puedes reiniciarlos desde Perfil. La interfaz instalada guarda recursos públicos para funcionar con conectividad limitada.</p>
        <h2>Solicitudes</h2><p>Al enviar una solicitud en LIVE, se guardan el RUT, nombre, empresa y motivo para revisión administrativa. No se publican en el mapa ni se guardan como borrador en el navegador. En DEMO, usa solo datos ficticios.</p>
        <h2>Cuenta LIVE</h2><p>Si ya tienes una cuenta, se guardan el correo, nombre visible y actividad asociada con ella. Los datos de autenticación y administración no se almacenan en la caché del service worker.</p>
      </>}
    </div>
  </Page>;
}
