const rootPrefix = location.pathname.includes("/posts/") ||
  location.pathname.includes("/categories/") ||
  location.pathname.includes("/movies/") ||
  location.pathname.includes("/books/") ||
  location.pathname.includes("/about/")
  ? "../"
  : "";

function applyTheme() {
  const saved = localStorage.getItem("theme") || "dark";
  document.documentElement.dataset.theme = saved;
  document.querySelectorAll(".theme-toggle").forEach(button => {
    button.textContent = saved === "light" ? "☾" : "◐";
    button.setAttribute("aria-label", saved === "light" ? "Switch to dark mode" : "Switch to light mode");
  });
}

function byDate(a, b) {
  return new Date(b.date) - new Date(a.date);
}

function escapeText(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function makeCard(post) {
  return `
    <article class="post-card">
      <a class="post-copy" href="${rootPrefix}${escapeText(post.url)}">
        <h2>${escapeText(post.title)}</h2>
        <p>${escapeText(post.excerpt)}</p>
        <div class="meta">
          <span>${escapeText(post.date)}</span>
          <span>${escapeText(post.tags.join(" / "))}</span>
        </div>
      </a>
    </article>
  `;
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function populateFilters() {
  const eventFilter = document.querySelector("#eventFilter");
  const topicFilter = document.querySelector("#topicFilter");
  if (!eventFilter || !topicFilter) return;

  const events = uniqueSorted(posts.map(post => post.tags[0] || post.category));
  const topics = uniqueSorted(posts.map(post => post.tags[1] || "Writeup"));

  eventFilter.innerHTML = `<option value="">All events</option>` +
    events.map(event => `<option value="${escapeText(event)}">${escapeText(event)}</option>`).join("");
  topicFilter.innerHTML = `<option value="">All categories</option>` +
    topics.map(topic => `<option value="${escapeText(topic)}">${escapeText(topic)}</option>`).join("");
}

function renderHome(list = posts) {
  const target = document.querySelector("#postCards");
  if (!target) return;
  target.innerHTML = [...list].sort(byDate).map(makeCard).join("") || `<p class="empty">No writeups found.</p>`;
}

function renderRails() {
  const recent = document.querySelector("#recentPosts");
  if (recent) {
    recent.innerHTML = [...posts].sort(byDate).slice(0, 5)
      .map(post => `<a href="${rootPrefix}${escapeText(post.url)}">${escapeText(post.title)}</a>`)
      .join("");
  }
}

function groupByEvent(list) {
  return list.reduce((groups, post) => {
    const event = post.tags[0] || "CTF";
    const topic = post.tags[1] || "Writeup";
    groups[event] ||= Object.create(null);
    groups[event][topic] ||= [];
    groups[event][topic].push(post);
    return groups;
  }, Object.create(null));
}

function sortedEventEntries(eventGroups) {
  return Object.entries(eventGroups)
    .sort(([, aTopics], [, bTopics]) => {
      const aNewest = Math.max(...Object.values(aTopics).flat().map(post => new Date(post.date)));
      const bNewest = Math.max(...Object.values(bTopics).flat().map(post => new Date(post.date)));
      return bNewest - aNewest;
    });
}

function renderPostLinks(entries) {
  return [...entries].sort(byDate)
    .map(post => `<a href="${rootPrefix}${escapeText(post.url)}"><span>${escapeText(post.title)}</span></a>`)
    .join("");
}

function renderEventDropdown(event, topics) {
  return `
    <details class="category-dropdown event-dropdown">
      <summary class="group-row event-row">
        <span class="folder">▱</span>
        <strong>${escapeText(event)}</strong>
        <span class="chevron">⌄</span>
      </summary>
      <div class="topic-list">
        ${Object.entries(topics).sort(([a], [b]) => a.localeCompare(b)).map(([topic, entries]) => `
          <details class="topic-dropdown">
            <summary class="topic-row">
              <span>▸</span>
              <strong>${escapeText(topic)}</strong>
            </summary>
            <div class="compact-list nested-list">
              ${renderPostLinks(entries)}
            </div>
          </details>
        `).join("")}
      </div>
    </details>
  `;
}

function renderGroups() {
  const target = document.querySelector("#groupList");
  if (!target) return;

  const malwarePosts = posts.filter(post => post.category === "Malware Analysis");
  const ctfPosts = posts.filter(post => post.category === "CTF");
  const ctfGroups = groupByEvent(ctfPosts);

  const malwareSection = malwarePosts.length ? `
    <details class="category-dropdown event-dropdown" open>
      <summary class="group-row event-row">
        <span class="folder">▱</span>
        <strong>Malware Analysis</strong>
        <span class="chevron">⌄</span>
      </summary>
      <div class="topic-list">
        <div class="compact-list nested-list direct-list">
          ${malwarePosts.sort(byDate).map(post => `<a href="${rootPrefix}${escapeText(post.url)}"><span>${escapeText(post.tags[1] || post.title)}</span></a>`).join("")}
        </div>
      </div>
    </details>
  ` : "";

  const ctfSection = ctfPosts.length ? `
    <details class="category-dropdown event-dropdown" open>
      <summary class="group-row event-row">
        <span class="folder">▱</span>
        <strong>CTF Writeups</strong>
        <span class="chevron">⌄</span>
      </summary>
      <div class="topic-list">
        ${sortedEventEntries(ctfGroups).map(([event, topics]) => renderEventDropdown(event, topics)).join("")}
      </div>
    </details>
  ` : "";

  target.innerHTML = malwareSection + ctfSection;
}

function wireSearch() {
  const input = document.querySelector("#searchInput");
  const eventFilter = document.querySelector("#eventFilter");
  const topicFilter = document.querySelector("#topicFilter");
  const clearFilters = document.querySelector("#clearFilters");

  function applyFilters() {
    const query = input ? input.value.trim().toLowerCase() : "";
    const event = eventFilter ? eventFilter.value : "";
    const topic = topicFilter ? topicFilter.value : "";
    const filtered = posts.filter(post => {
      const matchesQuery = !query ||
      [post.title, post.excerpt, post.category, ...post.tags].join(" ").toLowerCase().includes(query)
      const matchesEvent = !event || post.tags[0] === event;
      const matchesTopic = !topic || (post.tags[1] || "Writeup") === topic;
      return matchesQuery && matchesEvent && matchesTopic;
    });
    renderHome(filtered);
  }

  if (input) input.addEventListener("input", applyFilters);
  if (eventFilter) eventFilter.addEventListener("change", applyFilters);
  if (topicFilter) topicFilter.addEventListener("change", applyFilters);
  if (clearFilters) {
    clearFilters.addEventListener("click", () => {
      if (input) input.value = "";
      if (eventFilter) eventFilter.value = "";
      if (topicFilter) topicFilter.value = "";
      renderHome(posts);
    });
  }
}

function wireThemeToggle() {
  applyTheme();
  document.querySelectorAll(".theme-toggle").forEach(button => {
    button.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      localStorage.setItem("theme", next);
      applyTheme();
    });
  });
}

wireThemeToggle();
populateFilters();
renderHome();
renderRails();

if (location.pathname.includes("/categories/")) {
  renderGroups();
}

wireSearch();
