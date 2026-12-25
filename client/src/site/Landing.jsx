import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../api.js';
import { authClient } from '../auth.js';
import Assistant from '../shared/Assistant.jsx';
import { Icon, LEVEL, Notice, WarningList } from '../ui.jsx';
import Brand from './Brand.jsx';
import HeroBackdrop from './HeroBackdrop.jsx';

const SmartDelivery = lazy(() => import('./SmartDelivery.jsx'));
const NAV = [['services', 'Services'], ['delivery', 'Smart delivery'], ['how', 'How it works'], ['alerts', 'Flood alerts'], ['faq', 'FAQ']];
const SERVICES = [
  ['add_a_photo', 'Report a water problem', 'Masla batayein', 'No supply, dirty water, leak, sewage or open manhole. Add a photo and pin the place.'],
  ['local_shipping', 'Book a water container', 'Container mangwayein', 'See the times that are actually free in your area and get a confirmation.'],
  ['thunderstorm', 'Flood warnings', 'Barish alert', 'Rain forecast, places that often flood, and alerts from the team and residents.'],
];
const PROMISES = [
  ['photo_camera', 'Fixed means proven', 'Staff send an after-photo and a resident confirms it before a problem is marked Fixed.'],
  ['pin', 'Delivery needs your code', 'A container order closes only with the 4-digit code that you hold.'],
  ['event_available', 'No blind booking', 'You choose from free times. If none is free, your request waits and you can see that.'],
];
const STEPS = [
  ['1', 'Create an account', 'Name, address, phone number, email and a password.'],
  ['2', 'Report or book', 'Send your problem or choose a container time.'],
  ['3', 'Track it', 'See the status on your dashboard until it is done.'],
];
const FAQ = [
  ['Is this the official KW&SC website?', 'No. Paani Alert is an independent service and is not connected to KW&SC or the Government of Sindh. A report or booking made here is handled by the Paani Alert service team and does not reach KW&SC. For an official complaint, call the KW&SC helpline 1334.'],
  ['Who can see my name, phone and address?', 'You and the service team. When a driver is assigned to your order, that driver also sees your name, phone and address. Household problems (no water supply, dirty water, container problem and other) are not shown on the public map. Leaks, flooded streets, open manholes, sewage overflows and wires in water are shown to everyone with their place, note and photo, but without your name, phone or address. Your password is stored scrambled, so the team cannot read it.'],
  ['What if no container is available?', 'Send your request anyway. It waits as a pending order, and the service team gives it a time when one opens. You can follow it on your dashboard. When the container arrives, give your 4-digit code only after you have received the water. If something is wrong, you can dispute the delivery.'],
  ['What do I do in an emergency?', 'Do not use this website first. Move away from standing water, never touch a fallen or submerged wire, and keep children away from open manholes. Call Rescue 1122 or Edhi 115, and for electricity danger call K-Electric on 118. When you are safe, report the place here so that others are warned.'],
];

const Section = ({ id, title, sub, children }) => (
  <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-20 px-gutter-md py-section">
    <h2 className="font-headline text-headline-lg text-deep-navy">{title}</h2>
    {sub && <p className="muted">{sub}</p>}
    <div className="mt-gutter-lg">{children}</div>
  </section>
);

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 40);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  return scrolled;
}

export default function Landing() {
  const scrolled = useScrolled();
  const [rain, setRain] = useState(true);
  const stats = useApi('/stats', 60000).data;
  const flood = useApi('/flood', 900000).data;
  const warnings = useApi('/warnings', 60000).data;
  const signedIn = Boolean(authClient.useSession().data);
  const level = flood?.level && LEVEL[flood.level];
  const cta = signedIn ? ['/app', 'Open my dashboard'] : ['/register', 'Create free account'];

  return (
    <div className="flex min-h-screen flex-col">
      <header className={`fixed inset-x-0 top-0 z-20 transition-colors duration-300 ${scrolled ? 'bg-deep-navy/90 shadow-lg backdrop-blur' : 'bg-transparent'}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm">
          <Brand light />
          <nav aria-label="Website" className="hidden gap-gutter-lg md:flex">
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="font-label text-label-md text-white/85 hover:text-white">{label}</a>)}
          </nav>
          <div className="flex gap-gutter-sm">
            {!signedIn && <Link to="/login" className="btn border border-white/30 text-white">Log in</Link>}
            <Link to={signedIn ? '/app' : '/register'} className="btn bg-water-blue text-deep-navy">{signedIn ? 'Dashboard' : 'Register'}</Link>
          </div>
        </div>
      </header>

      <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-deep-navy text-white">
        <HeroBackdrop rain={rain} />
        <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-gutter-xl px-gutter-md pb-gutter-lg pt-28">
          <div>
            <h1 className="max-w-3xl font-headline text-[clamp(2.5rem,6vw,4.75rem)] font-bold leading-[1.04] tracking-tight drop-shadow-lg">Report it. Book it. See proof that it got done.</h1>
            <p className="mt-gutter-md max-w-xl text-body-lg text-light-primary-container">Paani ka masla batayein, container mangwayein, aur barish se pehle khabardar rahein.</p>
            <div className="mt-gutter-xl flex flex-wrap gap-gutter-md">
              <Link to={cta[0]} className="btn bg-water-blue px-gutter-lg py-gutter-md text-label-lg text-deep-navy">{cta[1]}</Link>
            </div>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-gutter-md">
            {stats && Object.values(stats).some(Boolean) && (
              <dl className="grid w-full max-w-2xl grid-cols-2 gap-gutter-md rounded-lg border border-white/15 bg-black/45 p-gutter-md backdrop-blur-md sm:grid-cols-4">
                {[['Problems reported', stats.reports], ['Confirmed fixed', stats.fixed], ['Container providers', stats.providers], ['Active alerts', stats.warnings]].map(([label, value]) => (
                  <div key={label}><dd className="font-headline text-display-lg-mobile text-water-blue">{value}</dd><dt className="text-label-md text-light-primary-container">{label}</dt></div>
                ))}
              </dl>
            )}
            <div role="group" aria-label="Background scene" className="mb-16 ml-auto flex gap-gutter-xs rounded-full border border-white/20 bg-black/50 p-gutter-xs backdrop-blur">
              {[[false, 'Karachi'], [true, 'Monsoon']].map(([value, label]) => (
                <button key={label} type="button" aria-pressed={rain === value} onClick={() => setRain(value)} className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-md ${rain === value ? 'bg-white text-deep-navy' : 'text-white/80'}`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Section id="services" title="Our services" sub="Hamari khidmaat">
        <div className="grid gap-gutter-lg md:grid-cols-3">
          {SERVICES.map(([icon, title, urdu, text]) => (
            <Link key={title} to={cta[0]} className="card transition duration-200 hover:-translate-y-1 hover:border-water-blue hover:shadow-xl">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-water-blue-container text-deep-navy"><Icon name={icon} className="text-headline-md" /></span>
              <h3 className="mt-gutter-md font-title text-title-lg text-deep-navy">{title}</h3>
              <p className="font-label text-label-md text-light-secondary">{urdu}</p>
              <p className="mt-gutter-sm">{text}</p>
            </Link>
          ))}
        </div>
        <div className="mt-gutter-xl grid gap-gutter-lg md:grid-cols-3">
          {PROMISES.map(([icon, title, text]) => (
            <div key={title} className="flex gap-gutter-md">
              <Icon name={icon} className="text-headline-lg text-status-fixed" />
              <div><h3 className="font-label text-label-lg text-deep-navy">{title}</h3><p>{text}</p></div>
            </div>
          ))}
        </div>
      </Section>

      <Suspense fallback={<div className="h-screen bg-[#dbe8f5]" />}><SmartDelivery /></Suspense>

      <Section id="how" title="How it works" sub="Teen aasaan qadam">
        <ol className="grid gap-gutter-lg md:grid-cols-3">
          {STEPS.map(([number, title, text]) => (
            <li key={number} className="card"><span className="font-headline text-display-lg text-water-blue">{number}</span><h3 className="font-title text-title-lg text-deep-navy">{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </Section>

      <Section id="alerts" title="Flood alerts" sub="Live forecast and active warnings">
        <div className="flex flex-col gap-gutter-sm">
          {level
            ? <div className={`rounded-lg p-gutter-lg ${level.box}`}><h3 className="font-headline text-headline-md">{level.title}: {flood.rain_mm} mm expected in 24 hours</h3><p>{level.text}</p></div>
            : <Notice>Forecast is not available right now. Check official PMD or NDMA alerts.</Notice>}
          {warnings && <WarningList items={warnings.slice(0, 3)} />}
          <p className="muted">Forecast: Open-Meteo.com (CC BY 4.0).</p>
        </div>
      </Section>

      <Section id="faq" title="Questions">
        <div className="flex max-w-3xl flex-col gap-gutter-sm">
          {FAQ.map(([q, a]) => <details key={q} className="card"><summary className="cursor-pointer font-label text-label-lg text-deep-navy">{q}</summary><p className="mt-gutter-sm">{a}</p></details>)}
        </div>
      </Section>

      <footer className="mt-auto bg-deep-navy text-light-on-primary">
        <div className="mx-auto grid max-w-6xl gap-gutter-xl px-gutter-md py-section sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Brand light />
            <p className="mt-gutter-sm text-label-md text-light-primary-container">Report water problems, book a water container and get flood warnings in Karachi.</p>
          </div>
          <nav aria-label="Footer">
            <h2 className="font-label text-label-lg text-water-blue">Explore</h2>
            <ul className="mt-gutter-sm space-y-gutter-xs text-label-md text-light-primary-container">
              {NAV.map(([id, label]) => <li key={id}><a className="hover:underline" href={`#${id}`}>{label}</a></li>)}
              <li><Link className="hover:underline" to="/service">Service team login</Link></li>
              <li><Link className="hover:underline" to="/driver">Driver login</Link></li>
            </ul>
          </nav>
          <div>
            <h2 className="font-label text-label-lg text-water-blue">Contact us</h2>
            <p className="mt-gutter-sm text-label-md text-light-primary-container">Questions, feedback or help with your booking:</p>
            <a className="mt-gutter-xs inline-flex items-center gap-gutter-sm font-title text-title-lg hover:underline" href="tel:+923321319257"><Icon name="call" />0332-1319257</a>
          </div>
          <div>
            <h2 className="font-label text-label-lg text-water-blue">Official and emergency</h2>
            <ul className="mt-gutter-sm space-y-gutter-xs text-label-md text-light-primary-container">
              {[['KW&SC helpline', '1334'], ['Rescue', '1122'], ['Edhi ambulance', '115'], ['K-Electric', '118']].map(([name, number]) => (
                <li key={number}>{name}: <a className="underline" href={`tel:${number}`}>{number}</a></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-gutter-sm px-gutter-md py-gutter-md text-label-md text-light-primary-container">
            <p>&copy; 2026 Paani Alert. Independent service, not affiliated with KW&amp;SC or the Government of Sindh.</p>
            <p>Footage and photos: <a className="underline" href="https://www.pexels.com">Pexels</a></p>
          </div>
        </div>
      </footer>
      <Assistant />
    </div>
  );
}
