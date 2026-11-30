const path = require('node:path');

module.exports = function videosAdminPlugin() {
  return {
    name: 'study-space-videos-admin',
    contentLoaded({actions}) {
      if (process.env.NODE_ENV === 'production') return;
      actions.addRoute({
        path: '/videos-admin',
        exact: true,
        component: path.resolve(__dirname, '../../src/pages/VideosAdmin.tsx'),
      });
    },
  };
};
