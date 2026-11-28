import Link from '@docusaurus/Link';
import type {CSSProperties, ReactElement} from 'react';
import {useProfile} from '@site/src/context/ProfileContext';
import styles from './styles.module.css';

type AvatarStyle = CSSProperties & {'--avatar-color': string};

export default function ProfileNavbarItem(): ReactElement {
  const {profile, ready} = useProfile();
  const avatarStyle: AvatarStyle = {'--avatar-color': profile.avatarColor};
  const accessibleName = profile.displayName
    ? `${profile.displayName}'s profile`
    : 'Profile';

  return (
    <Link
      className={styles.profileLink}
      style={avatarStyle}
      to="/profile"
      aria-label={accessibleName}
      title={ready ? accessibleName : 'Profile'}>
      <span aria-hidden="true">{profile.avatarEmoji}</span>
    </Link>
  );
}
