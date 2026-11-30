const fs = require('fs/promises');
const path = require('path');
const { createLoaders } = require('./lib/data');
const { createRenderer } = require('./lib/templates');
const { createHtmlBuilders } = require('./lib/html-builders');
const { SIMPLE_PAGES } = require('./routes/pages');

const BASE_DIR = __dirname;
const DIST_DIR = path.join(BASE_DIR, 'dist');
const PUBLIC_DIR = path.join(BASE_DIR, 'public');
const VIEWS_DIR = path.join(BASE_DIR, 'views');
const DATA_DIR = path.join(BASE_DIR, 'data');

const renderTemplate = createRenderer(VIEWS_DIR);
const loaders = createLoaders({
  postsFile: path.join(DATA_DIR, 'posts.json'),
  projectsFile: path.join(DATA_DIR, 'projects.json'),
  challengesFile: path.join(DATA_DIR, 'challenges.json'),
  pacmanSectionFile: path.join(VIEWS_DIR, 'partials', 'pacman-section.html'),
});
const { loadPosts, loadProjects, loadChallenges, loadPacmanSection } = loaders;
const {
  buildBlogCard,
  buildPostPageVars,
  buildHomeVars,
  buildProjectCard,
  buildProjectPageVars,
  buildChallengesPageVars,
  buildChallengePageVars,
} = createHtmlBuilders(loaders.escapeHtml, loaders.sanitizeRichHtml);

async function writePage(relativePath, html) {
  const outPath = path.join(DIST_DIR, relativePath);
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, html, 'utf8');
}

async function buildHomePage() {
  const html = await renderTemplate('index.html', buildHomeVars(await loadPosts(), await loadProjects()));
  await writePage('index.html', html);
}

async function buildProjectsPages() {
  const projects = await loadProjects();
  const projectsHtml = await renderTemplate('projects.html', {
    projectsList: projects.map(buildProjectCard).join(''),
    pacmanSection: await loadPacmanSection(),
  });
  await writePage(path.join('projects', 'index.html'), projectsHtml);

  for (const project of projects) {
    const html = await renderTemplate('project.html', buildProjectPageVars(project));
    await writePage(path.join('projects', project.slug, 'index.html'), html);
  }
}

async function buildBlogPages() {
  const posts = await loadPosts();
  const blogHtml = await renderTemplate('blog.html', { postsList: posts.map(buildBlogCard).join('') });
  await writePage(path.join('blog', 'index.html'), blogHtml);

  for (const post of posts) {
    // There is no server behind the static site, so posts are built without reaction buttons.
    const html = await renderTemplate('post.html', buildPostPageVars(post, ''));
    await writePage(path.join('blog', post.slug, 'index.html'), html);
  }
}

async function buildSimplePages() {
  const pacmanSection = await loadPacmanSection();
  for (const [route, template] of Object.entries(SIMPLE_PAGES)) {
    await writePage(path.join(route.slice(1), 'index.html'), await renderTemplate(template, { pacmanSection }));
  }
}

async function buildChallengesPages() {
  const challenges = await loadChallenges();
  const listingHtml = await renderTemplate('challenges.html', buildChallengesPageVars(challenges));
  await writePage(path.join('challenges', 'index.html'), listingHtml);

  for (const challenge of challenges) {
    if (challenge.comingSoon) continue;
    const html = await renderTemplate('challenge.html', buildChallengePageVars(challenge));
    await writePage(path.join('challenges', challenge.slug, 'index.html'), html);
  }
}

async function build404Page() {
  const html = `<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Page Not Found | Promit's Portfolio</title>
      <link rel="stylesheet" href="/public/styles.css" />
    </head>
    <body>
      <main class="container py-8" style="text-align:center;">
        <h1>Page not found</h1>
        <p>The page you're looking for doesn't exist. Head back to the <a href="/">home page</a>.</p>
      </main>
    </body>
  </html>`;
  await writePage('404.html', html);
}

async function buildSite() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });
  await Promise.all([
    fs.cp(PUBLIC_DIR, path.join(DIST_DIR, 'public'), { recursive: true }),
    buildHomePage(),
    buildProjectsPages(),
    buildBlogPages(),
    buildSimplePages(),
    buildChallengesPages(),
  ]);
  await build404Page();
}

buildSite()
  .then(() => {
    console.log('Static site generated in dist/');
  })
  .catch(err => {
    console.error('Failed to build static site:', err);
    process.exit(1);
  });
