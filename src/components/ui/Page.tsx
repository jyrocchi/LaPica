import type { ReactNode } from 'react';
import { m } from 'motion/react';

export function Page({ title, eyebrow, description, children, className = '' }: {
  title: string; eyebrow?: string; description?: string; children: ReactNode; className?: string;
}) {
  return <m.section className={`page-shell ${className}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
    <header className="page-heading">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
    {children}
  </m.section>;
}

export function ErrorText({ message }: { message?: string }) {
  return message ? <span className="field-error" role="alert">{message}</span> : null;
}
