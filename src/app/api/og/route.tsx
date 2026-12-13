import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title =
    searchParams.get("title") || "FPREP STUDY — Học trực tuyến & Luyện đề";
  const subtitle =
    searchParams.get("subtitle") ||
    "Khoá học bài bản, luyện đề ngay không cần đăng nhập và kho học liệu số miễn phí.";
  const badge = searchParams.get("badge") || "FPREP STUDY";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background:
            "linear-gradient(135deg, #4f46e5 0%, #2563eb 55%, #06b6d4 100%)",
          padding: "64px",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              background: "rgba(255,255,255,0.18)",
              padding: "10px 24px",
              borderRadius: "9999px",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.04em",
            }}
          >
            {badge}
          </div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 800,
              opacity: 0.95,
            }}
          >
            FPREP STUDY
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 28,
              lineHeight: 1.4,
              color: "#e0f2fe",
              maxWidth: "960px",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.25)",
            paddingTop: "24px",
            fontSize: 22,
            color: "#e0e7ff",
          }}
        >
          <span>Học trực tuyến • Luyện đề chấm điểm tự động • Học liệu số</span>
          <span style={{ fontWeight: 700, color: "#ffffff" }}>Học ngay miễn phí →</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
