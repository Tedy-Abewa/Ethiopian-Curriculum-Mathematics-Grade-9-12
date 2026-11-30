import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {useEffect, type ReactElement} from 'react';

export default function CurriculumRedirect({to}: {to: string}): ReactElement {
  const destination = useBaseUrl(to);
  useEffect(() => { window.location.replace(destination); }, [destination]);
  return <><Head><meta httpEquiv="refresh" content={`0;url=${destination}`} /></Head><main className="container margin-vert--xl"><h1>Page moved</h1><p>This curriculum page has moved.</p><Link to={to}>Continue to the updated page</Link></main></>;
}
