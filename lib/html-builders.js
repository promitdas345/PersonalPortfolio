const { normalizeReactions } = require('./post-helpers');

// Shared by the live server (routes/pages.js) and the static build (build.js), so both render the same HTML.
function createHtmlBuilders(escapeHtml, sanitizeRichHtml) {
  function buildPostTags(post) {
    if (!post.hashtags || !post.hashtags.length) return '';
    return `<div class="blog-tags">${post.hashtags.map(tag => `<span class="blog-tag">#${escapeHtml(tag)}</span>`).join('')}</div>`;
  }

  function buildPostEngagement(post) {
    const reactions = post.reactions || { like: 0, celebrate: 0, support: 0, insightful: 0 };
    const total = reactions.like + reactions.celebrate + reactions.support + reactions.insightful;
    return `<div class="blog-engagement"><span>${total} reactions</span><span>${post.commentsCount || 0} comments</span><span>${post.reposts || 0} reposts</span></div>`;
  }

  function buildPostReactionControls(post, enabled) {
    if (!enabled) return '';
    const reactions = normalizeReactions(post.reactions);
    return `<div class="post-reactions" data-reaction-controls data-post-slug="${escapeHtml(post.slug)}">
    <button type="button" class="reaction-btn" data-reaction-button="like">Like <span data-reaction-count="like">${reactions.like}</span></button>
    <button type="button" class="reaction-btn" data-reaction-button="celebrate">Celebrate <span data-reaction-count="celebrate">${reactions.celebrate}</span></button>
    <button type="button" class="reaction-btn" data-reaction-button="support">Support <span data-reaction-count="support">${reactions.support}</span></button>
    <button type="button" class="reaction-btn" data-reaction-button="insightful">Insightful <span data-reaction-count="insightful">${reactions.insightful}</span></button>
  </div>`;
  }

  function buildPostMediaPreview(post) {
    const firstImage =
      post.coverImage ||
      (Array.isArray(post.media) ? (post.media.find(item => item && item.type === 'image' && item.url) || {}).url : '');
    if (!firstImage) return '';
    return `<div class="blog-card-media"><img src="${escapeHtml(firstImage)}" alt="${escapeHtml(post.title)}" loading="lazy" /></div>`;
  }

  function buildLinkedInSource(post) {
    if (!post.linkedinSourceUrl) return '';
    return `<p class="blog-linkedin"><a href="${escapeHtml(post.linkedinSourceUrl)}" target="_blank" rel="noopener">Originally posted on LinkedIn</a></p>`;
  }

  function buildBlogCard(post) {
    return `<article class="blog-card section" data-post-id="${escapeHtml(post.id)}">
    ${buildPostMediaPreview(post)}
    <div class="blog-card-body">
      <h3 class="text-2xl font-bold"><a href="/blog/${encodeURIComponent(post.slug)}" class="text-blue-600 hover:underline"><span data-post-field="title">${escapeHtml(post.title)}</span></a></h3>
      <p class="text-sm text-gray-600 mb-2"><span data-post-field="date">${escapeHtml(post.date)}</span> &middot; ${post.readingTime} min read</p>
      <p data-post-field="excerpt">${escapeHtml(post.excerpt)}</p>
      ${buildPostTags(post)}
      ${buildPostEngagement(post)}
      ${buildLinkedInSource(post)}
    </div>
  </article>`;
  }

  function buildPostMediaGallery(post) {
    if (!Array.isArray(post.media) || !post.media.length) return '';
    return `<section class="post-media-grid">
    ${post.media
      .map(
        item => `<figure class="post-media-item">${
          item.type === 'video'
            ? `<video controls preload="metadata" src="${escapeHtml(item.url)}"></video>`
            : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.alt || post.title)}" loading="lazy" />`
        }${item.caption ? `<figcaption>${escapeHtml(item.caption)}</figcaption>` : ''}</figure>`
      )
      .join('')}
  </section>`;
  }

  function buildPostPageVars(post, reactionControls) {
    return {
      postId: escapeHtml(post.id),
      slug: escapeHtml(post.slug),
      title: escapeHtml(post.title),
      date: escapeHtml(post.date),
      readingTime: post.readingTime,
      content: post.contentHtml,
      hashtags: buildPostTags(post),
      mediaGallery: buildPostMediaGallery(post),
      engagement: buildPostEngagement(post),
      reactionControls,
      linkedinSource: buildLinkedInSource(post),
      previewBanner: '',
    };
  }

  // Home page: the three newest posts and the first three projects.
  function buildHomeVars(posts, projects) {
    return {
      postsList: posts
        .slice(0, 3)
        .map(
          post =>
            `<li data-post-id="${escapeHtml(post.id)}"><a href="/blog/${encodeURIComponent(post.slug)}" class="text-blue-600 hover:underline"><span data-post-field="title">${escapeHtml(post.title)}</span></a> <span class="text-gray-500 text-sm">(<span data-post-field="date">${escapeHtml(post.date)}</span> &middot; ${post.readingTime} min read)</span></li>`
        )
        .join(''),
      projectsList: projects
        .slice(0, 3)
        .map(
          project =>
            `<li data-project-id="${escapeHtml(String(project.id))}"><a href="/projects/${encodeURIComponent(project.slug)}" class="text-blue-600 hover:underline"><strong data-project-field="title">${escapeHtml(project.title)}</strong></a> - <span data-project-field="description">${escapeHtml(project.description)}</span></li>`
        )
        .join(''),
    };
  }

  function buildProjectCard(project) {
    return `<div class="project-card section" data-project-id="${escapeHtml(String(project.id))}">
              <h3 class="text-xl font-semibold mb-1" data-project-field="title">${escapeHtml(project.title)}</h3>
              <p class="mb-2" data-project-field="description">${escapeHtml(project.description)}</p>
              ${project.impactHeadline ? `<p class="project-impact" data-project-field="impactHeadline">${escapeHtml(project.impactHeadline)}</p>` : ''}
              <div class="project-tags" data-project-field="technologies">${(project.technologies || []).map(tech => `<span class="tag">${escapeHtml(tech)}</span>`).join('')}</div>
              <div class="project-actions"><a href="/projects/${encodeURIComponent(project.slug)}" class="btn btn-secondary">View Project</a></div>
            </div>`;
  }

  function buildListSection(heading, field, items) {
    if (!items || items.length === 0) return '';
    return `<section class="mb-6">
    <h3 class="text-2xl font-semibold mb-2">${heading}</h3>
    <ul class="list-disc list-inside space-y-1 text-gray-600" data-project-field="${field}">
      ${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
    </ul>
  </section>`;
  }

  function buildOwnershipSection(text) {
    if (!text) return '';
    return `<section class="mb-6">
    <h3 class="text-2xl font-semibold mb-2">Ownership & Learnings</h3>
    <p class="text-gray-600" data-project-field="ownership">${escapeHtml(text)}</p>
  </section>`;
  }

  function buildProjectPageVars(project) {
    return {
      title: escapeHtml(project.title),
      description: escapeHtml(project.description),
      summary: escapeHtml(project.summary || project.description),
      technologies: escapeHtml((project.technologies || []).join(', ')),
      highlightsList:
        project.highlights && project.highlights.length
          ? project.highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('')
          : '<li>More details coming soon.</li>',
      metricsSection: buildListSection('Impact & Metrics', 'metrics', project.metrics),
      architectureSection: buildListSection('System Architecture', 'architecture', project.architecture),
      ownershipSection: buildOwnershipSection(project.ownership),
      content: project.content || '',
      image: escapeHtml(project.image),
      ctaButton:
        project.link && project.link.trim()
          ? `<p class="mt-4"><a href="${escapeHtml(project.link)}" class="btn btn-primary" target="_blank" rel="noopener">View Repository</a></p>`
          : '',
      projectId: escapeHtml(String(project.id)),
      slug: escapeHtml(project.slug),
    };
  }

  const buildLanguagePills = languages =>
    (languages || []).map(l =>
      `<span class="challenge-card__lang">${escapeHtml(l)}</span>`
    ).join('');

  function buildChallengesPageVars(challenges) {
    const allLangs = new Set();
    let totalStagesCount = 0;
    for (const c of challenges) {
      totalStagesCount += c.totalStages || 0;
      (c.languages || []).forEach(l => allLangs.add(l));
    }

    const challengeCards = challenges.map((c, i) => {
      const diffClass = c.difficulty || 'medium';
      const comingSoonBadge = c.comingSoon
        ? '<span class="challenge-card__coming-soon">Coming Soon</span>'
        : '';
      return `<a href="${c.comingSoon ? '#' : '/challenges/' + encodeURIComponent(c.slug)}" class="challenge-card${c.comingSoon ? ' challenge-card--disabled' : ''}" data-animate style="--stagger-delay:${i * 80}ms">
          ${comingSoonBadge}
          <div class="challenge-card__icon">${c.icon || '📦'}</div>
          <h3 class="challenge-card__title">${escapeHtml(c.title)}</h3>
          <p class="challenge-card__desc">${escapeHtml(c.description)}</p>
          <div class="challenge-card__footer">
            <span class="challenge-card__difficulty challenge-card__difficulty--${diffClass}">${escapeHtml(diffClass)}</span>
            <span class="challenge-card__stages">${c.totalStages || 0} stages</span>
          </div>
          <div class="challenge-card__langs">${buildLanguagePills(c.languages)}</div>
          <div class="challenge-card__progress">
            <div class="progress-bar"><div class="progress-bar__fill" style="width:0%"></div></div>
          </div>
        </a>`;
    }).join('');

    return {
      totalChallenges: challenges.length,
      totalStages: totalStagesCount,
      totalLanguages: allLangs.size,
      challengeCards,
    };
  }

  function buildChallengePageVars(challenge) {
    const stageListItems = (challenge.stages || []).map((stage, i) => {
      return `<button class="stage-item${i === 0 ? ' stage-item--active' : ''}" data-stage-index="${i}" aria-label="Stage ${i + 1}: ${escapeHtml(stage.title)}">
          <div class="stage-item__number">
            <span class="stage-item__num-text">${i + 1}</span>
            <svg class="stage-item__check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <div class="stage-item__info">
            <span class="stage-item__title">${escapeHtml(stage.title)}</span>
            <span class="stage-item__desc">${escapeHtml(stage.description)}</span>
          </div>
        </button>`;
    }).join('');

    // Code snippets are shown in the challenge's first language.
    const defaultLang = (challenge.languages || ['python'])[0];
    const stageContentPanels = (challenge.stages || []).map((stage, i) => {
      const snippet = stage.codeSnippets ? stage.codeSnippets[defaultLang] : null;
      const codeBlock = snippet
        ? `<div class="code-block">
              <div class="code-block__header">
                <span class="code-block__filename">${escapeHtml(snippet.filename)}</span>
                <button class="code-block__copy" aria-label="Copy code">Copy</button>
              </div>
              <pre class="code-block__body"><code>${escapeHtml(snippet.code)}</code></pre>
            </div>`
        : '';

      const terminal = stage.terminalOutput
        ? `<div class="terminal-output ${stage.terminalSuccess ? 'terminal-output--success' : 'terminal-output--error'}" data-animate-terminal="true">
              <div class="terminal-output__header">
                <span class="terminal-dot terminal-dot--red"></span>
                <span class="terminal-dot terminal-dot--yellow"></span>
                <span class="terminal-dot terminal-dot--green"></span>
                <span class="terminal-output__title">Terminal</span>
              </div>
              <pre class="terminal-output__body">${escapeHtml(stage.terminalOutput)}</pre>
            </div>`
        : '';

      const hints = (stage.hints || []).map((hint, hi) =>
        `<div class="hint-box" data-hint-index="${hi}">
            <button class="hint-box__header" aria-expanded="false">
              <span>💡 Hint ${hi + 1}</span>
              <span class="hint-box__chevron">▸</span>
            </button>
            <div class="hint-box__content"><p>${escapeHtml(hint)}</p></div>
          </div>`
      ).join('');

      return `<div class="stage-content${i === 0 ? ' stage-content--active' : ''}" data-stage-panel="${i}">
          <div class="stage-content__header">
            <span class="stage-content__number">Stage ${i + 1}</span>
            <h3 class="stage-content__title">${escapeHtml(stage.title)}</h3>
          </div>
          <div class="stage-content__instructions">${sanitizeRichHtml(stage.instructions || '')}</div>
          ${codeBlock}
          ${terminal}
          ${hints}
        </div>`;
    }).join('');

    return {
      challengeId: escapeHtml(challenge.id),
      challengeTitle: escapeHtml(challenge.title),
      challengeDescription: escapeHtml(challenge.description),
      challengeDifficulty: escapeHtml(challenge.difficulty || 'medium'),
      challengeIcon: challenge.icon || '📦',
      totalStages: challenge.totalStages || 0,
      estimatedHours: challenge.estimatedHours || 0,
      languagePills: buildLanguagePills(challenge.languages),
      stageListItems,
      stageContentPanels,
    };
  }

  return {
    buildPostReactionControls,
    buildBlogCard,
    buildPostPageVars,
    buildHomeVars,
    buildProjectCard,
    buildProjectPageVars,
    buildChallengesPageVars,
    buildChallengePageVars,
  };
}

module.exports = { createHtmlBuilders };
