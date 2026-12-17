import { getCollection } from "astro:content";

export { projectCategories } from "./project-categories";

export const projectTopics = {
    embedded: "Embedded & electronics",
    physical: "Physical design",
    interactive: "Interactive"
} as const;

export async function getProjectDiscovery() {
    const entries = (await getCollection("projects"))
        .filter(({ data }) => data.archivePeriod !== undefined && !data.hiddenFromDiscovery);
    const byListingOrder = (a: (typeof entries)[number], b: (typeof entries)[number]) =>
        a.data.listingOrder - b.data.listingOrder || a.data.routeKey.localeCompare(b.data.routeKey);
    const selected = entries.filter(({ data }) => data.featured).sort(byListingOrder);
    if (selected.length > 3) throw new Error("Select at most three case studies for the Projects page.");

    return {
        selected,
        archive: entries.sort((a, b) =>
            b.data.archivePeriod! - a.data.archivePeriod! ||
            (a.data.detailNavOrder ?? 999) - (b.data.detailNavOrder ?? 999) ||
            a.data.routeKey.localeCompare(b.data.routeKey)
        )
    };
}
