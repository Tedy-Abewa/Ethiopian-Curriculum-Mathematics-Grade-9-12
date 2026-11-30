import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import type {ReactElement} from 'react';
import {useMemo, useState} from 'react';
import manifest from '@site/src/data/curriculum.generated.json';
import {GRADES} from '@site/src/data/grades';
import {SUBJECTS} from '@site/src/data/subjects';

export default function ContentOverview(): ReactElement {
  const [grade, setGrade] = useState('all');
  const [subject, setSubject] = useState('all');
  const [status, setStatus] = useState('all');
  const rows = useMemo(() => manifest.nodes.filter((node) => (grade === 'all' || node.grade === grade) && (subject === 'all' || node.subject === subject) && (status === 'all' || node.status === status)), [grade, subject, status]);
  return <Layout><Head><title>Content overview | Study Space</title></Head><main className="container margin-vert--lg">
    <h1>Content overview</h1><p>Author preview · this page is excluded from production builds.</p>
    <div className="row margin-bottom--md">
      <label className="col">Grade <select className="input" value={grade} onChange={(event) => setGrade(event.target.value)}><option value="all">All grades</option>{GRADES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="col">Subject <select className="input" value={subject} onChange={(event) => setSubject(event.target.value)}><option value="all">All subjects</option>{SUBJECTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="col">Status <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option>draft</option><option>review</option><option>published</option></select></label>
    </div>
    <div className="table-responsive"><table><thead><tr><th>Grade · Subject · Path</th><th>Status</th><th>Minutes</th><th>Videos</th><th>Exercises</th><th>Key points</th><th>Warnings</th></tr></thead><tbody>
      {rows.map((node) => {
        const gradeName = GRADES.find((item) => item.id === node.grade)?.name ?? node.grade;
        const subjectName = SUBJECTS.find((item) => item.id === node.subject)?.name ?? node.subject;
        const warnings = [node.exerciseCount ? '' : 'No exercises', node.videoCount ? '' : 'No videos'].filter(Boolean);
        return <tr key={node.id}><td>{gradeName} › {subjectName} › {node.pathLabel}</td><td>{node.status}</td><td>{node.estimatedMinutes}</td><td>{node.videoCount}</td><td>{node.exerciseCount}</td><td>{node.keyPointCount}</td><td>{warnings.join(', ') || '—'}</td></tr>;
      })}
    </tbody></table></div>
  </main></Layout>;
}
