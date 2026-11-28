import {useState, type FormEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useProfile} from '@site/src/context/ProfileContext';
import {PROFILE_LEVELS} from '@site/src/data/profile';
import {SUBJECTS} from '@site/src/data/subjects';
import styles from './styles.module.css';

export default function OnboardingCard(): ReactElement | null {
  const {profile, updateProfile} = useProfile();
  const [name, setName] = useState(profile.displayName);
  const [level, setLevel] = useState(profile.level);
  const [favourites, setFavourites] = useState(profile.favouriteSubjectIds);
  const [message, setMessage] = useState<string | null>(null);

  if (profile.onboardingComplete) {
    return null;
  }

  function toggleSubject(subjectId: string) {
    setFavourites((previous) =>
      previous.includes(subjectId)
        ? previous.filter((id) => id !== subjectId)
        : [...previous, subjectId],
    );
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = updateProfile({
      displayName: name.trim(),
      level,
      favouriteSubjectIds: favourites,
      onboardingComplete: true,
    });
    setMessage(
      result.ok
        ? 'Your profile is ready. You can update it any time.'
        : result.message,
    );
  }

  function skip() {
    const result = updateProfile({onboardingComplete: true});
    setMessage(
      result.ok ? 'You can set up your profile later.' : result.message,
    );
  }

  return (
    <section className={styles.card} aria-labelledby="welcome-title">
      <p className={styles.eyebrow}>Optional setup</p>
      <h2 id="welcome-title">Make this learning space yours</h2>
      <p>Set a name, grade, and favourite subjects. You can skip this and use everything.</p>
      <form onSubmit={save}>
        <label htmlFor="welcome-name">Display name</label>
        <input
          id="welcome-name"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="welcome-level">Level or grade</label>
        <select
          id="welcome-level"
          value={level}
          onChange={(event) => setLevel(event.target.value)}>
          {PROFILE_LEVELS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <fieldset>
          <legend>Favourite subjects</legend>
          <div className={styles.favourites}>
            {SUBJECTS.map((subject) => (
              <label key={subject.id}>
                <input
                  type="checkbox"
                  checked={favourites.includes(subject.id)}
                  onChange={() => toggleSubject(subject.id)}
                />
                <span>{subject.icon} {subject.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.actions}>
          <button className="button button--primary" type="submit">
            Save and continue
          </button>
          <button
            className="button button--secondary"
            type="button"
            onClick={skip}>
            Skip for now
          </button>
        </div>
      </form>
      {message && <ExerciseFeedback kind="info">{message}</ExerciseFeedback>}
    </section>
  );
}
