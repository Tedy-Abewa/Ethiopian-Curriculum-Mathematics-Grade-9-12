import {useState, type ChangeEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {
  useProgress,
  type ProgressActionResult,
} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

type ToolMessage = {
  kind: 'success' | 'caution' | 'info';
  text: string;
};

function showResult(result: ProgressActionResult): ToolMessage {
  if (result.ok === false) {
    return {kind: 'caution', text: result.message};
  }
  return {kind: 'success', text: 'Progress updated in this browser.'};
}

export default function ProgressTools(): ReactElement {
  const {progress, ready, replaceProgress, resetProgress} = useProgress();
  const [message, setMessage] = useState<ToolMessage | null>(null);

  function exportProgress() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: 'application/json',
    });
    const objectUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = objectUrl;
    downloadLink.download = `study-space-progress-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    downloadLink.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setMessage({kind: 'info', text: 'Progress backup downloaded.'});
  }

  async function importProgress(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    try {
      const fileContents = await file.text();
      let candidate: unknown;
      try {
        candidate = JSON.parse(fileContents) as unknown;
      } catch (error) {
        if (error instanceof SyntaxError) {
          setMessage({
            kind: 'caution',
            text: 'This file is not valid JSON. Your current progress was not changed.',
          });
          return;
        }
        throw error;
      }

      const result = replaceProgress(candidate);
      if (result.ok === false) {
        setMessage({
          kind: 'caution',
          text: `${result.message} Your current progress was not changed.`,
        });
      } else {
        setMessage({kind: 'success', text: 'Progress backup imported.'});
      }
    } catch (error) {
      if (error instanceof DOMException) {
        setMessage({
          kind: 'caution',
          text: 'The selected progress file could not be read.',
        });
      } else {
        throw error;
      }
    } finally {
      input.value = '';
    }
  }

  function confirmReset() {
    if (
      window.confirm(
        'Reset all saved progress, streak, XP, and weak spots in this browser?',
      )
    ) {
      setMessage(showResult(resetProgress()));
    }
  }

  return (
    <section className={styles.tools} aria-labelledby="progress-tools-title">
      <h2 id="progress-tools-title">Progress backup</h2>
      <p>Export a JSON backup or import one to this browser.</p>
      <div className={styles.actions}>
        <button
          className="button button--secondary"
          type="button"
          onClick={exportProgress}
          disabled={!ready}>
          Export progress
        </button>
        <label className={`button button--secondary ${styles.importLabel}`}>
          Import progress
          <input
            type="file"
            accept="application/json,.json"
            onChange={importProgress}
            disabled={!ready}
          />
        </label>
        <button
          className="button button--secondary"
          type="button"
          onClick={confirmReset}
          disabled={!ready}>
          Reset progress
        </button>
      </div>
      {message && (
        <ExerciseFeedback kind={message.kind}>{message.text}</ExerciseFeedback>
      )}
    </section>
  );
}
