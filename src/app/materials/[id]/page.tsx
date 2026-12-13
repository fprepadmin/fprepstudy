import type { Metadata } from "next";
import {
  fetchPublicDocForSeo,
  buildOgImageUrl,
  getSiteUrl,
} from "@/lib/seo-fetch";
import { MaterialDetailClient } from "@/components/MaterialDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const doc = await fetchPublicDocForSeo("materials", id);
  const title = doc?.title || "Học liệu số";
  const description =
    doc?.description ||
    "Xem và tải học liệu số miễn phí trên nền tảng FPREP STUDY.";
  const ogImage = buildOgImageUrl({
    title,
    subtitle: description,
    badge: doc?.category || "HỌC LIỆU SỐ",
    thumbnailUrl: doc?.thumbnailUrl,
  });
  const url = `${getSiteUrl()}/materials/${id}`;

  return {
    title,
    description,
    openGraph: {
      type: "article",
      url,
      title: `${title} | FPREP STUDY`,
      description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | FPREP STUDY`,
      description,
      images: [ogImage],
    },
  };
}

export default async function MaterialDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <MaterialDetailClient materialId={id} />;
}
