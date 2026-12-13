import type { Metadata } from "next";
import {
  fetchPublicDocForSeo,
  buildOgImageUrl,
  getSiteUrl,
} from "@/lib/seo-fetch";
import { CourseDetailClient } from "@/components/CourseDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const doc = await fetchPublicDocForSeo("courses", id);
  const title = doc?.title || "Chi tiết khoá học";
  const description =
    doc?.description ||
    "Học trực tuyến và luyện đề chất lượng cao trên nền tảng FPREP STUDY.";
  const ogImage = buildOgImageUrl({
    title,
    subtitle: description,
    badge: doc?.category || "KHOÁ HỌC",
    thumbnailUrl: doc?.thumbnailUrl,
  });
  const url = `${getSiteUrl()}/courses/${id}`;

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

export default async function CourseDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <CourseDetailClient courseId={id} />;
}
