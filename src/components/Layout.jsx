import { Navbar } from './Navbar.jsx';
import { Footer } from './Footer.jsx';

export function Layout({
  activeSection,
  onSelectSection,
  onLogout,
  dataStatus,
  children,
}) {
  return (
    <div className="app-canvas flex min-h-screen flex-col text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        onLogout={onLogout}
        dataStatus={dataStatus}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10"
      >
        {children}
      </main>

      <Footer onSelectSection={onSelectSection} />
    </div>
  );
}
