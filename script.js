let courseData = null;

async function loadData() {
    const res = await fetch("./data/gfg_java_full.json");
    if (!res.ok) {
        throw new Error("Failed to load JSON: " + res.status);
    }
    const data = await res.json();
    return data;
}

/* Escape HTML special characters */
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/* Ignore useless scraped lines */
const IGNORE_LINES = new Set([
    "Last Updated :",
    "Last Updated:",
    "Comments",
    "Improve",
    "Suggest changes",
    "Like",
    "Report"
]);

/* Heuristic: is this line a heading? */
function isHeadingCandidate(line) {
    const l = line.trim();
    if (!l) return false;
    if (l.length > 70) return false;
    if (/[.?!]/.test(l)) return false;
    if (IGNORE_LINES.has(l)) return false;
    return true;
}

/* Convert raw plain text from JSON into HTML (h2, p, pre) */
function formatContent(raw) {
    const lines = raw.split(/\r?\n/);
    const parts = [];
    let inCode = false;
    let codeTokens = [];
    let codeLines = [];

    const flushCodeLine = () => {
        if (codeTokens.length) {
            codeLines.push(codeTokens.join(" "));
            codeTokens = [];
        }
    };

    const flushCodeBlock = () => {
        if (codeLines.length) {
            const escapedLines = codeLines.map(escapeHtml).join("\n");
            parts.push("<pre>" + escapedLines + "</pre>");
            codeLines = [];
        }
    };

    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        const stripped = line.trim();

        // skip noise like "1.10k Likes"
        if (!inCode && (IGNORE_LINES.has(stripped) || /Likes$/i.test(stripped))) {
            i++;
            continue;
        }

        if (!inCode) {
            // Start of a code block in your JSON is usually a line "Java"
            if (stripped === "Java") {
                inCode = true;
                codeTokens = [];
                codeLines = [];
                i++;
                continue;
            }

            if (isHeadingCandidate(stripped)) {
                parts.push("<h2>" + escapeHtml(stripped) + "</h2>");
            } else if (stripped) {
                parts.push("<p>" + escapeHtml(stripped) + "</p>");
            } else {
                parts.push("<br>");
            }
            i++;
        } else {
            // Inside code block
            // End conditions: Output / Explanation / blank line
            if (
                stripped === "Output" ||
                stripped === "Explanation:" ||
                stripped === "Explanation" ||
                stripped === ""
            ) {
                flushCodeLine();
                flushCodeBlock();
                inCode = false;
                // don't consume this line; handle in outer logic
                continue;
            }

            const token = stripped;
            codeTokens.push(token);

            // End a code line at common delimiters
            if (
                token.indexOf(";") !== -1 ||
                token === "{" ||
                token === "}" ||
                token === "*/" ||
                token.startsWith("//")
            ) {
                flushCodeLine();
            }

            i++;
        }
    }

    // If file ended while in a code block
    if (inCode) {
        flushCodeLine();
        flushCodeBlock();
    }

    return parts.join("\n");
}

function renderTopics(data) {
    const topicsList = document.getElementById("topics");
    topicsList.innerHTML = "";

    Object.entries(data).forEach(([topicName, subtopics]) => {
        const topicLi = document.createElement("li");
        topicLi.className = "topic";

        const topicHeader = document.createElement("strong");
        topicHeader.textContent = topicName;

        const subList = document.createElement("ul");
        subList.className = "subtopic";

        subtopics.forEach((sub, index) => {
            const subItem = document.createElement("li");
            const link = document.createElement("a");

            link.href = "#";
            link.textContent = sub.title;
            link.dataset.topic = topicName;
            link.dataset.index = index;

            link.addEventListener("click", onSubtopicClick);

            subItem.appendChild(link);
            subList.appendChild(subItem);
        });

        // Expand/collapse topic
        topicHeader.addEventListener("click", () => {
            topicLi.classList.toggle("collapsed");
        });

        topicLi.appendChild(topicHeader);
        topicLi.appendChild(subList);
        topicsList.appendChild(topicLi);
    });
}

function onSubtopicClick(e) {
    e.preventDefault();

    // Remove previous active state
    document.querySelectorAll(".subtopic a.active").forEach(a => {
        a.classList.remove("active");
    });

    this.classList.add("active");

    const topicName = this.dataset.topic;
    const index = Number(this.dataset.index);

    const sub = courseData[topicName][index];
    const titleEl = document.getElementById("title");
    const articleEl = document.getElementById("article");

    titleEl.textContent = sub.title || "Untitled";

    const rawContent = sub.content || "";
    const htmlContent = formatContent(rawContent);
    articleEl.innerHTML = htmlContent;

    // Scroll content area to top when changing topic
    document.querySelector(".content").scrollTop = 0;

    // On mobile, hide sidebar after selecting a topic
    const sidebar = document.querySelector(".sidebar");
    if (window.innerWidth <= 768 && sidebar.classList.contains("show")) {
        sidebar.classList.remove("show");
    }
}

function selectFirstSubtopicIfAny() {
    const firstLink = document.querySelector(".subtopic a");
    if (firstLink) {
        firstLink.click();
    }
}

function setupHamburger() {
    const btn = document.getElementById("menu-toggle");
    const sidebar = document.querySelector(".sidebar");

    if (!btn || !sidebar) return;

    btn.addEventListener("click", () => {
        sidebar.classList.toggle("show");
    });
}

// Init
loadData()
    .then(data => {
        courseData = data;
        renderTopics(data);
        setupHamburger();
        selectFirstSubtopicIfAny();
    })
    .catch(err => {
        console.error("Error loading data:", err);
        const articleEl = document.getElementById("article");
        if (articleEl) {
            articleEl.textContent = "Failed to load course content.";
        }
    });
