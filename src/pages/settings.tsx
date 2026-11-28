import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import {useColorMode} from '@docusaurus/theme-common';
import {useSiteSettings, type TextSize} from '@site/src/context/SettingsContext';
import styles from './settings.module.css';

const TEXT_SIZES: {value: TextSize; label: string; description: string}[] = [
  {value: 'standard', label: 'Standard', description: '16 px'},
  {value: 'large', label: 'Large', description: '18 px'},
  {value: 'larger', label: 'Larger', description: '20 px'},
];

export default function SettingsPage() {
  return (
    <Layout>
      <Head>
        <title>Settings | Study Space</title>
        <meta
          name="description"
          content="Adjust the appearance and accessibility settings for Study Space."
        />
      </Head>
      <SettingsContent />
    </Layout>
  );
}

function SettingsContent() {
  const {colorMode, setColorMode} = useColorMode();
  const {settings, ready, storageError, updateSettings} = useSiteSettings();

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Your preferences</p>
        <h1>Settings</h1>
        <p>These choices are saved in this browser.</p>
      </header>
      {storageError && (
        <p className={styles.error} role="alert">
          {storageError}
        </p>
      )}
      {!ready ? (
        <p role="status">Loading your settings…</p>
      ) : (
        <div className={styles.settings}>
          <section className={styles.setting} aria-labelledby="color-title">
            <h2 id="color-title">Appearance</h2>
            <label className={styles.control}>
              <input
                type="checkbox"
                checked={colorMode === 'dark'}
                onChange={(event) =>
                  setColorMode(event.target.checked ? 'dark' : 'light')
                }
              />
              <span>Use dark mode</span>
            </label>
          </section>

          <section className={styles.setting} aria-labelledby="text-title">
            <h2 id="text-title">Text size</h2>
            <fieldset className={styles.textSizes}>
              <legend>Choose a comfortable reading size</legend>
              {TEXT_SIZES.map((size) => (
                <label className={styles.control} key={size.value}>
                  <input
                    type="radio"
                    name="text-size"
                    value={size.value}
                    checked={settings.textSize === size.value}
                    onChange={() => updateSettings({textSize: size.value})}
                  />
                  <span>
                    {size.label}{' '}
                    <span className={styles.detail}>({size.description})</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>

          <section className={styles.setting} aria-labelledby="motion-title">
            <h2 id="motion-title">Motion</h2>
            <label className={styles.control}>
              <input
                type="checkbox"
                checked={settings.animationsEnabled}
                onChange={(event) =>
                  updateSettings({animationsEnabled: event.target.checked})
                }
              />
              <span>Allow animations</span>
            </label>
            <p className={styles.detail}>
              Your device’s reduced-motion preference takes priority when
              enabled.
            </p>
          </section>

          <section className={styles.setting} aria-labelledby="privacy-title">
            <h2 id="privacy-title">Progress display</h2>
            <label className={styles.control}>
              <input
                type="checkbox"
                checked={settings.hideStreakAndXp}
                onChange={(event) =>
                  updateSettings({hideStreakAndXp: event.target.checked})
                }
              />
              <span>Hide streak and XP</span>
            </label>
            <p className={styles.detail}>
              This only hides the summary on the home page; saved progress is
              unchanged.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
