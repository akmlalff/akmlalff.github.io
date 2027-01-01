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

function renderGroups() {
  const target = document.querySelector("#groupList");
  const nav = document.querySelector(".archive-events");
  const picker = document.querySelector("#eventPicker");
  const search = document.querySelector("#archiveSearch");
  const heading = document.querySelector("#archive-heading");
  const malware = posts.filter(post => post.category === "Malware Analysis");
  const events = sortedEventEntries(groupByEvent(posts.filter(post => post.category === "CTF")));
  const groups = new Map(events);
  const labels = ["All writeups", "Malware Analysis", "CTF Writeups", ...groups.keys()];

  function select(label) {
    picker.value = label;
    search.value = "";
    render();
    if (search.getBoundingClientRect().top < 0) {
      search.scrollIntoView({ block: "start" });
    }
  }

  for (const label of labels) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (groups.has(label)) button.className = "event-name";
    button.onclick = () => select(label);
    nav.append(button);
    picker.add(new Option(label, label));
  }

  function render() {
    const label = picker.value;
    const query = search.value.trim().toLowerCase();
    heading.textContent = label;
    for (const button of nav.children) {
      button.setAttribute("aria-pressed", button.textContent === label);
    }

    const sections = [];
    if (label === "All writeups" || label === "Malware Analysis") {
      sections.push(["Malware Analysis", malware]);
    }
    for (const [event, topics] of events) {
      if (groups.has(label) && label === event) {
        sections.push(...Object.entries(topics).sort(([a], [b]) => a.localeCompare(b)));
      } else if (label === "All writeups" || label === "CTF Writeups") {
        sections.push([event, Object.values(topics).flat()]);
      }
    }

    target.replaceChildren();
    for (const [name, entries] of sections) {
      const matches = entries.filter(post =>
        [post.title, post.category, ...post.tags].join(" ").toLowerCase().includes(query)
      );
      if (!matches.length) continue;
      const section = document.createElement("section");
      const title = document.createElement("h3");
      title.textContent = name;
      if (name !== label && name !== "Writeup" && !(matches.length === 1 && matches[0].title === name)) {
        section.append(title);
      }
      for (const post of matches.sort(byDate)) {
        const link = document.createElement("a");
        link.href = rootPrefix + post.url;
        link.textContent = post.category === "Malware Analysis" ? post.tags[1] || post.title : post.title;
        if (title.parentNode && post.title.startsWith(name + ": ")) link.textContent = post.title.slice(name.length + 2);
        section.append(link);
      }
      target.append(section);
    }
    if (!target.childElementCount) target.textContent = "No matching writeups.";
  }

  picker.onchange = () => select(picker.value);
  search.oninput = render;
  render();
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
