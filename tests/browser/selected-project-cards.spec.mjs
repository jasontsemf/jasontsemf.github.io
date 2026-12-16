import { test, expect } from "@playwright/test";

const cardSelector = ".project-selected-card";

async function openMenu(page, isMobile) {
    if (isMobile) {
        await page.waitForLoadState("load");
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.locator(".js-jason-nav-toggle").click();
        await expect(page.locator("body")).toHaveClass(/offcanvas/);
    }
}

async function labels(card) {
    return card.locator(".project-selected-pill, .project-selected-chip").evaluateAll((elements) =>
        elements.map((element) => {
            const style = getComputedStyle(element);
            return { color: style.color, border: style.borderColor, background: style.backgroundColor };
        })
    );
}

test("approved glass cards keep their layout, labels, image loading, and canonical links", async ({ page, isMobile }) => {
    await page.goto("/projects.html");
    const cards = page.locator(cardSelector);
    await expect(cards).toHaveCount(3);
    await expect(cards.locator("h2")).toHaveText(["Stickerbox", "Neuma", "Cat.AI"]);
    await expect(cards.locator(".project-selected-pill")).toHaveText(["Startup", "Startup", "Client work"]);
    await expect(cards.locator("time")).toHaveText(["2025", "2024", "2023"]);
    await page.evaluate(() => document.fonts.ready);
    const [lead, ...secondary] = await cards.evaluateAll((elements) => elements.map((card) => {
        const { width, height } = card.getBoundingClientRect();
        return { width, height };
    }));
    if (isMobile) expect(lead.height).toBe(330);
    for (const card of secondary) {
        if (isMobile) {
            expect(card).toEqual(lead);
        } else {
            expect(lead.width).toBeGreaterThan(card.width);
            expect(lead.height).toBeGreaterThan(card.height);
        }
    }
    const metrics = await cards.evaluateAll((elements) => elements.map((card) => {
        const keywords = card.querySelector(".project-selected-keywords");
        const hook = card.querySelector(".project-selected-hook");
        const style = getComputedStyle(keywords);
        const chips = [...keywords.children].map((chip) => chip.getBoundingClientRect());
        const bounds = keywords.getBoundingClientRect();
        return {
            rows: new Set(chips.map((chip) => Math.round(chip.top - bounds.top))).size,
            chipsFit: chips.every((chip) => chip.left >= bounds.left && chip.right <= bounds.right && chip.bottom <= bounds.bottom),
            hookDisplay: getComputedStyle(hook).display,
            gap: hook.getBoundingClientRect().top - chips.at(-1).bottom,
            rowGap: style.rowGap,
            columnGap: style.columnGap,
            hookInsideCard: hook.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom,
            pillColor: getComputedStyle(card.querySelector(".project-selected-pill")).color
        };
    }));
    for (const metric of metrics) {
        expect(metric).toMatchObject({ chipsFit: true, rowGap: "4px", columnGap: "8px", pillColor: "rgb(255, 255, 255)" });
        if (isMobile) expect(metric).toMatchObject({ rows: 2, hookDisplay: "none" });
        else expect(metric).toMatchObject({ hookDisplay: "block", gap: 10, hookInsideCard: true });
    }
    const expectedCards = [
        ["/stickerbox.html", ["Production Firmware", "Connectivity", "OTA & Security", "Factory"]],
        ["/neuma.html", ["Neural Sensing", "Hardware Integration", "Firmware"]],
        ["/cat-ai.html", ["Edge AI", "PyTorch", "Quantization", "CNN Deployment"]]
    ];
    for (const [index, [route, chips]] of expectedCards.entries()) {
        await expect(cards.nth(index)).toHaveAttribute("href", route);
        await expect(cards.nth(index)).not.toHaveAttribute("target", "_blank");
        await expect(cards.nth(index).locator(".project-selected-chip")).toHaveText(chips);
        const image = cards.nth(index).locator("img");
        await expect(image).toHaveAttribute("loading", index === 0 ? "eager" : "lazy");
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
        await expect(image).toHaveCSS("object-fit", "cover");
        await expect(image).toHaveCSS("top", index === 0 && isMobile ? "-48px" : "0px");
        if (index === 0) {
            await expect(image).toHaveAttribute("src", "project/stickerbox/stickerbox-listing.webp");
            expect(await image.evaluate((img) => [img.naturalWidth, img.naturalHeight])).toEqual([1024, 1024]);
        } else if (route === "/neuma.html") {
            await expect(image).toHaveAttribute("src", "project/neuma/neuma-listing.jpg");
            expect(await image.evaluate((img) => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 772]);
        }
    }
    await expect(cards.getByText(/view case study/i)).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("desktop hover lifts the card and zooms the image without changing labels", async ({ page, isMobile }) => {
    test.skip(isMobile, "Hover is intentionally restricted to fine pointers.");
    await page.goto("/projects.html");
    const card = page.locator(cardSelector).first();
    const before = await labels(card);
    await card.hover();
    await expect(card).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, -3)");
    await expect(card.locator("img")).toHaveCSS("transform", "matrix(1.025, 0, 0, 1.025, 0, 0)");
    expect(await labels(card)).toEqual(before);
    await expect(card.locator("h2")).toHaveCSS("text-decoration-line", "none");
    await page.mouse.move(0, 0);
    await page.locator(".project-switch").focus();
    await page.keyboard.press("Tab");
    await expect(card).toBeFocused();
    await expect(card).toHaveCSS("outline-style", "solid");
    await expect(card).toHaveCSS("outline-width", "3px");
});

test("reduced motion disables transforms and transitions", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/projects.html");
    const card = page.locator(cardSelector).first();
    await card.hover();
    await expect(card).toHaveCSS("transform", "none");
    await expect(card.locator("img")).toHaveCSS("transform", "none");
    await expect(card).toHaveCSS("transition-duration", "0s");
    await expect(card.locator("img")).toHaveCSS("transition-duration", "0s");
});

test("Home, detail, and archive navigation return to the approved projects listing", async ({ page, isMobile, baseURL }) => {
    await page.goto("/projects.html");
    await openMenu(page, isMobile);
    await page.locator("#jason-logo a").click();
    await expect(page).toHaveURL(new URL("index.html", baseURL).href);
    await openMenu(page, isMobile);
    await page.locator("#jason-main-menu a").filter({ hasText: /^Projects$/ }).click();
    await expect(page).toHaveURL(new URL("projects.html", baseURL).href);
    await expect(page.locator(cardSelector)).toHaveCount(3);
    await page.locator(cardSelector).first().click();
    await expect(page).toHaveURL(new URL("stickerbox.html", baseURL).href);
    await expect(page.getByRole("link", { name: /View the official Hapiko product/ })).toHaveAttribute("href", "https://stickerbox.com");
    await openMenu(page, isMobile);
    await page.locator("#jason-main-menu a").filter({ hasText: /^Projects$/ }).click();
    await expect(page.locator(cardSelector)).toHaveCount(3);
    await page.locator(".project-switch").click();
    await expect(page).toHaveURL(new URL("all-projects.html", baseURL).href);
    const archiveCards = page.locator(".project-archive .project-card");
    await expect(archiveCards).toHaveCount(11);
    await expect(page.getByRole("status")).toHaveText("11 projects");
    await expect(archiveCards.filter({ hasText: "BinWatch" })).toHaveAttribute("href", "/binwatch.html");
    await expect(archiveCards.filter({ hasText: "Stickerbox" })).toHaveAttribute("href", "/stickerbox.html");
    await expect(archiveCards.filter({ hasText: "Neuma" })).toHaveAttribute("href", "/neuma.html");
    await expect(archiveCards.filter({ hasText: "OptiMice" })).toHaveAttribute("href", "/optimice.html");
    await expect(archiveCards.filter({ hasText: "Stickerbox" }).locator(".project-hook")).toBeVisible();
    await expect(archiveCards.filter({ hasText: "Neuma" }).locator(".project-hook")).toBeVisible();
    await page.locator(".project-switch").click();
    await expect(page.locator(cardSelector)).toHaveCount(3);
    await expect(page).toHaveURL(new URL("projects.html", baseURL).href);
});
