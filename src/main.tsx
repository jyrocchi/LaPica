import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './app/App';
import { createRepository } from './repositories';

const root = createRoot(document.getElementById('root')!);
createRepository().then((repository) => root.render(<App repository={repository} />)).catch((error: unknown) => {
  root.render(<main className="page-shell"><h1>LaPicá no pudo iniciar</h1><p>{error instanceof Error ? error.message : 'Error de configuración.'}</p></main>);
});
