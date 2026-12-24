import { Link } from 'react-router-dom';
import { Icon } from '../ui.jsx';

export default function Brand({ light }) {
  return (
    <Link to="/" className="flex items-center gap-gutter-sm">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-water-blue text-deep-navy"><Icon name="water_drop" className="text-headline-md" /></span>
      <span className={`font-headline text-title-lg ${light ? 'text-light-on-primary' : 'text-deep-navy'}`}>Paani Alert</span>
    </Link>
  );
}
