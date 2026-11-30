const fs = require('node:fs');
const path = require('node:path');
const {normalizeUrl} = require('@docusaurus/utils');

module.exports = function subjectRoutesPlugin({siteDir, siteConfig}) {
  return {
    name: 'study-space-subject-routes',
    async allContentLoaded({actions}) {
      const generatedPath = path.join(siteDir, 'src', 'data', 'curriculum.generated.json');
      const {grades, curriculum, nodes} = JSON.parse(fs.readFileSync(generatedPath, 'utf8'));
      const subjects = JSON.parse(fs.readFileSync(path.join(siteDir, 'src', 'data', 'subjects.generated.json'), 'utf8'));
      for (const subject of subjects) {
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, 'subjects', subject.id]),
          component: '@site/src/pages/SubjectLandingPage',
          exact: true,
          props: {subjectId: subject.id},
        });
      }
      for (const grade of grades) {
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, grade.id]),
          component: '@site/src/pages/CourseMap',
          exact: true,
          props: {gradeId: grade.id},
        });
        for (const {subjectId} of curriculum[grade.id] ?? []) {
          actions.addRoute({
            path: normalizeUrl([siteConfig.baseUrl, grade.id, subjectId]),
            component: '@site/src/pages/CourseMap',
            exact: true,
            props: {gradeId: grade.id, subjectId},
          });
        }
      }
      for (const chapter of new Map(nodes.map((node) => [`${node.grade}/${node.subject}/${node.chapterNumber}`, node])).values()) {
        const slug = chapter.chapter.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, chapter.grade, chapter.subject, `${chapter.chapterNumber}-${slug}`]),
          component: '@site/src/pages/CourseMap',
          exact: true,
          props: {gradeId: chapter.grade, subjectId: chapter.subject, chapterNumber: chapter.chapterNumber},
        });
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, chapter.grade, chapter.subject, `${chapter.chapterNumber}-${slug}`, 'review']),
          component: '@site/src/pages/CourseMap',
          exact: true,
          props: {gradeId: chapter.grade, subjectId: chapter.subject, chapterNumber: chapter.chapterNumber, reviewChapterNumber: chapter.chapterNumber},
        });
      }
      if (process.env.NODE_ENV !== 'production') {
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, 'content-overview']),
          component: '@site/src/pages/ContentOverview',
          exact: true,
        });
      }
      const redirectsPath = path.join(siteDir, 'src', 'data', 'redirects.json');
      if (fs.existsSync(redirectsPath)) {
        for (const redirect of JSON.parse(fs.readFileSync(redirectsPath, 'utf8'))) {
          actions.addRoute({
            path: normalizeUrl([siteConfig.baseUrl, redirect.from.replace(/^\//, '')]),
            component: '@site/src/pages/CurriculumRedirect',
            exact: true,
            props: {to: redirect.to},
          });
        }
      }
    },
  };
};
