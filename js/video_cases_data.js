import { url } from "./urls.js";

const CASE_FILES = [
  "microscopic-varicocelectomy.json",
  "laser-lithotripsy.json",
  "turbt.json",
  "penile-prosthesis.json",
];

const cache = new Map();

export async function loadVideoCase(slug) {
  if (cache.has(slug)) return cache.get(slug);
  const res = await fetch(`${url}/video_cases/data/${slug}.json`);
  if (!res.ok) throw new Error(`Video case not found: ${slug}`);
  const data = await res.json();
  cache.set(slug, data);
  return data;
}

export async function loadAllVideoCases() {
  const slugs = CASE_FILES.map((f) => f.replace(/\.json$/, ""));
  const cases = await Promise.all(slugs.map(loadVideoCase));
  return cases.sort((a, b) => String(b.datePublished).localeCompare(String(a.datePublished)));
}

export function getLocalizedCase(item, lang) {
  const ar = item.ar || {};
  const en = item.en || ar;
  const isEn = lang === "en";
  const src = isEn ? en : ar;
  return {
    ...item,
    lang: isEn ? "en" : "ar",
    title: src.title || ar.title || "",
    shortDescription: src.shortDescription || ar.shortDescription || "",
    description: src.description || ar.description || "",
    procedure: src.procedure || ar.procedure || "",
    duration: src.duration || ar.duration || "",
    tags: src.tags || ar.tags || [],
    facts: src.facts || ar.facts || [],
    steps: src.steps || ar.steps || [],
    categoryLabel: isEn ? (item.category?.en || item.category?.ar) : (item.category?.ar || item.category?.en),
  };
}

export function getYouTubeEmbedUrl(id) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
    autoplay: "1",
  });
  if (origin && origin !== "null") params.set("origin", origin);
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

export function getYouTubeThumb(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function videoCaseUrl(slug) {
  return `${url}/video_cases/${slug}/`;
}
