import type {ReactNode} from 'react';
import DocItemContentOriginal from '@theme-original/DocItem/Content';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import type {Props} from '@theme/DocItem/Content';

export default function DocItemContent({
  children,
}: Props): ReactNode {
  const {frontMatter} = useDoc();
  const status = frontMatter.status;
  const label =
    status === 'draft' ? 'Draft' : status === 'review' ? 'In review' : null;

  return (
    <>
      {process.env.NODE_ENV !== 'production' && label && (
        <p className="topic-status-banner" role="status">
          Author preview — {label}
        </p>
      )}
      <DocItemContentOriginal>{children}</DocItemContentOriginal>
    </>
  );
}
