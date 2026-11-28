import type {ReactElement} from 'react';
import styles from './styles.module.css';

export type ExerciseFeedbackKind = 'success' | 'caution' | 'info';

type ExerciseFeedbackProps = {
  kind: ExerciseFeedbackKind;
  children: string;
};

const icons: Record<ExerciseFeedbackKind, string> = {
  success: '✓',
  caution: '!',
  info: 'i',
};

export default function ExerciseFeedback({
  kind,
  children,
}: ExerciseFeedbackProps): ReactElement {
  return (
    <p className={styles.feedback} data-kind={kind} role="status" aria-live="polite">
      <span className={styles.icon} aria-hidden="true">
        {icons[kind]}
      </span>
      <span>{children}</span>
    </p>
  );
}
