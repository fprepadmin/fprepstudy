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
  const rawTitle = searchParams.get("title") || "";
  const isDefaultTitle =
    !rawTitle ||
    rawTitle.includes("Nền tảng Học trực tuyến") ||
    rawTitle.includes("Học bài bản");

  const title = rawTitle || "Học bài bản. Luyện đề thông minh.";
  const subtitle =
    searchParams.get("subtitle") ||
    "Khoá học video lộ trình, đề thi chấm điểm tự động kèm lời giải chi tiết và kho học liệu số miễn phí.";
  const badge = searchParams.get("badge") || "Học ngay không cần đăng nhập";

  const logoSrc = getLogoDataUri();
  const titleFontSize = title.length > 62 ? 42 : title.length > 42 ? 48 : 56;

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          overflow: "hidden",
          padding: "52px 64px",
          background:
            "linear-gradient(125deg, #021844 0%, #04276B 55%, #0A3C99 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {/* Warm Orange Radial Ambient Glow (matching brand-assets/og-banner-1200x630.html) */}
        <div
          style={{
            position: "absolute",
            top: "-80px",
            right: "120px",
            width: "520px",
            height: "420px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(254, 126, 17, 0.28) 0%, rgba(254, 126, 17, 0) 68%)",
            display: "flex",
          }}
        />

        {/* Subtle Blue Ambient Glow bottom-left */}
        <div
          style={{
            position: "absolute",
            bottom: "-120px",
            left: "-60px",
            width: "480px",
            height: "420px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(59, 130, 246, 0.30) 0%, rgba(59, 130, 246, 0) 68%)",
            display: "flex",
          }}
        />

        {/* Dynamic Slanted FPREP Orange Sweep on Right */}
        <div
          style={{
            position: "absolute",
            top: "-90px",
            right: "-95px",
            width: "340px",
            height: "840px",
            background:
              "linear-gradient(160deg, #FE7E11 0%, #FF9633 65%, #E56400 100%)",
            transform: "skewX(-14deg)",
            boxShadow: "-20px 0 60px rgba(0, 0, 0, 0.38)",
            display: "flex",
          }}
        />

        {/* Subtle Speed Accent Lines */}
        <div
          style={{
            position: "absolute",
            top: "120px",
            right: "285px",
            width: "10px",
            height: "150px",
            borderRadius: "99px",
            background: "rgba(255, 255, 255, 0.16)",
            transform: "skewX(-14deg)",
            display: "flex",
          }}
        />

        {/* Brand 4-Point Sparkle Stars (SVG) */}
        <svg
          style={{ position: "absolute", top: "185px", right: "112px" }}
          width="54"
          height="54"
          viewBox="0 0 48 48"
          fill="none"
        >
          <path
            d="M24 2C24 14 34 24 46 24C34 24 24 34 24 46C24 34 14 24 2 24C14 24 24 14 24 2Z"
            fill="#FFFFFF"
          />
        </svg>
        <svg
          style={{ position: "absolute", bottom: "152px", right: "200px" }}
          width="32"
          height="32"
          viewBox="0 0 48 48"
          fill="none"
        >
          <path
            d="M24 2C24 14 34 24 46 24C34 24 24 34 24 46C24 34 14 24 2 24C14 24 24 14 24 2Z"
            fill="#FFFFFF"
            opacity="0.82"
          />
        </svg>

        {/* Bottom Brand Accent Bar */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "8px",
            background:
              "linear-gradient(90deg, #FE7E11 0%, #FFB04A 50%, #FFFFFF 50%, #FFFFFF 100%)",
            display: "flex",
          }}
        />

        {/* TOP ROW: Crisp White Logo Stage + Navy Pill Badge */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "12px 24px",
              borderRadius: "18px",
              background: "#FFFFFF",
              boxShadow: "0 14px 32px -10px rgba(0, 0, 0, 0.42)",
            }}
          >
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSrc}
                alt="FPREP STUDY"
                width={180}
                height={68}
                style={{ width: "180px", height: "68px", objectFit: "contain" }}
              />
            ) : (
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 900,
                  color: "#04276B",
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
              padding: "11px 22px",
              borderRadius: "9999px",
              background: "rgba(4, 39, 107, 0.92)",
              border: "2px solid rgba(255, 255, 255, 0.35)",
              color: "#FFFFFF",
              fontSize: 17,
              fontWeight: 800,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              boxShadow: "0 10px 24px -8px rgba(0, 0, 0, 0.35)",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 48 48" fill="none">
              <path
                d="M24 2C24 14 34 24 46 24C34 24 24 34 24 46C24 34 14 24 2 24C14 24 24 14 24 2Z"
                fill="#FFB357"
              />
            </svg>
            <span>{badge}</span>
          </div>
        </div>

        {/* MIDDLE HERO: Bold White & Amber-Gold Title + Soft Ice-Blue Subtitle */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            maxWidth: "820px",
          }}
        >
          {isDefaultTitle ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 58,
                fontWeight: 900,
                lineHeight: 1.12,
                letterSpacing: "-0.02em",
                color: "#FFFFFF",
              }}
            >
              <span>Học bài bản.</span>
              <span style={{ color: "#FFB357" }}>Luyện đề thông minh.</span>
            </div>
          ) : (
            <div
              style={{
                fontSize: titleFontSize,
                fontWeight: 900,
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                color: "#FFFFFF",
              }}
            >
              {title}
            </div>
          )}

          <div
            style={{
              fontSize: 23,
              lineHeight: 1.45,
              color: "#DCE8FF",
              fontWeight: 600,
              maxWidth: "760px",
            }}
          >
            {subtitle}
          </div>
        </div>

        {/* BOTTOM BAR: Feature Tags + Crisp White Navy CTA */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1.5px solid rgba(255, 255, 255, 0.22)",
            paddingTop: "22px",
          }}
        >
          <div style={{ display: "flex", gap: "12px" }}>
            {["Khoá học trực tuyến", "Luyện đề chấm tức thì", "Học liệu số"].map(
              (tag) => (
                <div
                  key={tag}
                  style={{
                    padding: "9px 18px",
                    borderRadius: "12px",
                    background: "rgba(255, 255, 255, 0.13)",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    color: "#FFFFFF",
                    fontSize: 16,
                    fontWeight: 700,
                    display: "flex",
                  }}
                >
                  {tag}
                </div>
              )
            )}
          </div>

          <div
            style={{
              padding: "12px 26px",
              borderRadius: "14px",
              background: "#FFFFFF",
              color: "#04276B",
              fontSize: 19,
              fontWeight: 900,
              boxShadow: "0 12px 26px -6px rgba(0, 0, 0, 0.35)",
              display: "flex",
            }}
          >
            Học ngay miễn phí →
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
