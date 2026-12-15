/**
 * Lightweight server-side Firestore REST fetcher for Next.js generateMetadata (SEO & OG thumbnails).
 * Works cleanly on SSR without needing Firebase Admin service account credentials for public documents.
 */

export interface SeoDocMeta {
  title: string;
  description: string;
  thumbnailUrl?: string;
  category?: string;
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
}

function getStringField(
  fields: Record<string, FirestoreValue> | undefined,
  key: string
): string {
  return fields?.[key]?.stringValue || "";
}

export async function fetchPublicDocForSeo(
  collectionName: "courses" | "exams" | "materials",
  docId: string
): Promise<SeoDocMeta | null> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId || projectId === "your_project_id") {
    return null;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionName}/${encodeURIComponent(
      docId
    )}`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return null;

    const data = await res.json();
    const fields = data.fields as Record<string, FirestoreValue> | undefined;
    if (!fields) return null;

    const title = getStringField(fields, "title");
    const description =
      getStringField(fields, "shortDescription") ||
      getStringField(fields, "description");
    const thumbnailUrl = getStringField(fields, "thumbnailUrl");
    const category = getStringField(fields, "category");

    if (!title) return null;
    return { title, description, thumbnailUrl, category };
  } catch {
    return null;
  }
}

export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

function toFastOgCloudinaryUrl(url: string): string {
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  if (/\/upload\/[^/]*(f_jpg|f_auto|w_\d+)/.test(url)) {
    return url;
  }
  return url.replace("/upload/", "/upload/f_jpg,q_auto:good,w_1200,h_630,c_fill/");
}

export function buildOgImageUrl(params: {
  title: string;
  subtitle?: string;
  badge?: string;
  thumbnailUrl?: string;
}): string {
  if (params.thumbnailUrl && params.thumbnailUrl.startsWith("http")) {
    return toFastOgCloudinaryUrl(params.thumbnailUrl);
  }
  const siteUrl = getSiteUrl();
  const sp = new URLSearchParams();
  sp.set("v", "3");
  sp.set("title", params.title.slice(0, 90));
  if (params.subtitle) sp.set("subtitle", params.subtitle.slice(0, 120));
  if (params.badge) sp.set("badge", params.badge);
  return `${siteUrl}/api/og?${sp.toString()}`;
}
