import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";

let cachedLogoDataUri: string | null = null;

function getLogoDataUri(): string | null {
  if (cachedLogoDataUri) return cachedLogoDataUri;
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.png");
    const buffer = fs.readFileSync(logoPath);
    cachedLogoDataUri = `data:image/png;base64,${buffer.toString("base64")}`;
    return cachedLogoDataUri;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title =
    searchParams.get("title") || "FPREP STUDY — Học bài bản, Luyện đề thông minh";
  const subtitle =
    searchParams.get("subtitle") ||
    "Khoá học theo lộ trình, luyện đề chấm điểm tự động ngay không cần đăng nhập và kho học liệu số miễn phí.";
  const badge = (searchParams.get("badge") || "FPREP STUDY").toUpperCase();

  const logoSrc = getLogoDataUri();
  const titleFontSize = title.length > 62 ? 40 : title.length > 40 ? 46 : 54;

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
            "linear-gradient(135deg, #ffffff 0%, #eef2ff 52%, #fff7ed 100%)",
          position: "relative",
          fontFamily: "sans-serif",
          overflow: "hidden",
        }}
      >
        {/* Top Vivid Brand Gradient Strip */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "12px",
            background:
              "linear-gradient(90deg, #0c2563 0%, #4f46e5 45%, #7c3aed 72%, #f97316 100%)",
            display: "flex",
          }}
        />

        {/* Ambient Soft Glows */}
        <div
          style={{
            position: "absolute",
            top: "-120px",
            right: "-90px",
            width: "420px",
            height: "420px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(99,102,241,0.18) 0%, rgba(99,102,241,0) 70%)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-140px",
            left: "-100px",
            width: "420px",
            height: "420px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(249,115,22,0.16) 0%, rgba(249,115,22,0) 70%)",
            display: "flex",
          }}
        />

        {/* Main Content Container */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            width: "100%",
            padding: "48px 56px 40px 56px",
          }}
        >
          {/* Header Row: Real Brand Logo + Category Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              {logoSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoSrc}
                  alt="FPREP STUDY"
                  style={{ height: "64px", width: "auto", objectFit: "contain" }}
                />
              ) : (
                <div
                  style={{
                    fontSize: 34,
                    fontWeight: 900,
                    color: "#0c2563",
                    letterSpacing: "-0.02em",
                  }}
                >
                  FPREP STUDY
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                background:
                  "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)",
                color: "#ffffff",
                padding: "11px 24px",
                borderRadius: "9999px",
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: "0.06em",
                boxShadow: "0 10px 24px -8px rgba(79,70,229,0.45)",
              }}
            >
              {badge}
            </div>
          </div>

          {/* Middle Split: Title & Subtitle (Left) + Sleek Dark Feature Card (Right) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "40px",
              marginTop: "10px",
              marginBottom: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "18px",
                flex: 1,
              }}
            >
              <div
                style={{
                  fontSize: titleFontSize,
                  fontWeight: 900,
                  lineHeight: 1.15,
                  color: "#0f172a",
                  letterSpacing: "-0.025em",
                }}
              >
                {title}
              </div>

              <div
                style={{
                  fontSize: 23,
                  lineHeight: 1.45,
                  color: "#475569",
                  fontWeight: 500,
                }}
              >
                {subtitle}
              </div>
            </div>

            {/* Right Visual Showcase Card */}
            <div
              style={{
                width: "310px",
                borderRadius: "28px",
                background:
                  "linear-gradient(145deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)",
                padding: "26px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
                color: "#ffffff",
                boxShadow: "0 24px 48px -18px rgba(15,23,42,0.45)",
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: "#fb923c",
                    letterSpacing: "0.08em",
                  }}
                >
                  NỀN TẢNG HỌC TẬP
                </span>
                <span
                  style={{
                    width: "12px",
                    height: "12px",
                    borderRadius: "9999px",
                    background: "#34d399",
                  }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {[
                  "Luyện đề chấm điểm ngay",
                  "Chế độ ôn tập Quizizz",
                  "Học ngay không cần ĐN",
                  "Chuẩn 4 dạng thức mới",
                ].map((item) => (
                  <div
                    key={item}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      background: "rgba(255,255,255,0.08)",
                      padding: "10px 14px",
                      borderRadius: "14px",
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#f8fafc",
                    }}
                  >
                    <span
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "9999px",
                        background: "#34d399",
                        display: "flex",
                      }}
                    />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "2px solid rgba(15,23,42,0.08)",
              paddingTop: "22px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                fontSize: 20,
                fontWeight: 700,
                color: "#334155",
              }}
            >
              <span style={{ color: "#0c2563", fontWeight: 900 }}>
                FPREP STUDY
              </span>
              <span style={{ color: "#cbd5e1" }}>•</span>
              <span>Khoá học • Luyện đề • Học liệu số</span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background:
                  "linear-gradient(135deg, #f97316 0%, #ea580c 100%)",
                color: "#ffffff",
                padding: "12px 26px",
                borderRadius: "16px",
                fontSize: 20,
                fontWeight: 800,
                boxShadow: "0 12px 24px -8px rgba(249,115,22,0.5)",
              }}
            >
              Học ngay miễn phí →
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
