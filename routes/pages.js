const { sendHtml, sendText } = require('../lib/http');
const { hasCapability } = require('../lib/admin-store');

// Pages that are just a template; build.js writes the same list into the static site.
const SIMPLE_PAGES = {
  '/about': 'about.html',
  '/contact': 'contact.html',
  '/pacman': 'pacman.html',
  '/connect4': 'connect4.html',
  '/snake': 'snake.html',
  '/neuroedit': 'neuroedit.html',
  '/resume-tutorial': 'resume-tutorial.html',
  '/photography': 'photography.html',
};

function createPageRoutes(deps) {
  const { auth, loaders, renderTemplate, htmlBuilders } = deps;
  const { loadPosts, loadProjects, loadChallenges, loadPacmanSection, loadAnalytics, escapeHtml } = loaders;
  const {
    buildBlogCard,
    buildPostPageVars,
    buildPostReactionControls,
    buildHomeVars,
    buildProjectCard,
    buildProjectPageVars,
    buildChallengesPageVars,
    buildChallengePageVars,
  } = htmlBuilders;

  // Helper to get analytics HTML with GA measurement ID from environment
  async function getAnalyticsHtml() {
    const gaMeasurementId = process.env.GA_MEASUREMENT_ID || '';
    if (!gaMeasurementId) return ''; // No tracking if GA ID not configured
    const analyticsPartial = await loadAnalytics();
    return analyticsPartial.replace(/\{\{\s*gaMeasurementId\s*\}\}/g, gaMeasurementId);
  }

  async function handlePageRoute(req, res, normalizedPathname) {
    if (normalizedPathname === '/' || normalizedPathname === '/index.html') {
      const posts = await loadPosts();
      const projects = await loadProjects();
      const analytics = await getAnalyticsHtml();
      return sendHtml(res, await renderTemplate('index.html', { ...buildHomeVars(posts, projects), analytics }));
    }

    if (normalizedPathname.startsWith('/projects/')) {
      const slug = decodeURIComponent(normalizedPathname.slice('/projects/'.length));
      const project = (await loadProjects()).find(item => item.slug === slug);
      if (!project) return sendText(res, 404, 'Project not found');
      const analytics = await getAnalyticsHtml();
      return sendHtml(res, await renderTemplate('project.html', { ...buildProjectPageVars(project), analytics }));
    }

    if (normalizedPathname === '/projects') {
      const projects = await loadProjects();
      const pacmanSection = await loadPacmanSection();
      const analytics = await getAnalyticsHtml();
      const html = await renderTemplate('projects.html', {
        projectsList: projects.map(buildProjectCard).join(''),
        pacmanSection,
        analytics,
      });
      return sendHtml(res, html);
    }

    if (normalizedPathname === '/blog') {
      const analytics = await getAnalyticsHtml();
      return sendHtml(
        res,
        await renderTemplate('blog.html', {
          postsList: (await loadPosts()).map(buildBlogCard).join(''),
          analytics,
        })
      );
    }

    if (normalizedPathname === '/blog/editor' || normalizedPathname.startsWith('/blog/editor/')) {
      const context = await auth.authContext(req);
      if (!context.session) return sendHtml(res, '<script>window.location.href="/blog";</script>', 302);
      const editSlug = normalizedPathname === '/blog/editor' ? '' : decodeURIComponent(normalizedPathname.slice('/blog/editor/'.length));
      let postJson = 'null';
      if (editSlug) {
        const allPosts = await loadPosts({ includeUnpublished: true, includeArchived: true });
        const post = allPosts.find(item => item.slug === editSlug);
        if (post) postJson = JSON.stringify({ id: post.id, slug: post.slug, title: post.title, excerpt: post.excerpt, contentHtml: post.contentHtml, contentMarkdown: post.contentMarkdown, date: post.date, status: post.status, hashtags: post.hashtags, linkedinSourceUrl: post.linkedinSourceUrl, media: post.media, coverImage: post.coverImage });
      }
      const csrfToken = context.session ? context.session.csrfToken : '';
      const analytics = await getAnalyticsHtml();
      const html = await renderTemplate('editor.html', { postJson: escapeHtml(postJson), csrfToken, analytics });
      return sendHtml(res, html);
    }

    if (normalizedPathname.startsWith('/blog/')) {
      const slug = decodeURIComponent(normalizedPathname.slice('/blog/'.length));
      const post = (await loadPosts()).find(item => item.slug === slug);
      if (!post) return sendText(res, 404, 'Post not found');
      const store = await auth.loadStore();
      const publicReactionsEnabled =
        !(store.siteSettings && store.siteSettings.blog && store.siteSettings.blog.allowPublicReactions === false) &&
        post.allowComments !== false;
      const analytics = await getAnalyticsHtml();
      const html = await renderTemplate('post.html', {
        ...buildPostPageVars(post, buildPostReactionControls(post, publicReactionsEnabled)),
        analytics,
      });
      return sendHtml(res, html);
    }

    if (normalizedPathname === '/admin/messages') {
      const context = await auth.authContext(req);
      // Anyone not signed in gets bounced to the contact page, which offers the sign-in flow.
      if (!context.session) return sendHtml(res, '<script>window.location.href="/contact";</script>', 302);
      if (!hasCapability(context.capabilities, 'contact.messages.read')) {
        return sendText(res, 403, 'You do not have permission to read contact messages.');
      }
      const analytics = await getAnalyticsHtml();
      return sendHtml(
        res,
        await renderTemplate('messages.html', { csrfToken: escapeHtml(context.session.csrfToken || ''), analytics })
      );
    }

    if (SIMPLE_PAGES[normalizedPathname]) {
      const analytics = await getAnalyticsHtml();
      const pacmanSection = await loadPacmanSection();
      return sendHtml(res, await renderTemplate(SIMPLE_PAGES[normalizedPathname], { pacmanSection, analytics }));
    }

    if (normalizedPathname === '/challenges') {
      const analytics = await getAnalyticsHtml();
      const html = await renderTemplate('challenges.html', { ...buildChallengesPageVars(await loadChallenges()), analytics });
      return sendHtml(res, html);
    }

    if (normalizedPathname.startsWith('/challenges/')) {
      const slug = decodeURIComponent(normalizedPathname.slice('/challenges/'.length));
      const challenge = (await loadChallenges()).find(c => c.slug === slug);
      if (!challenge || challenge.comingSoon) return sendText(res, 404, 'Challenge not found');
      const analytics = await getAnalyticsHtml();
      return sendHtml(res, await renderTemplate('challenge.html', { ...buildChallengePageVars(challenge), analytics }));
    }

    return false; // not handled
  }

  return handlePageRoute;
}

module.exports = { createPageRoutes, SIMPLE_PAGES };
