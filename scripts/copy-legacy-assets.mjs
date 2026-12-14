import { access, cp, mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
    astroManagedRoutes,
    copiedRootLegacyRoutes,
    passthroughEntries,
    routeToDistPath
} from "../config/legacy-routes.mjs";

const repoRoot = process.cwd();
const distDir = path.join(repoRoot, "dist");

async function pathExists(targetPath) {
    try {
        await access(targetPath);
        return true;
    } catch {
        return false;
    }
}

async function copyEntry(entry) {
    const sourcePath = path.join(repoRoot, entry.from);
    const destinationPath = path.join(distDir, entry.to);

    if (!(await pathExists(sourcePath))) {
        throw new Error(`Missing source path: ${entry.from}`);
    }

    await rm(destinationPath, { recursive: true, force: true });
    await mkdir(path.dirname(destinationPath), { recursive: true });
    await cp(sourcePath, destinationPath, { recursive: true });
}

async function normalizeAstroCanonicalRoute(route) {
    if (route === "/") {
        return false;
    }

    const canonicalPath = path.join(distDir, routeToDistPath(route));
    const indexPath = path.join(canonicalPath, "index.html");
    const html = await readFile(indexPath);
    await rm(indexPath);
    await rmdir(canonicalPath);
    await writeFile(canonicalPath, html);
    return true;
}

if (!(await pathExists(distDir))) {
    throw new Error("dist directory is missing. Run astro build before copying legacy assets.");
}

let normalizedCanonicalCount = 0;
for (const route of astroManagedRoutes) {
    if (await normalizeAstroCanonicalRoute(route)) {
        normalizedCanonicalCount += 1;
    }
}

for (const route of copiedRootLegacyRoutes) {
    const destinationPath = path.join(distDir, routeToDistPath(route.route));
    await rm(destinationPath, { recursive: true, force: true });
    await mkdir(path.dirname(destinationPath), { recursive: true });
    await cp(path.join(repoRoot, route.source), destinationPath);
}

for (const entry of passthroughEntries) {
    await copyEntry(entry);
}

console.log(
    `Normalized ${normalizedCanonicalCount} Astro-managed route(s), copied ${copiedRootLegacyRoutes.length} legacy route file(s), and copied ${passthroughEntries.length} legacy asset path(s) into dist.`
);
