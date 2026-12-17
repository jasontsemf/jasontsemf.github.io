import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { projectCategories } from "./lib/project-categories";

const contentStatus = z.enum(["legacy-wrapped", "migrated"]);
const pageKind = z.enum(["canonical", "redirect", "legacy"]);
const navKey = z.enum(["projects", "about", "contact"]);

const slugPattern = /^[a-z0-9-]+$/;
const routePattern = /^\/(?:[a-z0-9-]+\.html)?$/;
const htmlSourcePattern = /^[a-z0-9-]+\.html$/;
const listingHrefPattern = /^(?:\/?[a-z0-9-]+\.html|https?:\/\/\S+)$/;

const titleSchema = z.string().trim().min(1).max(120);
const summarySchema = z.string().trim().min(10).max(220);
const routeKeySchema = z
    .string()
    .trim()
    .regex(slugPattern, "routeKey must use lowercase letters, numbers, and hyphens only.");
const legacySourceSchema = z
    .string()
    .trim()
    .regex(htmlSourcePattern, "legacySource must match '<name>.html' and stay at the repository root.");
const routeSchema = z
    .string()
    .trim()
    .regex(routePattern, "route must be '/' or '/<slug>.html'.");

const pages = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/pages" }),
    schema: z
        .object({
            title: titleSchema,
            routeKey: routeKeySchema,
            route: routeSchema,
            legacySource: legacySourceSchema.optional(),
            kind: pageKind,
            status: contentStatus,
            navKey: navKey.optional(),
            summary: summarySchema
        })
        .superRefine((data, ctx) => {
            const expectedRoute = data.routeKey === "home" ? "/" : `/${data.routeKey}.html`;
            const expectedSource = data.routeKey === "home" ? "index.html" : `${data.routeKey}.html`;

            if (data.route !== expectedRoute) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["route"],
                    message: `route must match slug-derived value '${expectedRoute}'.`
                });
            }

            if (data.kind !== "canonical" && data.legacySource !== expectedSource) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["legacySource"],
                    message: `legacySource must match slug-derived value '${expectedSource}'.`
                });
            }

            if (data.kind === "canonical" && data.legacySource !== undefined) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["legacySource"],
                    message: "Canonical pages are Astro-owned and must not define a legacySource."
                });
            }

            if (data.kind === "canonical" && data.status !== "migrated") {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["status"],
                    message: "Canonical pages must use status 'migrated'."
                });
            }

            if (data.kind !== "canonical" && data.status !== "legacy-wrapped") {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["status"],
                    message: "Non-canonical pages must use status 'legacy-wrapped'."
                });
            }

            if (data.kind !== "canonical" && data.navKey) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["navKey"],
                    message: "Only canonical pages may define navKey."
                });
            }

            if (data.routeKey === "home" && data.navKey) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["navKey"],
                    message: "Home page cannot define navKey."
                });
            }
        })
});

const projects = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
    schema: z
        .object({
            title: titleSchema,
            titleSuffix: titleSchema.optional(),
            routeKey: routeKeySchema,
            route: z
                .string()
                .trim()
                .regex(/^\/[a-z0-9-]+\.html$/, "project route must match '/<slug>.html'."),
            year: z.number().int().min(2000).max(2100).optional(),
            detailDate: z.string().trim().min(4).max(40).optional(),
            featured: z.boolean().default(false),
            hiddenFromDiscovery: z.boolean().default(false),
            archivePeriod: z.number().int().refine((value) => /^(20\d{2}|2100)(0[1-9]|1[0-2])$/.test(String(value)), "Use a YYYYMM sort period.").optional(),
            disciplines: z.array(z.enum(["embedded", "physical", "interactive"])).default([]),
            listingHook: summarySchema.optional(),
            listingCategory: z.enum([...projectCategories]).optional(),
            listingTitle: z.string().trim().min(1).max(120).optional(),
            listingSubtitle: z.string().trim().min(1).max(160).optional(),
            // Concise external entries may ship text-first when no thumbnail is cleared.
            listingImage: z.string().trim().min(1).max(300).optional(),
            listingImageAlt: z.string().trim().min(1).max(120).optional(),
            listingHref: z
                .string()
                .trim()
                .regex(
                    listingHrefPattern,
                    "listingHref must be '<name>.html', '/<name>.html', or an absolute http(s) URL."
                )
                .optional(),
            // Concise external projects have a dedicated local page and one authoritative destination.
            entryKind: z.enum(["case-study", "external"]).default("case-study"),
            destinationUrl: z
                .string()
                .trim()
                .url()
                .regex(/^https:\/\/\S+$/, "destinationUrl must be an authoritative HTTPS URL.")
                .optional(),
            destinationPublisher: z.string().trim().min(1).max(80).optional(),
            destinationCtaLabel: z.enum(["project", "product", "site"]).optional(),
            contributionSummary: z.string().trim().min(10).max(600).optional(),
            contextSummary: z.string().trim().min(10).max(600).optional(),
            listingOrder: z.number().int().min(0).max(999).default(999),
            detailNavOrder: z.number().int().min(0).max(999).optional(),
            tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
            status: contentStatus,
            summary: summarySchema,
            socialImage: z.string().trim().min(1).max(400).optional(),
            socialDescription: summarySchema.optional(),
            socialCard: z.enum(["summary", "summary_large_image"]).default("summary_large_image"),
            includeCocoenAssets: z.boolean().default(false)
        })
        .superRefine((data, ctx) => {
            const expectedRoute = `/${data.routeKey}.html`;

            if (data.route !== expectedRoute) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["route"],
                    message: `route must match slug-derived value '${expectedRoute}'.`
                });
            }

            if (new Set(data.tags).size !== data.tags.length) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["tags"],
                    message: "tags must be unique."
                });
            }

            if (data.status === "migrated" && data.detailNavOrder === undefined) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["detailNavOrder"],
                    message: "Migrated project detail entries must define detailNavOrder."
                });
            }

            if (data.status === "migrated" && !data.detailDate) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["detailDate"],
                    message: "Migrated project detail entries must define detailDate."
                });
            }

            if (data.status !== "migrated" && data.detailNavOrder !== undefined) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["detailNavOrder"],
                    message: "Only migrated project detail entries may define detailNavOrder."
                });
            }

            if (data.listingOrder < 999 && !data.listingSubtitle) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ["listingSubtitle"],
                    message: "Projects shown in the listing (listingOrder < 999) must define listingSubtitle."
                });
            }

            if (data.featured && (data.archivePeriod === undefined || data.listingOrder === 999)) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["featured"], message: "Selected case studies require an archive period and an explicit listing order." });
            }

            if (data.featured && !data.listingCategory) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["listingCategory"], message: "Selected case studies require a category label." });
            }

            if (data.featured && data.hiddenFromDiscovery) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["hiddenFromDiscovery"], message: "Featured case studies cannot be hidden from discovery." });
            }

            if ((data.listingImage === undefined) !== (data.listingImageAlt === undefined)) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["listingImageAlt"], message: "listingImage and listingImageAlt must be defined together." });
            }

            if (data.entryKind !== "external" && data.listingImage === undefined) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["listingImage"], message: "Only external entries may omit listingImage." });
            }

            const externalFields = ["destinationUrl", "destinationPublisher", "destinationCtaLabel", "contributionSummary", "contextSummary"] as const;
            if (data.entryKind === "external") {
                for (const key of externalFields) {
                    if (!data[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "External entries require this field." });
                }
            } else if (externalFields.some((key) => data[key])) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["entryKind"], message: "Only external entries may define destination or contribution fields." });
            }

            if (data.archivePeriod !== undefined) {
                if (Math.floor(data.archivePeriod / 100) !== data.year) {
                    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["archivePeriod"], message: "The archive period must match the project year." });
                }
                for (const key of ["listingSubtitle", "listingHook"] as const) {
                    if (!data[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "Archive case studies require this field." });
                }
                if (data.disciplines.length === 0 || new Set(data.disciplines).size !== data.disciplines.length) {
                    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["disciplines"], message: "Archive case studies require at least one discipline, without duplicates." });
                }
                if (!data.listingCategory) {
                    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["listingCategory"], message: "Archive case studies require a category label." });
                }
            }
        })
});

export const collections = { pages, projects };
