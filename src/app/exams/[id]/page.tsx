import type { Metadata } from "next";
import { Suspense } from "react";
import {
  fetchPublicDocForSeo,
  buildOgImageUrl,
  getSiteUrl,
} from "@/lib/seo-fetch";
import { ExamPlayerClient } from "@/components/ExamPlayerClient";
import { FprepLoader } from "@/components/FprepLoader";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const doc = await fetchPublicDocForSeo("exams", id);
  const title = doc?.title || "Luyện đề thi trực tuyến";
  const description =
    doc?.description ||
    "Làm đề thi trắc nghiệm trực tuyến, chấm điểm tức thì và xem đáp án chi tiết trên FPREP STUDY.";
  const ogImage = buildOgImageUrl({
    title,
    subtitle: description,
    badge: doc?.category || "LUYỆN ĐỀ NGAY",
    thumbnailUrl: doc?.thumbnailUrl,
  });
  const url = `${getSiteUrl()}/exams/${id}`;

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

export default async function ExamDetailPage({ params }: PageProps) {
  const { id } = await params;
  return (
    <Suspense fallback={<FprepLoader fullscreen />}>
      <ExamPlayerClient examId={id} />
    </Suspense>
  );
}
