import { NavLink, Outlet } from 'react-router-dom';
import { Icon } from './ui.jsx';

/** Sidebar on desktop, scrolling bottom bar on phones. links: [path, icon, label, urdu]. */
export default function Shell({ subtitle, links, header, footer, context }) {
  return (
    <div className="flex min-h-screen print:block">
      <aside className="sticky top-0 print:!hidden hidden h-screen w-[248px] shrink-0 flex-col justify-between gap-gutter-lg overflow-y-auto bg-deep-navy p-gutter-lg text-light-on-primary lg:flex">
        <div className="flex flex-col gap-gutter-xl">
          <div className="flex items-center gap-gutter-md">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-water-blue text-deep-navy"><Icon name="water_drop" className="text-headline-md" /></span>
            <div>
              <div className="font-headline text-title-lg">Paani Alert</div>
              <div className="font-label text-label-md text-water-blue-container">{subtitle}</div>
            </div>
          </div>
          <nav aria-label="Main navigation" className="flex flex-col gap-gutter-xs">
            {links.map(([to, icon, label, urdu]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => `flex items-center gap-gutter-md rounded-md px-gutter-md py-gutter-sm ${isActive ? 'bg-light-primary-container text-deep-navy' : 'hover:bg-light-on-primary-container'}`}>
                <Icon name={icon} className="text-title-lg" />
                <span className="flex flex-col">
                  <span className="font-label text-label-lg">{label}</span>
                  {urdu && <span className="font-label text-label-md opacity-80">{urdu}</span>}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>
        {footer}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="print:!hidden flex min-h-[72px] flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm lg:px-gutter-xl">{header}</header>
        <main className="p-gutter-md lg:p-gutter-xl"><Outlet context={context} /></main>
      </div>
      <nav aria-label="Main navigation" className="print:!hidden fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto bg-deep-navy text-light-on-primary lg:hidden">
        {links.map(([to, icon, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `flex min-w-[64px] flex-1 flex-col items-center py-gutter-sm text-[11px] ${isActive ? 'bg-light-primary-container text-deep-navy' : ''}`}>
            <Icon name={icon} className="text-title-lg" />{label.split(' ')[0]}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
