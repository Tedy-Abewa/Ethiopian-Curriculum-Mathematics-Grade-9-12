import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import {useColorMode} from '@docusaurus/theme-common';
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactElement,
} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {
  isLearningToolsData,
  useLearningTools,
  type LearningToolsData,
} from '@site/src/context/LearningToolsContext';
import {
  isProfileData,
  useProfile,
  type ProfileData,
  type ProfileResult,
} from '@site/src/context/ProfileContext';
import {
  normalizeProgressData,
  useProgress,
  type ProgressData,
} from '@site/src/context/ProgressContext';
import {
  DEFAULT_SETTINGS,
  isSiteSettings,
  useSiteSettings,
} from '@site/src/context/SettingsContext';
import {PROFILE_AVATARS, PROFILE_AVATAR_COLORS, PROFILE_LEVELS} from '@site/src/data/profile';
import {SUBJECTS} from '@site/src/data/subjects';
import {getSubjectMetrics} from '@site/src/data/subjectStats';
import {TOPICS} from '@site/src/data/topics';
import {getGradeSubjects, getRollup, gradeIdFromProfile, nodesForSubject} from '@site/src/data/curriculumHelpers';
import styles from './profile.module.css';

type DataBackup = {
  format: 'study-space-data';
  version: 1;
  profile: ProfileData;
  progress: ProgressData;
  settings: typeof DEFAULT_SETTINGS;
  learningTools: LearningToolsData;
  colorMode: 'light' | 'dark';
};

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type Badge = {id: string; title: string; description: string; earned: boolean};

function ProfileContent(): ReactElement {
  const {colorMode, setColorMode} = useColorMode();
  const {profile, ready: profileReady, storageError: profileError, updateProfile, replaceProfile, resetProfile} = useProfile();
  const {progress, ready: progressReady, replaceProgress, resetProgress} = useProgress();
  const {settings, storageError: settingsError, updateSettings, replaceSettings, resetSettings} = useSiteSettings();
  const {data: learningTools, ready: toolsReady, replaceLearningTools, resetLearningTools} = useLearningTools();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.displayName);
  const [level, setLevel] = useState(profile.level);
  const [avatar, setAvatar] = useState(profile.avatarEmoji);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor);
  const [message, setMessage] = useState<{kind: 'success' | 'caution' | 'info'; text: string} | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const completedTopics = TOPICS.filter(
    (topic) => progress.topics[topic.id]?.status === 'mastered',
  ).length;
  const quizzesPassed = TOPICS.filter(
    (topic) => progress.topics[topic.id]?.bestQuizScore >= 80,
  ).length;
  const videosFinished = Object.values(profile.videoWatchStates).filter(
    (status) => status === 'finished',
  ).length;
  const badges: Badge[] = [
    {
      id: 'topic',
      title: 'Topic mastered',
      description: 'Master a topic quiz.',
      earned: completedTopics > 0,
    },
    {
      id: 'subject',
      title: 'Subject mastered',
      description: 'Master every published topic in a subject.',
      earned: SUBJECTS.some((subject) => getSubjectMetrics(subject.id, progress).mastered),
    },
    {
      id: 'quiz',
      title: 'First quiz passed',
      description: 'Earn at least 80% in a topic quiz.',
      earned: quizzesPassed > 0,
    },
    ...[3, 7, 30].map((days) => ({
      id: `streak-${days}`,
      title: `${days}-day learning streak`,
      description: `Study on ${days} consecutive days.`,
      earned: progress.streak.longest >= days,
    })),
  ];

  function showResult(result: ProfileResult, successText: string) {
    setMessage(
      result.ok
        ? {kind: 'success', text: successText}
        : {kind: 'caution', text: result.message},
    );
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = updateProfile({
      displayName: name.trim(),
      level,
      avatarEmoji: avatar,
      avatarColor,
    });
    showResult(result, 'Profile saved in this browser.');
    if (result.ok) {
      setEditing(false);
    }
  }

  function toggleFavourite(subjectId: string) {
    const favouriteSubjectIds = profile.favouriteSubjectIds.includes(subjectId)
      ? profile.favouriteSubjectIds.filter((id) => id !== subjectId)
      : [...profile.favouriteSubjectIds, subjectId];
    showResult(
      updateProfile({favouriteSubjectIds}),
      'Favourite subjects updated.',
    );
  }

  function exportData() {
    const backup: DataBackup = {
      format: 'study-space-data',
      version: 1,
      profile,
      progress,
      settings,
      learningTools,
      colorMode,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `study-space-data-${localDateKey(new Date())}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setMessage({kind: 'info', text: 'Your Study Space data was exported.'});
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    try {
      let candidate: unknown;
      try {
        candidate = JSON.parse(await file.text()) as unknown;
      } catch (error) {
        if (error instanceof SyntaxError) {
          setMessage({kind: 'caution', text: 'This file is not valid JSON. No data was changed.'});
          return;
        }
        throw error;
      }

      if (
        !isRecord(candidate) ||
        candidate.format !== 'study-space-data' ||
        candidate.version !== 1 ||
        !isProfileData(candidate.profile) ||
        !normalizeProgressData(candidate.progress) ||
        !isSiteSettings(candidate.settings) ||
        !isLearningToolsData(candidate.learningTools) ||
        (candidate.colorMode !== 'light' && candidate.colorMode !== 'dark')
      ) {
        setMessage({
          kind: 'caution',
          text: 'This file is not a valid Study Space data backup. No data was changed.',
        });
        return;
      }

      const operations = [
        () => replaceProfile(candidate.profile),
        () => replaceProgress(candidate.progress),
        () => replaceSettings(candidate.settings),
        () => replaceLearningTools(candidate.learningTools),
      ];
      for (const apply of operations) {
        const result = apply();
        if (result.ok === false) {
          setMessage({
            kind: 'caution',
            text: `Import could not finish: ${result.message} Earlier browser stores may already have been updated.`,
          });
          return;
        }
      }
      setColorMode(candidate.colorMode);
      setMessage({kind: 'success', text: 'Your Study Space data was imported.'});
    } catch (error) {
      if (error instanceof DOMException) {
        setMessage({kind: 'caution', text: 'The selected data file could not be read.'});
      } else {
        throw error;
      }
    } finally {
      input.value = '';
    }
  }

  function resetEverything() {
    const results = [
      resetProfile(),
      resetProgress(),
      resetSettings(),
      resetLearningTools(),
    ];
    setColorMode('light');
    setConfirmReset(false);
    const failure = results.find((result) => result.ok === false);
    setMessage(
      failure && failure.ok === false
        ? {
            kind: 'caution',
            text: `Reset could not clear every browser store: ${failure.message}`,
          }
        : {kind: 'success', text: 'Everything was reset in this browser.'},
    );
  }

  const weakSpots = [...progress.weakSpots].reverse();
  const reports = [...profile.reports].reverse();
  const currentGradeId = gradeIdFromProfile(profile.level);
  const currentGradeSubjects = getGradeSubjects(currentGradeId);
  const bookmarkedTopics = (progress.bookmarkedNodeIds ?? []).map((id) => TOPICS.find((topic) => topic.id === id)).filter((topic): topic is NonNullable<typeof topic> => Boolean(topic));

  return (
    <main className={styles.main}>
      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>Your learning space</p>
        <h1>My Profile</h1>
      </header>
      {!profileReady || !progressReady || !toolsReady ? (
        <p role="status">Loading your profile…</p>
      ) : (
        <>
          <section className={styles.profileCard} aria-labelledby="profile-card-title">
            <div
              className={styles.avatar}
              style={{backgroundColor: profile.avatarColor}}
              aria-hidden="true">
              {profile.avatarEmoji}
            </div>
            <div className={styles.identity}>
              <h2 id="profile-card-title">{profile.displayName || 'Your learning profile'}</h2>
              <p>{profile.level}</p>
              <p>
                Learning since:{' '}
                {profile.learningSince ?? 'Set up your profile to begin'}
              </p>
            </div>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setEditing((current) => !current)}>
              {editing ? 'Cancel editing' : 'Edit profile'}
            </button>
            {editing && (
              <form className={styles.editForm} onSubmit={saveProfile}>
                <label htmlFor="profile-name">Display name</label>
                <input
                  id="profile-name"
                  value={name}
                  maxLength={60}
                  onChange={(event) => setName(event.target.value)}
                />
                <label htmlFor="profile-level">Grade</label>
                <select
                  id="profile-level"
                  value={level}
                  onChange={(event) => setLevel(event.target.value)}>
                  {PROFILE_LEVELS.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                <label htmlFor="profile-avatar">Avatar emoji</label>
                <select
                  id="profile-avatar"
                  value={avatar}
                  onChange={(event) => setAvatar(event.target.value)}>
                  {PROFILE_AVATARS.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                <label htmlFor="profile-avatar-color">Avatar colour</label>
                <select
                  id="profile-avatar-color"
                  value={avatarColor}
                  onChange={(event) => setAvatarColor(event.target.value)}>
                  {PROFILE_AVATAR_COLORS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
                <button className="button button--primary" type="submit">
                  Save profile
                </button>
              </form>
            )}
          </section>

          <section className={styles.section} aria-labelledby="profile-stats">
            <h2 id="profile-stats">Your stats</h2>
            <div className={styles.stats}>
              <article><strong>{completedTopics}</strong><span>Topics completed</span></article>
              <article><strong>{quizzesPassed}</strong><span>Quizzes passed</span></article>
              {!settings.hideStreakAndXp && (
                <>
                  <article><strong>{progress.streak.current}</strong><span>Current streak</span></article>
                  <article><strong>{progress.xp}</strong><span>Total XP</span></article>
                </>
              )}
              <article>
                <strong>{videosFinished}</strong>
                <span>Videos finished (measured in this browser)</span>
              </article>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="grade-progress-title">
            <h2 id="grade-progress-title">{profile.level} progress</h2>
            <p>Progress is rolled up from completed learning nodes in each subject.</p>
            <div className={styles.subjectProgress}>
              {currentGradeSubjects.map((subject) => {
                const rollup = getRollup(nodesForSubject(currentGradeId, subject.id), progress);
                return <article className={styles.subjectCard} key={subject.id}>
                  <h3><span aria-hidden="true">{subject.icon}</span> {subject.name}</h3>
                  <p>{rollup.percent}% complete · {rollup.completed} of {rollup.total} nodes</p>
                  <Link to={`/${currentGradeId}/${subject.id}`}>Open {subject.name} course map</Link>
                </article>;
              })}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="bookmarks-title">
            <h2 id="bookmarks-title">Bookmarks</h2>
            {bookmarkedTopics.length === 0 ? <p>Bookmark a section to save it here.</p> : <ul className={styles.list}>
              {bookmarkedTopics.map((topic) => <li key={topic.id}><span>{topic.pathLabel}</span><Link className="button button--secondary" to={topic.route}>Open section</Link></li>)}
            </ul>}
          </section>

          <section className={styles.section} aria-labelledby="badge-title">
            <h2 id="badge-title">Badges</h2>
            <p>Badges are earned through learning and practice, never by watching or engaging with videos.</p>
            <div className={styles.badges}>
              {badges.map((badge) => (
                <article
                  className={styles.badge}
                  data-earned={badge.earned}
                  key={badge.id}
                  aria-label={`${badge.title}: ${badge.earned ? 'earned' : 'locked'}`}>
                  <span aria-hidden="true">{badge.earned ? '★' : '◇'}</span>
                  <h3>{badge.title}</h3>
                  <p>{badge.description}</p>
                  <strong>{badge.earned ? 'Earned' : 'Locked'}</strong>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="subject-progress-title">
            <h2 id="subject-progress-title">Subject progress</h2>
            <div className={styles.subjectProgress}>
              {SUBJECTS.map((subject) => {
                const metrics = getSubjectMetrics(subject.id, progress, currentGradeId);
                const strongest = TOPICS.find((topic) => topic.id === metrics.strongestTopicId);
                const weakest = TOPICS.find((topic) => topic.id === metrics.weakestTopicId);
                return (
                  <article className={styles.subjectCard} key={subject.id}>
                    <h3><span aria-hidden="true">{subject.icon}</span> {subject.name}</h3>
                    <p>{metrics.percentComplete}% complete · {metrics.accuracy ?? '—'}% accuracy</p>
                    <p>Strongest: {strongest?.title ?? 'Not enough practice yet'}</p>
                    <p>Needs practice: {weakest?.title ?? 'Not enough practice yet'}</p>
                    <Link to={`/subjects/${subject.id}`}>Open {subject.name}</Link>
                  </article>
                );
              })}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="favourites-title">
            <h2 id="favourites-title">Favourite subjects</h2>
            <p>These appear first in My subjects on the home page.</p>
            <div className={styles.favourites}>
              {SUBJECTS.map((subject) => (
                <label key={subject.id}>
                  <input
                    type="checkbox"
                    checked={profile.favouriteSubjectIds.includes(subject.id)}
                    onChange={() => toggleFavourite(subject.id)}
                  />
                  <span>{subject.icon} {subject.name}</span>
                </label>
              ))}
            </div>
          </section>

          <section className={styles.section} aria-labelledby="weakspots-title">
            <h2 id="weakspots-title">Weak spots</h2>
            {weakSpots.length === 0 ? (
              <p>No weak spots saved yet. Try a worked example and mark “I didn’t” if you want to revisit it.</p>
            ) : (
              <ul className={styles.list}>
                {weakSpots.map((spot) => {
                  const topic = TOPICS.find((item) => item.id === spot.topicId);
                  return (
                    <li key={`${spot.topicId}-${spot.id}`}>
                      <span>{spot.title} · {topic?.title ?? 'Topic unavailable'}</span>
                      {topic && (
                        <Link className="button button--secondary" to={`${topic.route}#practice`}>
                          Practise now
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={styles.section} aria-labelledby="reports-title">
            <h2 id="reports-title">My reports</h2>
            {reports.length === 0 ? (
              <p>You have not saved a report link yet.</p>
            ) : (
              <>
                <p>These are the pre-filled GitHub issue forms you chose to open.</p>
                <ul className={styles.list}>
                  {reports.map((report) => (
                    <li key={report.id}>
                      <span>
                        {report.title}{' '}
                        <time dateTime={report.createdAt}>
                          {new Date(report.createdAt).toLocaleString()}
                        </time>
                      </span>
                      <a className="button button--secondary" href={report.url} target="_blank" rel="noopener noreferrer">
                        Open saved issue form
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className={styles.section} aria-labelledby="preferences-title">
            <h2 id="preferences-title">Preferences</h2>
            <div className={styles.preferences}>
              <label>
                <input
                  type="checkbox"
                  checked={colorMode === 'dark'}
                  onChange={(event) => setColorMode(event.target.checked ? 'dark' : 'light')}
                />
                <span>Dark mode</span>
              </label>
              <fieldset>
                <legend>Text size</legend>
                {([
                  ['standard', 'Standard (16 px)'],
                  ['large', 'Large (18 px)'],
                  ['larger', 'Larger (20 px)'],
                ] as const).map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="profile-text-size"
                      checked={settings.textSize === value}
                      onChange={() => updateSettings({textSize: value})}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </fieldset>
              <label>
                <input
                  type="checkbox"
                  checked={settings.animationsEnabled}
                  onChange={(event) => updateSettings({animationsEnabled: event.target.checked})}
                />
                <span>Allow animations (device reduced-motion still takes priority)</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={settings.hideStreakAndXp}
                  onChange={(event) => updateSettings({hideStreakAndXp: event.target.checked})}
                />
                <span>Hide streak and XP</span>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={profile.extendedChallengeTime}
                  onChange={(event) =>
                    showResult(
                      updateProfile({extendedChallengeTime: event.target.checked}),
                      'Challenge-time preference saved.',
                    )
                  }
                />
                <span>Use extended time for challenges (saved for release 1.1)</span>
              </label>
            </div>
            {(profileError || settingsError) && (
              <ExerciseFeedback kind="caution">
                {[profileError, settingsError].filter(Boolean).join(' ')}
              </ExerciseFeedback>
            )}
          </section>

          <section className={styles.dataSection} aria-labelledby="data-title">
            <h2 id="data-title">Your data</h2>
            <p>Your data stays in this browser. Export it to move it to another device.</p>
            <div className={styles.dataActions}>
              <button className="button button--secondary" type="button" onClick={exportData}>
                Export my data
              </button>
              <label className={`button button--secondary ${styles.importLabel}`}>
                Import data
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/json,.json"
                  onChange={importData}
                />
              </label>
              <button
                className="button button--secondary"
                type="button"
                onClick={() => setConfirmReset(true)}>
                Reset everything
              </button>
            </div>
            {confirmReset && (
              <div className={styles.confirm} role="group" aria-labelledby="reset-confirm-title">
                <h3 id="reset-confirm-title">Reset all data in this browser?</h3>
                <p>This clears your profile, progress, settings, notes, predictions, and revision schedule.</p>
                <button className="button button--danger" type="button" onClick={resetEverything}>
                  Yes, reset everything
                </button>
                <button className="button button--secondary" type="button" onClick={() => setConfirmReset(false)}>
                  Keep my data
                </button>
              </div>
            )}
          </section>
        </>
      )}
      {message && (
        <div className={styles.message} role="status">
          <ExerciseFeedback kind={message.kind}>{message.text}</ExerciseFeedback>
        </div>
      )}
    </main>
  );
}

export default function ProfilePage(): ReactElement {
  return (
    <Layout>
      <Head>
        <title>My Profile | Study Space</title>
        <meta name="description" content="Manage your local learning profile and data." />
      </Head>
      <ProfileContent />
    </Layout>
  );
}
