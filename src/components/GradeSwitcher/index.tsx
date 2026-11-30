import Link from '@docusaurus/Link';
import type {ChangeEvent, ReactElement} from 'react';
import {useLocation} from '@docusaurus/router';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useProfile} from '@site/src/context/ProfileContext';
import {GRADES} from '@site/src/data/grades';
import {gradeIdFromProfile} from '@site/src/data/curriculumHelpers';
import styles from './styles.module.css';

export default function GradeSwitcher(): ReactElement {
  const {profile} = useProfile();
  const myGradeId = gradeIdFromProfile(profile.level);
  const location = useLocation();
  const selected = GRADES.find((grade) => location.pathname.split('/').includes(grade.id))?.id ?? myGradeId;
  const base = useBaseUrl('/');
  function changeGrade(event: ChangeEvent<HTMLSelectElement>) {
    const gradeId = event.target.value;
    window.location.href = `${base}${gradeId}`;
  }
  return <div className={styles.switcher}>
    <label htmlFor="grade-switcher">Grade</label>
    <select id="grade-switcher" value={selected} onChange={changeGrade} aria-label="Browse grade">
      {GRADES.map((grade) => <option key={grade.id} value={grade.id}>{grade.id === myGradeId ? `My grade · ${grade.name}` : grade.name}</option>)}
    </select>
    <Link className={styles.homeLink} to={`/${myGradeId}`} aria-label="Open my grade">My grade</Link>
  </div>;
}
