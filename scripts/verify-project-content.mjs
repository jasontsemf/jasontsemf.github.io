import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { load as parseYaml } from "js-yaml";

const repoRoot = process.cwd();
const distDir = path.join(repoRoot, "dist");
const projectContentDir = path.join(repoRoot, "src/content/projects");

function decodeHtmlEntities(text) {
    const namedEntities = new Map([
        ["amp", "&"],
        ["apos", "'"],
        ["gt", ">"],
        ["lt", "<"],
        ["nbsp", " "],
        ["quot", '"']
    ]);

    return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code) => {
        if (code.startsWith("#x")) {
            return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
        }
        if (code.startsWith("#")) {
            return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
        }
        return namedEntities.get(code.toLowerCase()) ?? entity;
    });
}

function extractCards(main) {
    // Concise external entries may render text-first (no <img>) when no thumbnail is cleared.
    return [...main.matchAll(/<li([^>]*)>\s*<a class="project-card(?: project-card--text)?" href="([^"]+)"[^>]*>\s*(?:<img class="project-image" src="([^"]+)" alt="([^"]+)"[^>]*>)?\s*<div class="project-caption">\s*<div class="project-identification">\s*<div class="project-title-line">\s*<h2[^>]*>([^<]+)<\/h2>\s*(?:<span class="project-meta">\s*<time datetime="(\d{4})">\d{4}<\/time>\s*(?:<span class="project-category">([^<]+)<\/span>)?\s*<\/span>\s*)?<\/div>\s*<p class="project-keywords">([^<]+)<\/p>\s*<\/div>\s*<p class="project-hook">([^<]+)<\/p>/g)].map(
        ([, attrs, href, image, alt, title, year, category, keywords, hook]) => ({
            href: decodeHtmlEntities(href),
            image: image ? decodeHtmlEntities(image) : undefined,
            alt: alt ? decodeHtmlEntities(alt) : undefined,
            title: renderedText(decodeHtmlEntities(title)),
            year: year ? Number(year) : undefined,
            keywords: renderedText(decodeHtmlEntities(keywords)),
            hook: renderedText(decodeHtmlEntities(hook)),
            period: Number(attrs.match(/data-period="(\d+)"/)?.[1]) || undefined,
            topics: attrs.match(/data-topics="([^"]+)"/)?.[1].split(" "),
            category: category ? decodeHtmlEntities(category) : undefined
        })
    );
}

function extractSelectedCards(main) {
    return [...main.matchAll(/<li>\s*<a class="project-selected-card" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/li>/g)].map(
        ([, href, body]) => ({
            href: decodeHtmlEntities(href),
            image: decodeHtmlEntities(body.match(/<img[^>]*src="([^"]+)"/)?.[1] ?? ""),
            alt: decodeHtmlEntities(body.match(/<img[^>]*alt="([^"]+)"/)?.[1] ?? ""),
            title: renderedText(decodeHtmlEntities(body.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1] ?? "")),
            year: Number(body.match(/<time[^>]*datetime="(\d{4})"/)?.[1]),
            keywords: [...body.matchAll(/class="project-selected-chip">([^<]+)<\/span>/g)].map(([, keyword]) => renderedText(decodeHtmlEntities(keyword))).join(" · "),
            hook: renderedText(decodeHtmlEntities(body.match(/class="project-selected-hook">([^<]+)<\/p>/)?.[1] ?? "")),
            category: decodeHtmlEntities(body.match(/class="project-selected-pill">([^<]+)<\/span>/)?.[1] ?? "")
        })
    );
}

async function listProjectContentFiles(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await listProjectContentFiles(entryPath)));
        } else if (/\.(?:md|mdx)$/.test(entry.name)) {
            files.push(entryPath);
        }
    }

    return files;
}

function parseFrontmatter(source, contentFile) {
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!match) {
        throw new Error(`Missing YAML frontmatter in ${contentFile}`);
    }

    const data = parseYaml(match[1]);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error(`Invalid YAML frontmatter object in ${contentFile}`);
    }

    return data;
}

function renderedText(value) {
    return value.trim().replace(/\s+/g, " ");
}

const files = await listProjectContentFiles(projectContentDir);
const projects = await Promise.all(files.map(async (file) => parseFrontmatter(await readFile(file, "utf8"), file)));
const archive = projects.filter((data) => data.archivePeriod !== undefined && data.hiddenFromDiscovery !== true);
const byListingOrder = (a, b) => (a.listingOrder ?? 999) - (b.listingOrder ?? 999) || a.routeKey.trim().localeCompare(b.routeKey.trim());
const selected = archive.filter((data) => data.featured).sort(byListingOrder);
archive.sort((a, b) => b.archivePeriod - a.archivePeriod ||
    (a.detailNavOrder ?? 999) - (b.detailNavOrder ?? 999) || a.routeKey.trim().localeCompare(b.routeKey.trim()));

const failures = [];
if (selected.length < 1 || selected.length > 3) failures.push("Selected projects must contain between one and three case studies.");

for (const [page, heading, companion, entries, isArchive] of [
    ["projects.html", "Selected projects", "all-projects.html", selected, false],
    ["all-projects.html", "All projects", "projects.html", archive, true]
]) {
    const html = await readFile(path.join(distDir, page), "utf8");
    const main = html.match(/<main class="project-discovery">([\s\S]*?)<\/main>/)?.[1] ?? "";
    const masthead = main.match(/<header class="project-masthead(?: project-masthead--archive)?">([\s\S]*?)<\/header>/)?.[1] ?? "";
    if (!masthead.includes(`<h1>${heading}</h1>`) || !masthead.includes(`href="${companion}"`)) {
        failures.push(`${page}: expected heading and link to ${companion} in the masthead.`);
    }
    const label = isArchive ? "Selected projects" : "All projects";
    const link = masthead.match(new RegExp(`<a class="project-switch" href="${companion}">([\\s\\S]*?)</a>`))?.[1];
    const decorativeArrow = /<svg class="project-switch-arrow" aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/;
    if (!link || !decorativeArrow.test(link) || link.replace(decorativeArrow, "").trim() !== label) {
        failures.push(`${page}: expected a link labeled ${label} with a decorative arrow.`);
    }
    const expected = entries.map((data) => ({
        href: data.route.trim(),
        image: data.listingImage?.trim(),
        alt: data.listingImageAlt?.trim(),
        title: renderedText(data.listingTitle ?? data.title),
        year: data.year,
        keywords: renderedText(data.listingSubtitle.split(",").map((keyword) => keyword.trim()).join(" · ")),
        hook: renderedText(data.listingHook),
        period: isArchive ? data.archivePeriod : undefined,
        topics: isArchive ? data.disciplines : undefined,
        category: data.listingCategory
    }));
    const rendered = isArchive ? extractCards(main) : extractSelectedCards(main);
    if (JSON.stringify(expected) !== JSON.stringify(rendered)) {
        failures.push(`${page}: built project cards do not match metadata and order.\nExpected: ${JSON.stringify(expected)}\nReceived: ${JSON.stringify(rendered)}`);
    }
}

if (failures.length) {
    console.error(`Project content verification failed:\n- ${failures.join("\n- ")}`);
    process.exit(1);
}
console.log("Project content verification passed (selected case studies and chronological archive).");
