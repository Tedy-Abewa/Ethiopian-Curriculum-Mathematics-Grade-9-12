import Link from '@docusaurus/Link';
import type {ReactElement} from 'react';
import styles from './styles.module.css';

const items = [
  {label: 'Home', to: '/', icon: '⌂'},
  {label: 'Subjects', to: '/subjects', icon: '▦'},
  {label: 'Progress', to: '/progress', icon: '▤'},
  {label: 'Profile', to: '/profile', icon: '●'},
];

export default function MobileBottomNav(): ReactElement {
  return (
    <nav className={styles.nav} aria-label="Mobile navigation">
      {items.map((item) => (
        <Link className={styles.link} key={item.label} to={item.to}>
          <span className={styles.icon} aria-hidden="true">
            {item.icon}
          </span>
          <span>{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
