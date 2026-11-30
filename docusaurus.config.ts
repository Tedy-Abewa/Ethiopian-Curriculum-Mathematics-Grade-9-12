import fs from 'node:fs';
import path from 'node:path';
import type {Config} from '@docusaurus/types';
import {themes as prismThemes} from 'prism-react-renderer';
import {NUMBER_DISPLAY_FORMAT} from './src/data/curriculum';
const numberHeadingsPlugin = require('./plugins/number-headings');
const youtubeVideoLinksPlugin = require('./plugins/youtube-video-links');
const videosAdminPlugin = require('./plugins/videos-admin');

function getUnpublishedDocExcludes(): string[] {
  if (process.env.NODE_ENV !== 'production') {
    return [];
  }
  const docsDirectory = path.join(__dirname, 'docs');
  const files: string[] = [];
  function walk(directory: string) {
    for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(entryPath);
      } else if (entry.isFile() && entry.name.endsWith('.mdx')) {
        files.push(entryPath);
      }
    }
  }
  walk(docsDirectory);

  return files
    .filter((filePath) => {
      const source = fs.readFileSync(filePath, 'utf8');
      const status = source.match(/^status:\s*(draft|review|published)\s*$/m)?.[1];
      return status !== 'published';
    })
    .map((filePath) => path.relative(docsDirectory, filePath).replaceAll('\\', '/'));
}

const isVercel = process.env.VERCEL === '1';
const siteUrl = isVercel && process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : 'https://tedy-abewa.github.io';

const config: Config = {
  title: 'Study Space',
  tagline: 'Clear notes. Useful practice. Learn at your pace.',
  favicon: 'img/favicon.ico',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  url: siteUrl,
  baseUrl: isVercel ? '/' : '/Ethiopian-Curriculum-Mathematics-Grade-9-12/',

  organizationName: 'Tedy-Abewa',
  projectName: 'Ethiopian-Curriculum-Mathematics-Grade-9-12',
  trailingSlash: false,

  onBrokenLinks: 'throw',

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        blog: false,
        docs: {
          sidebarPath: './sidebars.ts',
          routeBasePath: '/',
          exclude: getUnpublishedDocExcludes(),
          remarkPlugins: [youtubeVideoLinksPlugin],
          rehypePlugins: [[numberHeadingsPlugin, {numberDisplayFormat: NUMBER_DISPLAY_FORMAT}]],
          editUrl: 'https://github.com/Tedy-Abewa/Ethiopian-Curriculum-Mathematics-Grade-9-12/tree/main/',
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      }),
    ],
  ],

  plugins: [require.resolve('./plugins/subject-routes'), videosAdminPlugin],

  themes: [
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        indexBlog: false,
        indexPages: true,
        language: 'en',
      },
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      // Replace with your project's social card
      image: 'img/docusaurus-social-card.jpg',
      colorMode: {
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'Study Space',
        logo: {
          alt: 'My Site Logo',
          src: 'img/logo.svg',
        },
        items: [
          {
            type: 'custom-grade-switcher',
            position: 'left',
          },
          {
            to: '/subjects',
            position: 'left',
            label: 'Subjects',
          },
          {
            to: '/videos',
            position: 'left',
            label: 'Videos',
          },
          {
            to: '/settings',
            position: 'right',
            label: 'Settings',
          },
          {
            type: 'custom-profile',
            position: 'right',
          },
          {
            href: 'https://github.com/Tedy-Abewa/Ethiopian-Curriculum-Mathematics-Grade-9-12',
            label: 'GitHub',
            position: 'right',
          },
        ],
      },
      footer: {
        style: 'dark',
        links: [
          {
            title: 'Docs',
            items: [
              {
                label: 'Mathematics',
                to: '/grade-9/mathematics',
              },
            ],
          },
          {
            title: 'About',
            items: [
              {
                label: 'YouTube Terms of Service',
                href: 'https://www.youtube.com/t/terms',
              },
              {
                label: 'Google Privacy Policy',
                href: 'https://policies.google.com/privacy',
              },
            ],
          },
        ],
        copyright: `This site uses YouTube API Services. YouTube content is subject to YouTube's Terms of Service and Google's Privacy Policy.`,
      },
      prism: {
        theme: prismThemes.github,
        darkTheme: prismThemes.dracula,
      },
    }),
};

export default config;
