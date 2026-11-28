import type {ReactElement, ReactNode} from 'react';
import RootOriginal from '@theme-original/Root';
import {LearningToolsProvider} from '@site/src/context/LearningToolsContext';
import {ProfileProvider} from '@site/src/context/ProfileContext';
import {ProgressProvider} from '@site/src/context/ProgressContext';
import {SettingsProvider} from '@site/src/context/SettingsContext';
import MobileBottomNav from '@site/src/components/MobileBottomNav';
import SubjectStyles from '@site/src/components/SubjectStyles';

export default function Root({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <RootOriginal>
      <ProfileProvider>
        <SettingsProvider>
          <ProgressProvider>
            <LearningToolsProvider>
              {children}
              <SubjectStyles />
              <MobileBottomNav />
            </LearningToolsProvider>
          </ProgressProvider>
        </SettingsProvider>
      </ProfileProvider>
    </RootOriginal>
  );
}
