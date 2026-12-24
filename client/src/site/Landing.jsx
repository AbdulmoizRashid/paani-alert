import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../api.js';
import { authClient } from '../auth.js';
import { Badge, Icon, LEVEL, Notice, WarningList } from '../ui.jsx';
import Brand from './Brand.jsx';

const NAV = [['services', 'Services'], ['how', 'How it works'], ['alerts', 'Flood alerts'], ['track', 'Track'], ['faq', 'FAQ']];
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
  ['Is this the official KW&SC website?', 'No. Paani Alert is an independent service. For official complaints call the KW&SC helpline 1334.'],
  ['Who can see my name, phone and address?', 'Only you and the service team. Household problems (no supply, dirty water, container, other) are not shown on the public map.'],
  ['What if no container is available?', 'Send a request anyway. The service team gives it a time when one opens.'],
  ['What do I do in an emergency?', 'Stay away from standing water and electric wires, and call the emergency services first.'],
];

const Section = ({ id, title, sub, children }) => (
  <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-20 px-gutter-md py-section">
    <h2 className="font-headline text-headline-lg text-deep-navy">{title}</h2>
    {sub && <p className="muted">{sub}</p>}
    <div className="mt-gutter-lg">{children}</div>
  </section>
);

function Track() {
  const [number, setNumber] = useState('');
  const [wanted, setWanted] = useState(null);
  const { data } = useApi(wanted && '/reports', 30000);
  const found = data?.find((r) => r.id === wanted);
  return (
    <div className="card flex max-w-xl flex-col gap-gutter-md">
      <form className="flex gap-gutter-sm" onSubmit={(e) => { e.preventDefault(); setWanted(Number(number)); }}>
        <input className="field" type="number" min="1" required placeholder="Report number" aria-label="Report number" value={number} onChange={(e) => setNumber(e.target.value)} />
        <button className="btn-primary">Track</button>
      </form>
      {data && (found
        ? <div className="flex items-center justify-between gap-gutter-md"><b className="text-deep-navy">#{found.id} {found.type}</b><Badge status={found.status} /></div>
        : <Notice>No public report with this number. Household reports are visible after you log in.</Notice>)}
    </div>
  );
}

export default function Landing() {
  const stats = useApi('/stats', 60000).data;
  const flood = useApi('/flood', 900000).data;
  const warnings = useApi('/warnings', 60000).data;
  const signedIn = Boolean(authClient.useSession().data);
  const level = flood?.level && LEVEL[flood.level];
  const cta = signedIn ? ['/app', 'Open my dashboard'] : ['/register', 'Create free account'];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-light-outline-variant bg-light-surface-container-lowest">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm">
          <Brand />
          <nav aria-label="Website" className="hidden gap-gutter-lg md:flex">
            {NAV.map(([id, label]) => <a key={id} href={`#${id}`} className="font-label text-label-md text-deep-navy hover:text-light-secondary">{label}</a>)}
          </nav>
          <div className="flex gap-gutter-sm">
            {!signedIn && <Link to="/login" className="btn-soft">Log in</Link>}
            <Link to={signedIn ? '/app' : '/register'} className="btn-primary">{signedIn ? 'Dashboard' : 'Register'}</Link>
          </div>
        </div>
      </header>

      <div className="bg-deep-navy text-light-on-primary">
        <div className="mx-auto max-w-6xl px-gutter-md py-16 lg:py-24">
          <p className="font-label text-label-lg text-water-blue">Karachi civic water service</p>
          <h1 className="mt-gutter-sm max-w-3xl font-headline text-display-lg-mobile lg:text-display-lg">Report it. Book it. See proof that it got done.</h1>
          <p className="mt-gutter-md max-w-2xl text-body-lg text-light-primary-container">Paani ka masla batayein, container mangwayein, aur barish se pehle khabardar rahein.</p>
          <div className="mt-gutter-xl flex flex-wrap gap-gutter-md">
            <Link to={cta[0]} className="btn bg-water-blue px-gutter-lg py-gutter-md text-label-lg text-deep-navy">{cta[1]}</Link>
            <a href="#track" className="btn border border-light-primary-container px-gutter-lg py-gutter-md text-label-lg">Track a report</a>
          </div>
          {stats && (
            <dl className="mt-section grid max-w-3xl grid-cols-2 gap-gutter-md sm:grid-cols-4">
              {[['Problems reported', stats.reports], ['Confirmed fixed', stats.fixed], ['Container providers', stats.providers], ['Active alerts', stats.warnings]].map(([label, value]) => (
                <div key={label}><dd className="font-headline text-display-lg-mobile text-water-blue">{value}</dd><dt className="text-label-md text-light-primary-container">{label}</dt></div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <Section id="services" title="Our services" sub="Hamari khidmaat">
        <div className="grid gap-gutter-lg md:grid-cols-3">
          {SERVICES.map(([icon, title, urdu, text]) => (
            <Link key={title} to={cta[0]} className="card hover:border-water-blue">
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

      <Section id="track" title="Track a report" sub="Apni report ka number likhein"><Track /></Section>

      <Section id="faq" title="Questions">
        <div className="flex max-w-3xl flex-col gap-gutter-sm">
          {FAQ.map(([q, a]) => <details key={q} className="card"><summary className="cursor-pointer font-label text-label-lg text-deep-navy">{q}</summary><p className="mt-gutter-sm">{a}</p></details>)}
        </div>
      </Section>

      <footer className="mt-auto bg-deep-navy text-light-on-primary">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-gutter-lg px-gutter-md py-section">
          <div className="max-w-md"><Brand light /><p className="mt-gutter-sm text-label-md text-light-primary-container">Independent service. Not affiliated with KW&amp;SC or the Government of Sindh.</p></div>
          <div className="text-label-md text-light-primary-container"><p>Official KW&amp;SC helpline: <a className="underline" href="tel:1334">1334</a></p><Link className="underline" to="/service">Service team login</Link> · <Link className="underline" to="/driver">Driver login</Link></div>
        </div>
      </footer>
    </div>
  );
}
