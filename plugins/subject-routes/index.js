const fs = require('node:fs');
const path = require('node:path');
const {normalizeUrl} = require('@docusaurus/utils');

module.exports = function subjectRoutesPlugin({siteDir, siteConfig}) {
  return {
    name: 'study-space-subject-routes',
    async allContentLoaded({actions}) {
      const generatedSubjectsPath = path.join(
        siteDir,
        'src',
        'data',
        'subjects.generated.json',
      );
      const subjects = JSON.parse(fs.readFileSync(generatedSubjectsPath, 'utf8'));

      for (const subject of subjects) {
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, 'subjects', subject.id]),
          component: '@site/src/pages/SubjectLandingPage',
          exact: true,
          props: {subjectId: subject.id},
        });
      }

      if (process.env.NODE_ENV !== 'production') {
        actions.addRoute({
          path: normalizeUrl([siteConfig.baseUrl, 'content-overview']),
          component: '@site/src/pages/ContentOverview',
          exact: true,
        });
      }
    },
  };
};
