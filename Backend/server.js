const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const { OAuth2Client } = require('google-auth-library');

const app = express();
const PORT = 5000;

const GOOGLE_CLIENT_ID = '1032639711103-0e47eb6cnsn56b5q2o9f240343n0k2t3.apps.googleusercontent.com';
const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

// Trỏ thư mục tĩnh ra thư mục cha (D:\ĐỒ ÁN CHUYÊN NGÀNH) nơi chứa index.html, script.js, style.css
const PUBLIC_DIR = path.join(__dirname, '..');

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(PUBLIC_DIR));

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'quanlychitieu_sinhvien',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Tự động kiểm tra và bổ sung các cột / bảng còn thiếu trong MySQL
async function ensureDatabaseSchema() {
    try {
        const userColumns = [
            "ALTER TABLE users ADD COLUMN dob DATE NULL",
            "ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL",
            "ALTER TABLE users ADD COLUMN student_id VARCHAR(50) NULL",
            "ALTER TABLE users ADD COLUMN university VARCHAR(150) NULL",
            "ALTER TABLE users ADD COLUMN major VARCHAR(150) NULL",
            "ALTER TABLE users ADD COLUMN avatar LONGTEXT NULL"
        ];
        for (const sql of userColumns) {
            try { await pool.query(sql); } catch (e) {}
        }

        try {
            await pool.query("ALTER TABLE transactions ADD COLUMN wallet VARCHAR(30) NOT NULL DEFAULT 'cash'");
        } catch (e) {}

        try {
            await pool.query("ALTER TABLE transactions MODIFY category_id INT NULL");
        } catch (e) {}

        await pool.query(`
            CREATE TABLE IF NOT EXISTS savings_goals (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                title VARCHAR(150) NOT NULL,
                target_amount DECIMAL(15,2) NOT NULL,
                current_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
                deadline DATE NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS debts (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                type ENUM('lend','borrow') NOT NULL,
                person_name VARCHAR(100) NOT NULL,
                amount DECIMAL(15,2) NOT NULL,
                due_date DATE NULL,
                note VARCHAR(255) NULL,
                status ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS recurring_expenses (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                title VARCHAR(150) NOT NULL,
                category_id INT NULL,
                amount DECIMAL(15,2) NOT NULL,
                due_day INT NOT NULL,
                last_paid_month VARCHAR(7) NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        console.log('Đã kiểm tra và đồng bộ cấu trúc MySQL thành công.');
    } catch (err) {
        console.error('Lỗi đồng bộ cấu trúc MySQL:', err.message);
    }
}
ensureDatabaseSchema();

function formatUserResponse(user) {
    return {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email || '',
        dob: user.dob || '',
        phone: user.phone || '',
        student_id: user.student_id || '',
        university: user.university || '',
        major: user.major || '',
        avatar: user.avatar || null,
        is_google: user.password === 'GOOGLE_OAUTH'
    };
}

// ==================== 1. ĐĂNG KÝ / ĐĂNG NHẬP / GOOGLE OAUTH ====================
app.post('/api/register', async (req, res) => {
    try {
        const { full_name, username, password } = req.body;
        if (!full_name || !username || !password) {
            return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin!' });
        }

        const cleanUsername = username.trim();
        const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [cleanUsername]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Tên đăng nhập đã tồn tại!' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await pool.query(
            'INSERT INTO users (full_name, username, password) VALUES (?, ?, ?)',
            [full_name.trim(), cleanUsername, hashedPassword]
        );

        res.status(201).json({
            message: 'Đăng ký thành công!',
            user: {
                id: result.insertId,
                full_name: full_name.trim(),
                username: cleanUsername
            }
        });
    } catch (err) {
        console.error('Lỗi đăng ký:', err);
        res.status(500).json({ message: 'Lỗi máy chủ khi đăng ký!' });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ message: 'Vui lòng nhập tên đăng nhập và mật khẩu!' });
        }

        const cleanUsername = username.trim();
        const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [cleanUsername]);
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu!' });
        }

        const user = rows[0];
        if (user.password === 'GOOGLE_OAUTH') {
            return res.status(401).json({ message: 'Tài khoản này đăng ký bằng Google. Vui lòng bấm nút Đăng nhập bằng Google!' });
        }

        const isHashed = user.password && user.password.startsWith('$2');
        const isMatch = isHashed
            ? await bcrypt.compare(password, user.password)
            : password === user.password;

        if (!isMatch) {
            return res.status(401).json({ message: 'Sai tên đăng nhập hoặc mật khẩu!' });
        }

        res.json({
            message: 'Đăng nhập thành công!',
            user: formatUserResponse(user)
        });
    } catch (err) {
        console.error('Lỗi đăng nhập:', err);
        res.status(500).json({ message: 'Lỗi máy chủ khi đăng nhập!' });
    }
});

app.post('/api/google-login', async (req, res) => {
    try {
        const { credential } = req.body;
        if (!credential) {
            return res.status(400).json({ message: 'Thiếu mã xác thực Google!' });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: GOOGLE_CLIENT_ID
        });
        const payload = ticket.getPayload();
        const email = payload.email;
        const fullName = payload.name || email.split('@')[0];
        const avatarUrl = payload.picture || null;

        let [rows] = await pool.query('SELECT * FROM users WHERE email = ? OR username = ?', [email, email]);
        let user;

        if (rows.length === 0) {
            const [result] = await pool.query(
                'INSERT INTO users (full_name, username, email, password, avatar) VALUES (?, ?, ?, ?, ?)',
                [fullName, email, email, 'GOOGLE_OAUTH', avatarUrl]
            );
            const [newRows] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
            user = newRows[0];
        } else {
            user = rows[0];
        }

        res.json({
            message: 'Đăng nhập Google thành công!',
            user: formatUserResponse(user)
        });
    } catch (err) {
        console.error('Lỗi xác thực Google:', err);
        res.status(401).json({ message: 'Xác thực Google thất bại!' });
    }
});

// ==================== 2. HỒ SƠ CÁ NHÂN & ĐỔI MẬT KHẨU ====================
app.get('/api/users/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy người dùng!' });
        }
        res.json(formatUserResponse(rows[0]));
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tải hồ sơ!' });
    }
});

app.put('/api/users/:id', async (req, res) => {
    try {
        const { full_name, student_id, dob, phone, email, major, university, avatar } = req.body;
        await pool.query(
            `UPDATE users 
             SET full_name = ?, student_id = ?, dob = ?, phone = ?, email = ?, major = ?, university = ?, avatar = ?
             WHERE id = ?`,
            [
                full_name,
                student_id || null,
                dob || null,
                phone || null,
                email || null,
                major || null,
                university || null,
                avatar !== undefined ? avatar : null,
                req.params.id
            ]
        );
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
        res.json({ message: 'Cập nhật hồ sơ thành công!', user: formatUserResponse(rows[0]) });
    } catch (err) {
        console.error('Lỗi cập nhật hồ sơ:', err);
        res.status(500).json({ message: 'Lỗi cập nhật hồ sơ!' });
    }
});

app.put('/api/users/:id/password', async (req, res) => {
    try {
        const { current_password, new_password } = req.body;
        const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Không tìm thấy tài khoản!' });
        }

        const user = rows[0];
        if (user.password !== 'GOOGLE_OAUTH') {
            const isHashed = user.password && user.password.startsWith('$2');
            const isMatch = isHashed
                ? await bcrypt.compare(current_password || '', user.password)
                : current_password === user.password;
            if (!isMatch) {
                return res.status(400).json({ message: 'Mật khẩu hiện tại không chính xác!' });
            }
        }

        const hashedNew = await bcrypt.hash(new_password, 10);
        await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedNew, req.params.id]);
        res.json({ message: 'Đổi mật khẩu thành công!' });
    } catch (err) {
        console.error('Lỗi đổi mật khẩu:', err);
        res.status(500).json({ message: 'Lỗi đổi mật khẩu!' });
    }
});
// ==================== 3. DANH MỤC, GIAO DỊCH & CHUYỂN VÍ ====================
app.get('/api/categories', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM categories ORDER BY id ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tải danh mục!' });
    }
});

app.get('/api/transactions', async (req, res) => {
    try {
        const userId = req.query.user_id;
        const [rows] = await pool.query(
            `SELECT t.*, c.name AS category_name, c.type AS category_type
             FROM transactions t
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = ?
             ORDER BY t.transaction_date DESC, t.id DESC`,
            [userId]
        );
        const normalized = rows.map(r => ({
            ...r,
            type: r.type || r.category_type || (parseFloat(r.amount) < 0 ? 'expense' : 'income')
        }));
        res.json(normalized);
    } catch (err) {
        console.error('Lỗi tải giao dịch:', err);
        res.status(500).json({ message: 'Lỗi tải giao dịch!' });
    }
});

app.post('/api/transactions', async (req, res) => {
    try {
        const { user_id, category_id, wallet, amount, transaction_date, note } = req.body;
        const [catRows] = await pool.query('SELECT type FROM categories WHERE id = ?', [category_id]);
        const txType = catRows.length > 0 ? catRows[0].type : 'expense';

        try {
            const [result] = await pool.query(
                'INSERT INTO transactions (user_id, category_id, type, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [user_id, category_id, txType, wallet || 'cash', amount, transaction_date, note || '']
            );
            res.status(201).json({ id: result.insertId, message: 'Thêm giao dịch thành công!' });
        } catch (innerErr) {
            const [result] = await pool.query(
                'INSERT INTO transactions (user_id, category_id, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?)',
                [user_id, category_id, wallet || 'cash', amount, transaction_date, note || '']
            );
            res.status(201).json({ id: result.insertId, message: 'Thêm giao dịch thành công!' });
        }
    } catch (err) {
        console.error('Lỗi thêm giao dịch:', err);
        res.status(500).json({ message: 'Lỗi thêm giao dịch!' });
    }
});

app.put('/api/transactions/:id', async (req, res) => {
    try {
        const { category_id, wallet, amount, transaction_date, note } = req.body;
        const [catRows] = await pool.query('SELECT type FROM categories WHERE id = ?', [category_id]);
        const txType = catRows.length > 0 ? catRows[0].type : 'expense';

        try {
            await pool.query(
                'UPDATE transactions SET category_id = ?, type = ?, wallet = ?, amount = ?, transaction_date = ?, note = ? WHERE id = ?',
                [category_id, txType, wallet || 'cash', amount, transaction_date, note || '', req.params.id]
            );
        } catch (innerErr) {
            await pool.query(
                'UPDATE transactions SET category_id = ?, wallet = ?, amount = ?, transaction_date = ?, note = ? WHERE id = ?',
                [category_id, wallet || 'cash', amount, transaction_date, note || '', req.params.id]
            );
        }
        res.json({ message: 'Cập nhật giao dịch thành công!' });
    } catch (err) {
        console.error('Lỗi sửa giao dịch:', err);
        res.status(500).json({ message: 'Lỗi sửa giao dịch!' });
    }
});

app.delete('/api/transactions/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM transactions WHERE id = ?', [req.params.id]);
        res.json({ message: 'Đã xóa giao dịch!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi xóa giao dịch!' });
    }
});

app.post('/api/wallets/transfer', async (req, res) => {
    try {
        const { user_id, from_wallet, to_wallet, amount, transfer_date, note } = req.body;
        const walletNames = { cash: 'Tiền mặt', bank: 'Ngân hàng', ewallet: 'Ví điện tử' };
        const desc = note
            ? `${note} (${walletNames[from_wallet]} → ${walletNames[to_wallet]})`
            : `Chuyển tiền từ ${walletNames[from_wallet]} sang ${walletNames[to_wallet]}`;

        await pool.query(
            'INSERT INTO transactions (user_id, category_id, wallet, amount, transaction_date, note) VALUES (?, NULL, ?, ?, ?, ?)',
            [user_id, from_wallet, -Math.abs(amount), transfer_date, desc]
        );
        await pool.query(
            'INSERT INTO transactions (user_id, category_id, wallet, amount, transaction_date, note) VALUES (?, NULL, ?, ?, ?, ?)',
            [user_id, to_wallet, Math.abs(amount), transfer_date, desc]
        );

        res.json({ message: 'Chuyển tiền giữa các ví thành công!' });
    } catch (err) {
        console.error('Lỗi chuyển ví:', err);
        res.status(500).json({ message: 'Lỗi chuyển ví!' });
    }
});

// ==================== 4. MỤC TIÊU TIẾT KIỆM ====================
app.get('/api/goals', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM savings_goals WHERE user_id = ? ORDER BY id DESC', [req.query.user_id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tải mục tiêu tiết kiệm!' });
    }
});

app.post('/api/goals', async (req, res) => {
    try {
        const { user_id, title, target_amount, current_amount, deadline } = req.body;
        await pool.query(
            'INSERT INTO savings_goals (user_id, title, target_amount, current_amount, deadline) VALUES (?, ?, ?, ?, ?)',
            [user_id, title, target_amount, current_amount || 0, deadline || null]
        );
        res.status(201).json({ message: 'Tạo mục tiêu thành công!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tạo mục tiêu!' });
    }
});

app.put('/api/goals/:id/deposit', async (req, res) => {
    try {
        const { amount } = req.body;
        await pool.query('UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ?', [amount, req.params.id]);
        res.json({ message: 'Đã nạp tiền vào mục tiêu!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi nạp tiền mục tiêu!' });
    }
});

app.delete('/api/goals/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM savings_goals WHERE id = ?', [req.params.id]);
        res.json({ message: 'Đã xóa mục tiêu!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi xóa mục tiêu!' });
    }
});

// ==================== 5. SỔ NỢ & CHIA TIỀN ====================
app.get('/api/debts', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM debts WHERE user_id = ? ORDER BY status ASC, id DESC', [req.query.user_id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tải sổ nợ!' });
    }
});

app.post('/api/debts', async (req, res) => {
    try {
        const { user_id, type, person_name, amount, due_date, note } = req.body;
        await pool.query(
            'INSERT INTO debts (user_id, type, person_name, amount, due_date, note) VALUES (?, ?, ?, ?, ?, ?)',
            [user_id, type, person_name, amount, due_date || null, note || '']
        );
        res.status(201).json({ message: 'Đã lưu vào sổ nợ!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi lưu sổ nợ!' });
    }
});

app.put('/api/debts/:id/settle', async (req, res) => {
    try {
        const { sync_transaction } = req.body;
        const [rows] = await pool.query('SELECT * FROM debts WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Không tìm thấy khoản nợ!' });

        const debt = rows[0];
        await pool.query("UPDATE debts SET status = 'paid' WHERE id = ?", [req.params.id]);

        if (sync_transaction) {
            const txType = debt.type === 'lend' ? 'income' : 'expense';
            const [cats] = await pool.query('SELECT id FROM categories WHERE type = ? LIMIT 1', [txType]);
            const catId = cats.length > 0 ? cats[0].id : null;
            const today = new Date().toISOString().split('T')[0];
            const noteStr = debt.type === 'lend'
                ? `Thu hồi nợ từ ${debt.person_name}${debt.note ? ` (${debt.note})` : ''}`
                : `Trả nợ cho ${debt.person_name}${debt.note ? ` (${debt.note})` : ''}`;

            try {
                await pool.query(
                    'INSERT INTO transactions (user_id, category_id, type, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [debt.user_id, catId, txType, 'cash', debt.amount, today, noteStr]
                );
            } catch (e) {
                await pool.query(
                    'INSERT INTO transactions (user_id, category_id, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?)',
                    [debt.user_id, catId, 'cash', debt.amount, today, noteStr]
                );
            }
        }

        res.json({ message: 'Đã tất toán khoản nợ!' });
    } catch (err) {
        console.error('Lỗi tất toán nợ:', err);
        res.status(500).json({ message: 'Lỗi tất toán nợ!' });
    }
});

app.delete('/api/debts/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM debts WHERE id = ?', [req.params.id]);
        res.json({ message: 'Đã xóa khoản nợ!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi xóa khoản nợ!' });
    }
});

// ==================== 6. CHI TIÊU ĐỊNH KỲ ====================
app.get('/api/recurring', async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT r.*, c.name AS category_name
             FROM recurring_expenses r
             LEFT JOIN categories c ON r.category_id = c.id
             WHERE r.user_id = ?
             ORDER BY r.due_day ASC`,
            [req.query.user_id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Lỗi tải chi tiêu định kỳ!' });
    }
});

app.post('/api/recurring', async (req, res) => {
    try {
        const { user_id, title, category_id, amount, due_day } = req.body;
        await pool.query(
            'INSERT INTO recurring_expenses (user_id, title, category_id, amount, due_day) VALUES (?, ?, ?, ?, ?)',
            [user_id, title, category_id || null, amount, due_day]
        );
        res.status(201).json({ message: 'Đã lưu lịch nhắc chi định kỳ!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi lưu chi định kỳ!' });
    }
});

app.post('/api/recurring/:id/pay', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM recurring_expenses WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Không tìm thấy khoản định kỳ!' });

        const item = rows[0];
        const now = new Date();
        const currentMonth = now.toISOString().slice(0, 7);
        const today = now.toISOString().split('T')[0];

        await pool.query('UPDATE recurring_expenses SET last_paid_month = ? WHERE id = ?', [currentMonth, item.id]);

        let catId = item.category_id;
        if (!catId) {
            const [cats] = await pool.query("SELECT id FROM categories WHERE type = 'expense' LIMIT 1");
            catId = cats.length > 0 ? cats[0].id : null;
        }

        try {
            await pool.query(
                'INSERT INTO transactions (user_id, category_id, type, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [item.user_id, catId, 'expense', 'cash', item.amount, today, `Chi định kỳ: ${item.title}`]
            );
        } catch (e) {
            await pool.query(
                'INSERT INTO transactions (user_id, category_id, wallet, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?)',
                [item.user_id, catId, 'cash', item.amount, today, `Chi định kỳ: ${item.title}`]
            );
        }

        res.json({ message: 'Đã ghi nhận thanh toán định kỳ!' });
    } catch (err) {
        console.error('Lỗi thanh toán định kỳ:', err);
        res.status(500).json({ message: 'Lỗi thanh toán định kỳ!' });
    }
});

app.delete('/api/recurring/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM recurring_expenses WHERE id = ?', [req.params.id]);
        res.json({ message: 'Đã xóa khoản định kỳ!' });
    } catch (err) {
        res.status(500).json({ message: 'Lỗi xóa khoản định kỳ!' });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server Quản lý chi tiêu sinh viên đang chạy tại http://localhost:${PORT}`);
});