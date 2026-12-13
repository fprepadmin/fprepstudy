import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";

export async function POST(req: NextRequest) {
  try {
    const cloudName =
      process.env.CLOUDINARY_CLOUD_NAME ||
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "fprep-study";

    if (!file) {
      return NextResponse.json(
        { error: "Không tìm thấy tệp để tải lên." },
        { status: 400 }
      );
    }

    if (!cloudName || cloudName === "your_cloud_name") {
      return NextResponse.json(
        {
          error:
            "Cloudinary chưa được cấu hình. Hãy thiết lập CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY và CLOUDINARY_API_SECRET trong .env.local.",
        },
        { status: 500 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // If API key & secret are configured, use signed upload via Cloudinary SDK
    if (apiKey && apiSecret && apiKey !== "your_api_key") {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });

      const isRawDoc =
        file.type === "application/pdf" ||
        file.name.endsWith(".pdf") ||
        file.name.endsWith(".doc") ||
        file.name.endsWith(".docx") ||
        file.name.endsWith(".ppt") ||
        file.name.endsWith(".pptx") ||
        file.name.endsWith(".xls") ||
        file.name.endsWith(".xlsx");

      const resourceType = file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
        ? "image"
        : isRawDoc
        ? "auto"
        : "auto";

      const result = await new Promise<{
        secure_url: string;
        public_id: string;
        format?: string;
        resource_type?: string;
      }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: resourceType,
            use_filename: true,
            unique_filename: true,
          },
          (error, uploadResult) => {
            if (error || !uploadResult) {
              reject(error || new Error("Upload failed"));
            } else {
              resolve(uploadResult);
            }
          }
        );
        stream.end(buffer);
      });

      return NextResponse.json({
        url: result.secure_url,
        publicId: result.public_id,
        format: result.format,
        resourceType: result.resource_type,
        originalFilename: file.name,
      });
    }

    // Fallback to unsigned upload preset if provided
    if (uploadPreset) {
      const cloudForm = new FormData();
      cloudForm.append("file", file);
      cloudForm.append("upload_preset", uploadPreset);
      cloudForm.append("folder", folder);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
        {
          method: "POST",
          body: cloudForm,
        }
      );

      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadJson.error?.message || "Unsigned upload failed");
      }

      return NextResponse.json({
        url: uploadJson.secure_url,
        publicId: uploadJson.public_id,
        format: uploadJson.format,
        resourceType: uploadJson.resource_type,
        originalFilename: file.name,
      });
    }

    return NextResponse.json(
      {
        error:
          "Thiếu CLOUDINARY_API_KEY/SECRET hoặc NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET.",
      },
      { status: 500 }
    );
  } catch (err) {
    console.error("Cloudinary upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Đã có lỗi xảy ra khi tải tệp lên Cloudinary.",
      },
      { status: 500 }
    );
  }
}
