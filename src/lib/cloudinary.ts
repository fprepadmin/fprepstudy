export interface UploadResult {
  url: string;
  publicId?: string;
  format?: string;
  resourceType?: string;
  originalFilename?: string;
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
