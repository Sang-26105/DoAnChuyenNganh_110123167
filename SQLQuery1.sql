-- 1. T?o C? s? d? li?u (n?u ch?a có)
IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = 'quanlychitieu_sinhvien')
BEGIN
    CREATE DATABASE quanlychitieu_sinhvien;
END
GO

USE quanlychitieu_sinhvien;
GO

-- Xóa các b?ng c? n?u ?ã l? t?o d? dang
IF OBJECT_ID('transactions', 'U') IS NOT NULL DROP TABLE transactions;
IF OBJECT_ID('budgets', 'U') IS NOT NULL DROP TABLE budgets;
IF OBJECT_ID('categories', 'U') IS NOT NULL DROP TABLE categories;
IF OBJECT_ID('users', 'U') IS NOT NULL DROP TABLE users;
GO

-- 2. B?ng Ng??i dùng (users)
CREATE TABLE users (
    id INT IDENTITY(1,1) PRIMARY KEY,
    full_name NVARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at DATETIME DEFAULT GETDATE()
);
GO

-- 3. B?ng Danh m?c Thu / Chi (categories)
CREATE TABLE categories (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NULL,
    name NVARCHAR(100) NOT NULL,
    type VARCHAR(10) NOT NULL CHECK (type IN ('expense', 'income')),
    CONSTRAINT FK_categories_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
GO

-- 4. B?ng Giao d?ch Thu / Chi (transactions)
CREATE TABLE transactions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    transaction_date DATE NOT NULL,
    note NVARCHAR(255) NULL,
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT FK_trans_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT FK_trans_categories FOREIGN KEY (category_id) REFERENCES categories(id) -- B? ON DELETE CASCADE ? ?ây ?? h?t l?i
);
GO

-- 5. B?ng H?n m?c Ngân sách Tháng (budgets)
CREATE TABLE budgets (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NULL,
    limit_amount DECIMAL(15, 2) NOT NULL,
    month_year VARCHAR(7) NOT NULL,
    created_at DATETIME DEFAULT GETDATE(),
    CONSTRAINT FK_budgets_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT FK_budgets_categories FOREIGN KEY (category_id) REFERENCES categories(id) -- B? ON DELETE CASCADE ? ?ây ?? h?t l?i
);
GO

-- 6. Chèn d? li?u danh m?c m?c ??nh
INSERT INTO categories (name, type) VALUES 
(N'?n u?ng & C?ng tin', 'expense'),
(N'Ti?n tr? & ?i?n n??c', 'expense'),
(N'H?c t?p & Giáo trình', 'expense'),
(N'X?ng xe & ?i l?i', 'expense'),
(N'Gi?i trí & B?n bè', 'expense'),
(N'?? dùng cá nhân', 'expense'),
(N'Gia ?ình chu c?p', 'income'),
(N'L??ng làm thêm / Gia s?', 'income'),
(N'H?c b?ng sinh viên', 'income'),
(N'Thu nh?p khác', 'income');
GON