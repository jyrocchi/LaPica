import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../stores/theme';

export function ThemeToggle() {
  const dark = useTheme((theme) => theme.resolved === 'dark');
  const setPreference = useTheme((theme) => theme.setPreference);
  return <button className="icon-button theme-toggle" type="button" aria-label="Modo noche" aria-pressed={dark}
    title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo noche'} onClick={() => setPreference(dark ? 'light' : 'dark')}>
    {dark ? <Sun size={19} /> : <Moon size={19} />}
  </button>;
}

export function Appearance() {
  const preference = useTheme((theme) => theme.preference);
  const setPreference = useTheme((theme) => theme.setPreference);
  return <section className="surface settings-box" aria-labelledby="appearance-title">
    <h2 id="appearance-title">Apariencia</h2>
    <label>Tema de la aplicación
      <select value={preference} onChange={(event) => {
        const value = event.target.value;
        if (value === 'light' || value === 'dark' || value === 'system') setPreference(value);
      }}>
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Noche</option>
      </select>
    </label>
    <p className="hint">Sistema sigue la apariencia de tu dispositivo.</p>
  </section>;
}
