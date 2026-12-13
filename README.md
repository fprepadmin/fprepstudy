# FPREP STUDY — Nền tảng Khoá học, Luyện đề & Học liệu số

Hệ thống học trực tuyến đầy đủ CRUD với 2 vai trò chính (**Admin** và **Học sinh**), hỗ trợ **học ngay & luyện đề ngay không cần đăng nhập**, đăng nhập **Google (Firebase Auth)**, lưu trữ dữ liệu **Cloud Firestore**, upload tài nguyên qua **Cloudinary**, chuẩn **SEO & OpenGraph thumbnail** khi chia sẻ link.

## Tính năng chính

### 1. Vai trò Quản trị viên (Admin — `/admin`)
- **Khoá học (`/admin/courses`)**: Đầy đủ CRUD khoá học thường & khoá luyện đề, upload ảnh thumbnail Cloudinary, bật/tắt chế độ **"Học ngay không cần đăng nhập"**, chia sẻ link có ảnh thumbnail SEO.
- **Bài học (`/admin/courses/[id]/lessons`)**: Đầy đủ CRUD bài học theo chương, gắn video (YouTube/Vimeo/Cloudinary), đính kèm tài liệu PDF/Slide/Doc, và gán đề thi trực tiếp vào bài học.
- **Đề thi (`/admin/exams`)**: Đầy đủ CRUD đề thi ngoài hoặc đề gán vào khoá học/bài học, trình tạo câu hỏi trắc nghiệm có ảnh minh họa & giải thích đáp án, bật/tắt **"Làm ngay không cần đăng nhập"**.
- **Học liệu số (`/admin/materials`)**: Đầy đủ CRUD tài liệu PDF, Slide, Doc, Video, Hình ảnh, Liên kết, tải lên Cloudinary và chia sẻ công khai.
- **Người dùng (`/admin/users`)**: Xem danh sách học viên đã đăng nhập Google và cấp/gỡ quyền Admin.

### 2. Vai trò Học sinh & Khách truy cập
- **Đăng nhập Google (`/login`)** một chạm với Firebase Authentication.
- **Học ngay không cần đăng nhập** với các khoá học / khoá luyện đề / học liệu số được Admin mở công khai.
- **Đăng ký khoá học & lưu tiến độ (`/courses`, `/my-courses`)**: Xem video, đọc ghi chú, tải tài liệu, làm đề kiểm tra bài học và đánh dấu hoàn thành bài.
- **Luyện đề trực tuyến (`/exams`, `/exams/[id]`, `/my-attempts`)**: Đồng hồ đếm ngược, bảng điều hướng câu hỏi, đánh dấu xem lại, chấm điểm tự động tức thì và xem lời giải chi tiết từng câu.
- **Giao diện sáng, nút to rõ, menu dọc tối ưu mọi thiết bị**: Sidebar dọc thu gọn được trên Desktop, Drawer menu dọc + thanh điều hướng nhanh trên Mobile/Tablet.

## Cài đặt & Chạy dự án

### 1. Cài đặt dependencies
```bash
npm install
```

### 2. Cấu hình biến môi trường
Sao chép `.env.example` thành `.env.local` và điền thông tin:
- **Firebase**: Tạo project tại [Firebase Console](https://console.firebase.google.com), bật **Authentication -> Sign-in method -> Google**, và tạo **Cloud Firestore Database**.
- **Admin**: Thêm email của bạn vào `NEXT_PUBLIC_ADMIN_EMAILS` trong `.env.local` (hoặc đặt `role: "admin"` cho document `users/{uid}` trên Firestore Console).
- **Cloudinary**: Lấy `Cloud Name`, `API Key`, `API Secret` từ [Cloudinary Dashboard](https://cloudinary.com).

### 3. Triển khai Firestore Security Rules
Sử dụng tệp `firestore.rules` ở thư mục gốc của dự án để cập nhật trong **Firebase Console -> Firestore Database -> Rules** (hoặc chạy `firebase deploy --only firestore:rules`).

### 4. Khởi chạy
```bash
npm run dev
```
Mở `http://localhost:3000`.
