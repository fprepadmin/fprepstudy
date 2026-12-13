import type { Metadata } from "next";
import { Suspense } from "react";
import {
  fetchPublicDocForSeo,
  buildOgImageUrl,
  getSiteUrl,
} from "@/lib/seo-fetch";
import { CourseLearnClient } from "@/components/CourseLearnClient";
import { FprepLoader } from "@/components/FprepLoader";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const doc = await fetchPublicDocForSeo("courses", id);
  const title = doc?.title || "Vào học khoá học";
  const description =
    doc?.description ||
    "Học trực tuyến và luyện đề chất lượng cao trên nền tảng FPREP STUDY.";
  const ogImage = buildOgImageUrl({
    title,
    subtitle: description,
    badge: doc?.category || "KHOÁ HỌC",
    thumbnailUrl: doc?.thumbnailUrl,
  });
  const url = `${getSiteUrl()}/courses/${id}/learn`;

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

export default async function CourseLearnPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={<FprepLoader fullscreen />}>
      <CourseLearnClient courseId={id} />
    </Suspense>
  );
}
