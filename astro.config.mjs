import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
    output: "static",
    site: "https://jasontsemf.github.io",
    trailingSlash: "never",
    integrations: [mdx({ smartypants: false })],
    build: {
        // File-style prerendering appends .html even to routes that already have it.
        // The postbuild step flattens directory output back to the canonical .html URLs.
        format: "directory"
    }
});
