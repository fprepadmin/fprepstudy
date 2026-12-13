export interface UploadResult {
  url: string;
  publicId?: string;
  format?: string;
  resourceType?: string;
  originalFilename?: string;
}

/**
 * Tự động nén & chuyển định dạng WebP/AVIF qua Cloudinary CDN (f_auto,q_auto)
 * Giúp ảnh thumbnail 5MB chỉ còn ~40-80KB -> tải siêu nhanh trên web & mobile.
 */
export function optimizeImageUrl(
  url?: string | null,
  options?: { width?: number; height?: number; crop?: "fill" | "limit"; format?: "auto" | "jpg" }
): string {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }
  // Avoid double-transforming if already has f_auto/f_jpg/q_auto
  if (/\/upload\/[^/]*(f_auto|f_jpg|q_auto|w_\d+)/.test(url)) {
    return url;
  }
  const width = options?.width || 800;
  const format = options?.format || "auto";
  const crop = options?.crop || "limit";
  const parts = [`f_${format}`, "q_auto:good", `w_${width}`];
  if (options?.height) {
    parts.push(`h_${options.height}`);
    parts.push(`c_${options.crop || "fill"}`);
  } else {
    parts.push(`c_${crop}`);
  }
  return url.replace("/upload/", `/upload/${parts.join(",")}/`);
}

/**
 * Chuẩn hóa ảnh OG 1200x630 JPG nhẹ (~80KB) để Facebook / Zalo / Messenger / Telegram luôn hiển thị đẹp & nhanh.
 */
export function optimizeOgImageUrl(url?: string | null): string {
  if (!url) return "";
  return optimizeImageUrl(url, {
    width: 1200,
    height: 630,
    crop: "fill",
    format: "jpg",
  });
}

/**
 * Upload file lên Cloudinary bằng Unsigned Upload Preset (Cloud Name + Upload Preset)
 * Hỗ trợ ảnh thumbnail, video bài giảng, PDF, slide, tài liệu mà không bị giới hạn dung lượng API route.
 */
export async function uploadToCloudinary(
  file: File,
  folder: string = "fprep-study"
): Promise<UploadResult> {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (cloudName && uploadPreset) {
    const cloudForm = new FormData();
    cloudForm.append("file", file);
    cloudForm.append("upload_preset", uploadPreset);
    cloudForm.append("folder", folder);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      {
        method: "POST",
        body: cloudForm,
      }
    );

    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data.error?.message || "Tải tệp lên Cloudinary thất bại"
      );
    }

    return {
      url: data.secure_url,
      publicId: data.public_id,
      format: data.format,
      resourceType: data.resource_type,
      originalFilename: file.name,
    };
  }

  // Fallback to server route if env is server-only
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Tải tệp lên Cloudinary thất bại");
  }

  return data as UploadResult;
}
