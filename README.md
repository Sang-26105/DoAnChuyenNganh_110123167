# Hệ Thống Hỗ Trợ Quản Lý Chi Tiêu Cá Nhân Cho Sinh Viên

Đồ án chuyên ngành ngành Công nghệ Thông tin – Trường Kỹ thuật và Công nghệ, Trường Đại học Trà Vinh.

## 👤 Thông tin sinh viên
- **Họ và tên:** Lê Thanh Sang
- **MSSV:** 110123167
- **Lớp:** DA23TTD
- **Giảng viên hướng dẫn:** ThS. Võ Thành C
- **Năm thực hiện:** 2026

---

## 📌 Giới thiệu đề tài
Ứng dụng web hỗ trợ sinh viên ghi nhận thu chi hằng ngày, theo dõi số dư tách biệt theo 3 nguồn ví (Tiền mặt, Ngân hàng, Ví điện tử), kiểm soát hạn mức ngân sách thông minh và quản lý các khoản mục đặc thù như mục tiêu tiết kiệm, sổ nợ nhóm và hóa đơn định kỳ.

## ✨ Các tính năng chính
- **Tài khoản & Bảo mật:** Đăng ký/đăng nhập (mã hóa mật khẩu bằng `bcryptjs`), đăng nhập nhanh bằng **Google OAuth 2.0**, quản lý hồ sơ sinh viên (tự động nén ảnh đại diện `350x350px`), đổi mật khẩu.
- **Quản lý Thu/Chi & Đa nguồn ví:** Thêm/sửa/xóa, tìm kiếm và lọc giao dịch theo từ khóa, loại, danh mục và tháng; chuyển tiền giữa 3 nguồn ví không làm sai lệch tổng Thu/Chi tháng.
- **Cảnh báo hạn mức 3 cấp độ:** Tự động cảnh báo khi vượt hạn mức tháng, chi tiêu đột biến trong ngày, hoặc tốc độ chi nhanh hơn số ngày đã trôi qua kèm gợi ý mức chi an toàn cho những ngày còn lại.
- **Mục tiêu tiết kiệm (Heo đất sinh viên):** Tạo nhiều mục tiêu có hạn chót, theo dõi tiến độ và tự tính số tiền cần để dành mỗi ngày.
- **Sổ nợ & Chia tiền nhóm:** Ghi nhận hai chiều (*Bạn nợ mình / Mình nợ bạn*), nhắc hạn trả nợ và tùy chọn tự động đồng bộ Thu/Chi khi tất toán.
- **Chi tiêu định kỳ:** Nhắc lịch đóng tiền phòng trọ, điện nước, Wifi, 4G trước 5 ngày và ghi nhận thanh toán chỉ với 1 cú nhấp chuột.
- **Báo cáo & Xuất dữ liệu:** 3 biểu đồ tương tác bằng **Chart.js** (cơ cấu chi tiêu, so sánh Thu/Chi, xu hướng 6 tháng), xuất báo cáo **CSV** (chuẩn UTF-8 mở đúng tiếng Việt trên Excel) và sao lưu toàn bộ tài khoản ra **JSON**.
- **Trợ lý Tài chính AI (AI Chat Widget):** Hỏi đáp nhanh về số dư, hạn mức, sổ nợ và mẹo tiết kiệm dựa trên dữ liệu thực của tài khoản.

---

## 🛠️ Công nghệ sử dụng
- **Frontend:** HTML5, CSS3, Bootstrap 5.3.2, Bootstrap Icons, JavaScript (ES6+), Chart.js
- **Backend:** Node.js, Express.js (v5.3.0), `mysql2/promise`, `bcryptjs`, `google-auth-library`, `cors`
- **Cơ sở dữ liệu:** MySQL (`quanlychitieu_sinhvien` – gồm 7 bảng: `users`, `categories`, `transactions`, `budgets`, `savings_goals`, `debts`, `recurring_expenses`)

---

## 📂 Cấu trúc thư mục
```text
├── Backend/                        # Mã nguồn máy chủ Node.js / Express & package.json
├── index.html                      # Giao diện chính của ứng dụng
├── style.css                       # Định dạng giao diện & Responsive
├── script.js                       # Xử lý logic Frontend, Fetch API, Chart.js, AI Chat
├── SQLQuery1.sql                   # Tệp SQL khởi tạo cơ sở dữ liệu MySQL
├── 110123167_LeThanhSang_BCCN.docx # Báo cáo đồ án chuyên ngành (Word)
├── 110123167_LeThanhSang_BCCN.pdf  # Báo cáo đồ án chuyên ngành (PDF)
├── 110123167_LeThanhSang_DecuongCN.doc # Đề cương đồ án
├── 110123167_LeThanhSang_Poster.pdf    # Poster báo cáo
└── ThuyetTrinh_DoAnChuyenNganh_LeThanhSang.pptx # Slide thuyết trình
