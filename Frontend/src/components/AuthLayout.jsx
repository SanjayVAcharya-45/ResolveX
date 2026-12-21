import { CheckCircle2, ClipboardList, ShieldCheck, Wrench } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: ClipboardList,
    title: 'Structured Issue Reporting',
    description: 'Log facility and IT incidents with clear category, location, and priority.',
  },
  {
    icon: Wrench,
    title: 'Technician Assignment',
    description: 'Route issues directly to specialists and track progress from open to resolved.',
  },
  {
    icon: CheckCircle2,
    title: 'Transparent Resolution',
    description: 'Keep reporters, technicians, and administrators aligned with live status updates.',
  },
];

function AuthLayout({ badge, title, subtitle, wide = false, children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel" aria-label="ResolveX Overview">
        <div className="brand-header">
          <div className="brand-logo" aria-hidden="true">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="brand-name">ResolveX</div>
            <div className="brand-tagline">Issue Management Platform</div>
          </div>
        </div>

        <div className="brand-body">
          <h1 className="brand-title">
            Smart Issue Reporting &amp; Resolution Platform
          </h1>
          <p className="brand-description">
            Centralize incident intake, streamline technician workflows, and resolve
            operational bottlenecks faster across every department.
          </p>

          <ul className="feature-list">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="feature-item">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <div>
                    <div className="feature-title">{item.title}</div>
                    <div className="feature-text">{item.description}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="brand-footer">
          &copy; {new Date().getFullYear()} ResolveX. Built for reliable issue resolution.
        </footer>
      </aside>

      <main className="auth-form-panel">
        <section className={`auth-card${wide ? ' auth-card--wide' : ''}`}>
          <header className="auth-card-header">
            {badge && <div className="auth-badge">{badge}</div>}
            <h2 className="auth-title">{title}</h2>
            <p className="auth-subtitle">{subtitle}</p>
          </header>

          {children}
        </section>
      </main>
    </div>
  );
}

export default AuthLayout;
