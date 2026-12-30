const API_URL = 'http://localhost:5000/api';

let currentUser = null;
let transactions = [];
let categories = [];
let savingsGoals = [];
let debtsList = [];
let recurringList = [];
let categoryChartInstance = null;
let compareChartInstance = null;
let monthlyTrendChartInstance = null;
let editModalInstance = null;
let currentBudgetLimit = 3000000;

// Tự động kiểm tra phiên đăng nhập đã lưu khi mở hoặc nhấn F5 tải lại trang
document.addEventListener('DOMContentLoaded', () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const transDateEl = document.getElementById('transDate');
    const transferDateEl = document.getElementById('transferDate');
    if (transDateEl && !transDateEl.value) transDateEl.value = todayStr;
    if (transferDateEl && !transferDateEl.value) transferDateEl.value = todayStr;

    const editModalEl = document.getElementById('editTransactionModal');
    if (editModalEl && typeof bootstrap !== 'undefined') {
        editModalInstance = bootstrap.Modal.getOrCreateInstance(editModalEl);
    }

    // Gọi checkAuthState để giữ nguyên phiên đăng nhập nếu đã có trong localStorage
    checkAuthState();
});

// 1. KIỂM TRA TRẠNG THÁI ĐĂNG NHẬP & ĐIỀU HƯỚNG TRANG GIỚI THIỆU
function checkAuthState() {
    const savedSession = localStorage.getItem('sf_current_user');
    const landingSection = document.getElementById('landingSection');
    const authSection = document.getElementById('authSection');
    const appSection = document.getElementById('appSection');

    if (savedSession) {
        try {
            currentUser = JSON.parse(savedSession);
            currentBudgetLimit = parseFloat(localStorage.getItem(`sf_budget_${currentUser.id}`)) || 3000000;

            document.getElementById('currentUserDisplay').textContent = currentUser.full_name || currentUser.username || 'Sinh Viên';
            if (landingSection) {
                landingSection.classList.add('d-none');
                landingSection.classList.remove('d-flex');
            }
            if (authSection) {
                authSection.classList.add('d-none');
                authSection.classList.remove('d-flex');
            }
            if (appSection) {
                appSection.classList.remove('d-none');
            }

            initApp();
            return;
        } catch (err) {
            localStorage.removeItem('sf_current_user');
        }
    }

    currentUser = null;
    if (landingSection) {
        landingSection.classList.remove('d-none');
        landingSection.classList.add('d-flex');
        const heroBtn = document.getElementById('landingHeroBtn');
        const loginBtn = document.getElementById('landingLoginBtn');
        const regBtn = document.getElementById('landingRegisterBtn');
        if (heroBtn) {
            heroBtn.innerHTML = '<i class="bi bi-arrow-right-circle me-2"></i> Bắt Đầu Ngay';
            heroBtn.onclick = () => enterAuthPage('login');
        }
        if (loginBtn) loginBtn.classList.remove('d-none');
        if (regBtn) {
            regBtn.textContent = 'Đăng Ký';
            regBtn.onclick = () => enterAuthPage('register');
        }
    }
    if (authSection) {
        authSection.classList.add('d-none');
        authSection.classList.remove('d-flex');
    }
    if (appSection) {
        appSection.classList.add('d-none');
    }
}

function enterAuthPage(mode = 'login') {
    const landingSection = document.getElementById('landingSection');
    const authSection = document.getElementById('authSection');
    const appSection = document.getElementById('appSection');

    if (landingSection) {
        landingSection.classList.add('d-none');
        landingSection.classList.remove('d-flex');
    }
    if (appSection) {
        appSection.classList.add('d-none');
    }
    if (authSection) {
        authSection.classList.remove('d-none');
        authSection.classList.add('d-flex');
    }

    if (mode === 'register') {
        document.getElementById('register-tab-btn')?.click();
    } else {
        document.getElementById('login-tab-btn')?.click();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backToLandingPage() {
    const landingSection = document.getElementById('landingSection');
    const authSection = document.getElementById('authSection');

    if (authSection) {
        authSection.classList.add('d-none');
        authSection.classList.remove('d-flex');
    }
    if (landingSection) {
        landingSection.classList.remove('d-none');
        landingSection.classList.add('d-flex');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showLandingFromApp() {
    const landingSection = document.getElementById('landingSection');
    const appSection = document.getElementById('appSection');

    if (appSection) appSection.classList.add('d-none');
    if (landingSection) {
        landingSection.classList.remove('d-none');
        landingSection.classList.add('d-flex');
        const heroBtn = document.getElementById('landingHeroBtn');
        const loginBtn = document.getElementById('landingLoginBtn');
        const regBtn = document.getElementById('landingRegisterBtn');

        if (heroBtn && currentUser) {
            heroBtn.innerHTML = '<i class="bi bi-speedometer2 me-2"></i> Quay Lại Bảng Điều Khiển';
            heroBtn.onclick = () => checkAuthState();
        }
        if (loginBtn && currentUser) loginBtn.classList.add('d-none');
        if (regBtn && currentUser) {
            regBtn.textContent = 'Vào Ứng Dụng';
            regBtn.onclick = () => checkAuthState();
        }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function initApp() {
    await fetchUserProfile();
    await fetchCategories();
    await fetchTransactions();
    await fetchGoals();
    await fetchDebts();
    await fetchRecurring();
}

// 2. HỒ SƠ SINH VIÊN, XEM & ĐỔI ẢNH ĐẠI DIỆN, ĐỔI MẬT KHẨU
async function fetchUserProfile() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/users/${currentUser.id}`);
        if (res.ok) {
            const freshUser = await res.json();
            if (!freshUser.avatar && currentUser.avatar) {
                freshUser.avatar = currentUser.avatar;
            }
            currentUser = freshUser;
            localStorage.setItem('sf_current_user', JSON.stringify(currentUser));
        }
    } catch (err) {
        console.error('Lỗi tải hồ sơ người dùng:', err);
    }
    populateProfileUI();
}

function renderAvatarDisplay() {
    if (!currentUser) return;
    const initialEl = document.getElementById('profileAvatarInitial');
    const imgEl = document.getElementById('profileAvatarImg');
    const removeWrap = document.getElementById('removeAvatarBtnWrap');
    const navImg = document.getElementById('navUserAvatarImg');
    const navIcon = document.getElementById('navUserAvatarIcon');
    if (!initialEl || !imgEl) return;

    const savedAvatar = currentUser.avatar || localStorage.getItem(`sf_avatar_${currentUser.id}`);

    if (savedAvatar) {
        imgEl.src = savedAvatar;
        imgEl.classList.remove('d-none');
        initialEl.classList.add('d-none');
        if (removeWrap) removeWrap.classList.remove('d-none');

        if (navImg && navIcon) {
            navImg.src = savedAvatar;
            navImg.classList.remove('d-none');
            navIcon.classList.add('d-none');
        }
    } else {
        const fullName = currentUser.full_name || 'Sinh Viên';
        const words = fullName.trim().split(' ');
        const initials = words.length >= 2
            ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
            : fullName.substring(0, 2).toUpperCase();
        initialEl.textContent = initials;
        initialEl.classList.remove('d-none');
        imgEl.classList.add('d-none');
        if (removeWrap) removeWrap.classList.add('d-none');

        if (navImg && navIcon) {
            navImg.classList.add('d-none');
            navIcon.classList.remove('d-none');
        }
    }
}

function openAvatarPreview() {
    if (!currentUser) return;
    const savedAvatar = currentUser.avatar || localStorage.getItem(`sf_avatar_${currentUser.id}`);

    if (!savedAvatar) {
        document.getElementById('avatarFileInput').click();
        return;
    }

    const previewImg = document.getElementById('previewModalImg');
    const modalEl = document.getElementById('avatarPreviewModal');
    if (previewImg && modalEl && typeof bootstrap !== 'undefined') {
        previewImg.src = savedAvatar;
        const previewModal = bootstrap.Modal.getOrCreateInstance(modalEl);
        previewModal.show();
    }
}

function handleAvatarChange(event) {
    const file = event.target.files[0];
    if (!file || !currentUser) return;

    if (!file.type.startsWith('image/')) {
        alert('Vui lòng chọn định dạng hình ảnh (JPG, PNG, WebP...)!');
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = async function () {
            const canvas = document.createElement('canvas');
            const size = 350;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');

            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;

            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);

            currentUser.avatar = compressedBase64;
            localStorage.setItem(`sf_avatar_${currentUser.id}`, compressedBase64);
            localStorage.setItem('sf_current_user', JSON.stringify(currentUser));
            populateProfileUI();

            try {
                await fetch(`${API_URL}/users/${currentUser.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        full_name: currentUser.full_name,
                        student_id: currentUser.student_id || '',
                        dob: currentUser.dob ? currentUser.dob.split('T')[0] : '',
                        phone: currentUser.phone || '',
                        email: currentUser.email || '',
                        major: currentUser.major || '',
                        university: currentUser.university || '',
                        avatar: compressedBase64
                    })
                });
            } catch (err) {
                console.warn('Đã lưu ảnh tạm trên trình duyệt:', err);
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

async function handleRemoveAvatar() {
    if (!currentUser) return;
    if (!confirm('Bạn muốn xóa ảnh đại diện hiện tại?')) return;

    currentUser.avatar = null;
    localStorage.removeItem(`sf_avatar_${currentUser.id}`);
    localStorage.setItem('sf_current_user', JSON.stringify(currentUser));
    document.getElementById('avatarFileInput').value = '';
    populateProfileUI();

    try {
        await fetch(`${API_URL}/users/${currentUser.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                full_name: currentUser.full_name,
                student_id: currentUser.student_id || '',
                dob: currentUser.dob ? currentUser.dob.split('T')[0] : '',
                phone: currentUser.phone || '',
                email: currentUser.email || '',
                major: currentUser.major || '',
                university: currentUser.university || '',
                avatar: null
            })
        });
    } catch (err) {}
}

function populateProfileUI() {
    if (!currentUser) return;

    const fullName = currentUser.full_name || 'Sinh Viên';
    document.getElementById('currentUserDisplay').textContent = fullName;
    document.getElementById('profileCardName').textContent = fullName;
    document.getElementById('profileCardUsername').textContent = `@${currentUser.username || ''}`;

    renderAvatarDisplay();

    const badgeEl = document.getElementById('profileAccountBadge');
    const currentPassCol = document.getElementById('currentPasswordCol');
    const passHint = document.getElementById('passwordHintText');

    if (currentUser.is_google) {
        badgeEl.innerHTML = '<i class="bi bi-google me-1"></i> Liên kết Google';
        currentPassCol.classList.add('d-none');
        passHint.textContent = 'Tài khoản đăng nhập bằng Google. Bạn có thể đặt thêm mật khẩu riêng để đăng nhập bằng username.';
    } else {
        badgeEl.innerHTML = '<i class="bi bi-mortarboard-fill me-1"></i> Tài khoản Sinh viên';
        currentPassCol.classList.remove('d-none');
        passHint.textContent = 'Nên sử dụng mật khẩu có ít nhất 4 ký tự để bảo vệ dữ liệu chi tiêu cá nhân.';
    }

    document.getElementById('profileCardMssv').textContent = currentUser.student_id || 'Chưa cập nhật';
    document.getElementById('profileCardMajor').textContent = currentUser.major || 'Chưa cập nhật';
    document.getElementById('profileCardUni').textContent = currentUser.university || 'Chưa cập nhật';

    document.getElementById('profFullName').value = currentUser.full_name || '';
    document.getElementById('profStudentId').value = currentUser.student_id || '';
    document.getElementById('profDob').value = currentUser.dob ? currentUser.dob.split('T')[0] : '';
    document.getElementById('profPhone').value = currentUser.phone || '';
    document.getElementById('profEmail').value = currentUser.email || '';
    document.getElementById('profMajor').value = currentUser.major || '';
    document.getElementById('profUniversity').value = currentUser.university || '';

    const budgetInput = document.getElementById('profMonthlyBudgetInput');
    if (budgetInput) budgetInput.value = currentBudgetLimit;

    const fields = [
        currentUser.full_name,
        currentUser.student_id,
        currentUser.dob,
        currentUser.phone,
        currentUser.email,
        currentUser.major,
        currentUser.university,
        currentUser.avatar || localStorage.getItem(`sf_avatar_${currentUser.id}`)
    ];
    const filledCount = fields.filter(v => v && String(v).trim() !== '').length;
    const pct = Math.round((filledCount / fields.length) * 100);
    const compText = document.getElementById('profileCompletenessText');
    const compBar = document.getElementById('profileCompletenessBar');
    if (compText) compText.textContent = `${pct}%`;
    if (compBar) compBar.style.width = `${pct}%`;
}

async function handleUpdateProfile(event) {
    event.preventDefault();
    if (!currentUser) return;

    const currentAvatar = currentUser.avatar || localStorage.getItem(`sf_avatar_${currentUser.id}`) || null;
    const payload = {
        full_name: document.getElementById('profFullName').value.trim(),
        student_id: document.getElementById('profStudentId').value.trim(),
        dob: document.getElementById('profDob').value,
        phone: document.getElementById('profPhone').value.trim(),
        email: document.getElementById('profEmail').value.trim(),
        major: document.getElementById('profMajor').value.trim(),
        university: document.getElementById('profUniversity').value.trim(),
        avatar: currentAvatar
    };

    try {
        const res = await fetch(`${API_URL}/users/${currentUser.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok) {
            currentUser = { ...data.user, avatar: currentAvatar };
            localStorage.setItem('sf_current_user', JSON.stringify(currentUser));
            populateProfileUI();
            alert('Đã lưu thông tin cá nhân vào MySQL thành công!');
        } else {
            alert(data.message || 'Không thể cập nhật thông tin!');
        }
    } catch (err) {
        alert('Lỗi kết nối tới Backend khi lưu hồ sơ!');
    }
}

function saveProfileBudgetLimit() {
    const input = document.getElementById('profMonthlyBudgetInput');
    const val = parseFloat(input?.value);
    if (isNaN(val) || val <= 0) {
        alert('Vui lòng nhập hạn mức chi tiêu hợp lệ!');
        return;
    }
    currentBudgetLimit = val;
    if (currentUser) {
        localStorage.setItem(`sf_budget_${currentUser.id}`, currentBudgetLimit);
    }
    updateDashboardAndReports();
    alert('Đã cập nhật hạn mức chi tiêu hàng tháng!');
}

function exportAllUserDataJSON() {
    if (!currentUser) return;
    const backupData = {
        exported_at: new Date().toISOString(),
        user: {
            username: currentUser.username,
            full_name: currentUser.full_name,
            student_id: currentUser.student_id,
            major: currentUser.major,
            university: currentUser.university
        },
        monthly_budget_limit: currentBudgetLimit,
        transactions: transactions,
        savings_goals: savingsGoals,
        debts: debtsList,
        recurring_expenses: recurringList
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SaoLuu_ChiTieuSV_${currentUser.username}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

async function handleResetAllTransactions() {
    if (!currentUser) return;
    if (!confirm('CẢNH BÁO: Thao tác này sẽ xóa toàn bộ lịch sử Thu/Chi của bạn. Bạn chắc chắn chứ?')) return;

    try {
        for (const tx of transactions) {
            await fetch(`${API_URL}/transactions/${tx.id}`, { method: 'DELETE' });
        }
        await fetchTransactions();
        alert('Đã dọn dẹp toàn bộ lịch sử giao dịch!');
    } catch (err) {
        alert('Có lỗi xảy ra khi xóa dữ liệu!');
    }
}

async function handleChangePassword(event) {
    event.preventDefault();
    if (!currentUser) return;

    const currentPassword = document.getElementById('profCurrentPass').value;
    const newPassword = document.getElementById('profNewPass').value;
    const confirmPassword = document.getElementById('profConfirmPass').value;

    if (!currentUser.is_google && !currentPassword) {
        alert('Vui lòng nhập mật khẩu hiện tại!');
        return;
    }

    if (newPassword !== confirmPassword) {
        alert('Mật khẩu mới và xác nhận mật khẩu không khớp!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/users/${currentUser.id}/password`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });
        const data = await res.json();

        if (res.ok) {
            alert('Đổi mật khẩu thành công!');
            document.getElementById('changePasswordForm').reset();
            currentUser.is_google = false;
            localStorage.setItem('sf_current_user', JSON.stringify(currentUser));
            populateProfileUI();
        } else {
            alert(data.message || 'Đổi mật khẩu thất bại!');
        }
    } catch (err) {
        alert('Lỗi kết nối tới Backend khi đổi mật khẩu!');
    }
}

// 3. ĐĂNG NHẬP / ĐĂNG KÝ
async function handleGoogleCredentialResponse(response) {
    try {
        const res = await fetch(`${API_URL}/google-login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('sf_current_user', JSON.stringify(data.user));
            checkAuthState();
        } else {
            alert(data.message || 'Đăng nhập Google thất bại!');
        }
    } catch (err) {
        alert('Lỗi kết nối tới Backend khi xác thực Google!');
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (res.ok) {
            localStorage.setItem('sf_current_user', JSON.stringify(data.user));
            document.getElementById('loginForm').reset();
            checkAuthState();
        } else {
            alert(data.message || 'Đăng nhập thất bại!');
        }
    } catch (err) {
        alert('Lỗi kết nối Backend! Hãy chắc chắn bạn đã chạy "node server.js".');
    }
}

async function handleRegister(event) {
    event.preventDefault();
    const full_name = document.getElementById('regFullName').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;

    if (password !== confirmPassword) {
        alert('Mật khẩu xác nhận không khớp!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ full_name, username, password })
        });
        const data = await res.json();

        if (res.ok) {
            alert('Đăng ký thành công! Dữ liệu đã lưu vào MySQL.');
            document.getElementById('registerForm').reset();
            document.getElementById('loginUsername').value = username;
            document.getElementById('login-tab-btn').click();
        } else {
            alert(data.message || 'Đăng ký thất bại!');
        }
    } catch (err) {
        alert('Lỗi kết nối Backend! Hãy chắc chắn bạn đã chạy "node server.js".');
    }
}

function handleLogout() {
    if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
        localStorage.removeItem('sf_current_user');
        transactions = [];
        savingsGoals = [];
        debtsList = [];
        recurringList = [];
        checkAuthState();
    }
}

// 4. DANH MỤC, BỘ LỌC & XUẤT EXCEL (CSV CHUẨN CỘT)
async function fetchCategories() {
    try {
        const res = await fetch(`${API_URL}/categories`);
        categories = await res.json();
        renderCategoryOptions();
        updateFilterCategoryOptions();
        renderRecurringCategoryOptions();
    } catch (err) {
        console.error('Lỗi tải danh mục:', err);
    }
}

function renderCategoryOptions() {
    const typeSelect = document.getElementById('transType');
    const categorySelect = document.getElementById('transCategory');
    if (!categorySelect) return;

    const selectedType = typeSelect ? typeSelect.value : 'expense';
    const filteredCats = categories.filter(cat => cat.type === selectedType);

    categorySelect.innerHTML = '<option value="">-- Chọn danh mục --</option>';
    filteredCats.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.id;
        option.textContent = cat.name;
        categorySelect.appendChild(option);
    });
}

function renderRecurringCategoryOptions() {
    const recCatSelect = document.getElementById('recCategory');
    if (!recCatSelect) return;

    const expenseCats = categories.filter(c => c.type === 'expense');
    recCatSelect.innerHTML = '<option value="">-- Chọn danh mục chi --</option>';
    expenseCats.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        recCatSelect.appendChild(opt);
    });
}

function updateFilterCategoryOptions() {
    const filterType = document.getElementById('filterType')?.value || 'all';
    const filterCatSelect = document.getElementById('filterCategory');
    if (!filterCatSelect) return;

    const filteredCats = filterType === 'all'
        ? categories
        : categories.filter(c => c.type === filterType);

    filterCatSelect.innerHTML = '<option value="all">Tất cả danh mục</option>';
    filteredCats.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        filterCatSelect.appendChild(opt);
    });
}

function resetTransactionFilters() {
    document.getElementById('filterKeyword').value = '';
    document.getElementById('filterType').value = 'all';
    updateFilterCategoryOptions();
    document.getElementById('filterCategory').value = 'all';
    document.getElementById('filterMonth').value = '';
    renderTransactionTable();
}

function getFilteredTransactions() {
    const keyword = (document.getElementById('filterKeyword')?.value || '').trim().toLowerCase();
    const filterType = document.getElementById('filterType')?.value || 'all';
    const filterCategory = document.getElementById('filterCategory')?.value || 'all';
    const filterMonth = document.getElementById('filterMonth')?.value || '';

    return transactions.filter(t => {
        if (filterType !== 'all' && t.type !== filterType) return false;
        if (filterCategory !== 'all' && String(t.category_id) !== String(filterCategory)) return false;
        if (filterMonth && t.transaction_date) {
            const txMonth = new Date(t.transaction_date).toISOString().slice(0, 7);
            if (txMonth !== filterMonth) return false;
        }
        if (keyword) {
            const matchNote = (t.note || '').toLowerCase().includes(keyword);
            const matchCat = (t.category_name || '').toLowerCase().includes(keyword);
            if (!matchNote && !matchCat) return false;
        }
        return true;
    });
}

function exportTransactionsToCSV() {
    const dataToExport = getFilteredTransactions();
    if (dataToExport.length === 0) {
        alert('Không có dữ liệu giao dịch nào để xuất báo cáo!');
        return;
    }

    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const walletLabels = { cash: 'Tiền mặt', bank: 'Ngân hàng', ewallet: 'Ví điện tử' };

    const headers = ['STT', 'Ngày giao dịch', 'Loại', 'Nguồn ví', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú'];
    const rows = dataToExport.map((t, index) => {
        const dateStr = t.transaction_date ? new Date(t.transaction_date).toLocaleDateString('vi-VN') : '';
        const isTransfer = !t.category_id;
        const typeStr = isTransfer ? 'Chuyển ví' : (t.type === 'income' ? 'Thu nhập' : 'Chi tiêu');
        const walletStr = escapeCell(walletLabels[t.wallet || 'cash'] || 'Tiền mặt');
        const catStr = escapeCell(isTransfer ? 'Chuyển đổi ví' : (t.category_name || 'Khác'));
        const amountVal = parseFloat(t.amount) || 0;
        const noteStr = escapeCell(t.note || '');
        return [index + 1, dateStr, typeStr, walletStr, catStr, amountVal, noteStr].join(';');
    });

    const totalIn = dataToExport.filter(t => t.category_id && t.type === 'income').reduce((s, t) => s + parseFloat(t.amount), 0);
    const totalOut = dataToExport.filter(t => t.category_id && t.type === 'expense').reduce((s, t) => s + parseFloat(t.amount), 0);
    rows.push('');
    rows.push(['', '', '', '', escapeCell('Tổng Thu Nhập'), totalIn, ''].join(';'));
    rows.push(['', '', '', '', escapeCell('Tổng Chi Tiêu'), totalOut, ''].join(';'));
    rows.push(['', '', '', '', escapeCell('Chênh Lệch'), totalIn - totalOut, ''].join(';'));

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    const todayStr = new Date().toISOString().split('T')[0];
    const userSlug = (currentUser?.username || 'sinhvien').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `BaoCaoChiTieu_${userSlug}_${todayStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
// 5. TẢI, THÊM, SỬA, XÓA GIAO DỊCH & CHUYỂN VÍ
async function fetchTransactions() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/transactions?user_id=${currentUser.id}`);
        transactions = await res.json();
        renderTransactionTable();
        updateDashboardAndReports();
    } catch (err) {
        console.error('Lỗi tải giao dịch:', err);
    }
}

async function handleSaveTransaction(event) {
    event.preventDefault();
    if (!currentUser) return;

    const categoryId = parseInt(document.getElementById('transCategory').value);
    const wallet = document.getElementById('transWallet').value || 'cash';
    const amount = parseFloat(document.getElementById('transAmount').value);
    const date = document.getElementById('transDate').value;
    const note = document.getElementById('transNote').value.trim();

    if (!categoryId || isNaN(amount) || amount <= 0 || !date) {
        alert('Vui lòng chọn Danh mục và nhập Số tiền hợp lệ!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: currentUser.id,
                category_id: categoryId,
                wallet: wallet,
                amount: amount,
                transaction_date: date,
                note: note || 'Giao dịch'
            })
        });

        if (res.ok) {
            document.getElementById('transAmount').value = '';
            document.getElementById('transNote').value = '';
            document.getElementById('transCategory').value = '';
            await fetchTransactions();
        } else {
            alert('Không thể lưu giao dịch vào MySQL!');
        }
    } catch (err) {
        console.error('Lỗi lưu giao dịch:', err);
    }
}

async function handleWalletTransfer(event) {
    event.preventDefault();
    if (!currentUser) return;

    const fromWallet = document.getElementById('transferFromWallet').value;
    const toWallet = document.getElementById('transferToWallet').value;
    const amount = parseFloat(document.getElementById('transferAmount').value);
    const transferDate = document.getElementById('transferDate').value;
    const note = document.getElementById('transferNote').value.trim();

    if (fromWallet === toWallet) {
        alert('Ví nguồn và ví đích phải khác nhau!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/wallets/transfer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: currentUser.id,
                from_wallet: fromWallet,
                to_wallet: toWallet,
                amount: amount,
                transfer_date: transferDate,
                note: note
            })
        });

        const data = await res.json();
        if (res.ok) {
            const modalEl = document.getElementById('transferWalletModal');
            const modalInst = bootstrap.Modal.getInstance(modalEl);
            if (modalInst) modalInst.hide();
            document.getElementById('transferAmount').value = '';
            document.getElementById('transferNote').value = '';
            await fetchTransactions();
        } else {
            alert(data.message || 'Không thể thực hiện chuyển ví!');
        }
    } catch (err) {
        alert('Lỗi kết nối tới Backend khi chuyển tiền giữa các ví!');
    }
}

function renderTransactionTable() {
    const tbody = document.getElementById('transactionTableBody');
    const summaryBar = document.getElementById('filteredSummaryBar');
    if (!tbody) return;

    const filtered = getFilteredTransactions();

    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
    const filteredNet = filtered.reduce((acc, t) => {
        if (!t.category_id) return acc;
        const amt = parseFloat(t.amount);
        return t.type === 'income' ? acc + amt : acc - amt;
    }, 0);

    if (summaryBar) {
        summaryBar.innerHTML = `
            <span>Hiển thị <strong>${filtered.length}</strong> / ${transactions.length} giao dịch</span>
            <span>Chênh lệch nhóm lọc: <strong class="${filteredNet >= 0 ? 'text-success' : 'text-danger'}">${filteredNet >= 0 ? '+' : ''}${fmt(filteredNet)}</strong></span>
        `;
    }

    tbody.innerHTML = '';

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Không tìm thấy giao dịch nào phù hợp với điều kiện lọc.</td></tr>';
        return;
    }

    const walletBadges = {
        cash: '<span class="badge bg-success-subtle text-success fw-normal">💵 Tiền mặt</span>',
        bank: '<span class="badge bg-primary-subtle text-primary fw-normal">🏦 Ngân hàng</span>',
        ewallet: '<span class="badge bg-danger-subtle text-danger fw-normal">📱 Ví điện tử</span>'
    };

    filtered.forEach(t => {
        const tr = document.createElement('tr');
        const isTransfer = !t.category_id;
        const isNegative = t.type === 'expense' || (isTransfer && parseFloat(t.amount) < 0);
        const formattedAmount = fmt(Math.abs(parseFloat(t.amount)));
        const formattedDate = t.transaction_date ? new Date(t.transaction_date).toLocaleDateString('vi-VN') : '';

        tr.innerHTML = `
            <td>${formattedDate}</td>
            <td>
                <div class="fw-semibold">${isTransfer ? 'Chuyển đổi ví' : (t.category_name || 'Khác')}</div>
                <div>${walletBadges[t.wallet || 'cash'] || walletBadges.cash}</div>
            </td>
            <td class="text-muted small">${t.note || ''}</td>
            <td class="text-end fw-bold ${isTransfer ? 'text-secondary' : (isNegative ? 'text-danger' : 'text-success')}">
                ${isNegative ? '-' : '+'}${formattedAmount}
            </td>
            <td class="text-center text-nowrap">
                ${isTransfer ? '' : `
                    <button onclick="openEditTransaction(${t.id})" class="btn btn-outline-primary btn-sm py-0 px-2 me-1" title="Sửa giao dịch">
                        <i class="bi bi-pencil"></i>
                    </button>
                `}
                <button onclick="deleteTransaction(${t.id})" class="btn btn-outline-danger btn-sm py-0 px-2" title="Xóa giao dịch">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function renderEditCategoryOptions(selectedCatId = null) {
    const typeVal = document.getElementById('editTransType').value;
    const catSelect = document.getElementById('editTransCategory');
    const filteredCats = categories.filter(c => c.type === typeVal);

    catSelect.innerHTML = '';
    filteredCats.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        if (selectedCatId && String(cat.id) === String(selectedCatId)) {
            opt.selected = true;
        }
        catSelect.appendChild(opt);
    });
}

function openEditTransaction(id) {
    const tx = transactions.find(item => item.id === id);
    if (!tx) return;

    document.getElementById('editTransId').value = tx.id;
    document.getElementById('editTransType').value = tx.type || 'expense';
    document.getElementById('editTransWallet').value = tx.wallet || 'cash';
    renderEditCategoryOptions(tx.category_id);
    document.getElementById('editTransAmount').value = Math.abs(parseFloat(tx.amount));
    document.getElementById('editTransDate').value = tx.transaction_date
        ? new Date(tx.transaction_date).toISOString().split('T')[0]
        : '';
    document.getElementById('editTransNote').value = tx.note || '';

    if (editModalInstance) editModalInstance.show();
}

async function handleUpdateTransaction(event) {
    event.preventDefault();
    const id = document.getElementById('editTransId').value;
    const categoryId = parseInt(document.getElementById('editTransCategory').value);
    const wallet = document.getElementById('editTransWallet').value || 'cash';
    const amount = parseFloat(document.getElementById('editTransAmount').value);
    const date = document.getElementById('editTransDate').value;
    const note = document.getElementById('editTransNote').value.trim();

    try {
        const res = await fetch(`${API_URL}/transactions/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                category_id: categoryId,
                wallet: wallet,
                amount: amount,
                transaction_date: date,
                note: note || 'Giao dịch'
            })
        });

        if (res.ok) {
            if (editModalInstance) editModalInstance.hide();
            await fetchTransactions();
        } else {
            alert('Không thể cập nhật giao dịch!');
        }
    } catch (err) {
        console.error('Lỗi cập nhật giao dịch:', err);
    }
}

async function deleteTransaction(id) {
    if (confirm('Bạn có chắc chắn muốn xóa giao dịch này khỏi MySQL?')) {
        try {
            const res = await fetch(`${API_URL}/transactions/${id}`, { method: 'DELETE' });
            if (res.ok) await fetchTransactions();
        } catch (err) {
            console.error('Lỗi xóa giao dịch:', err);
        }
    }
}

// 6. MỤC TIÊU TIẾT KIỆM (HEO ĐẤT SINH VIÊN)
async function fetchGoals() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/goals?user_id=${currentUser.id}`);
        savingsGoals = await res.json();
        renderGoalsList();
    } catch (err) {
        console.error('Lỗi tải mục tiêu tiết kiệm:', err);
    }
}

async function handleCreateGoal(event) {
    event.preventDefault();
    if (!currentUser) return;

    const title = document.getElementById('goalTitle').value.trim();
    const targetAmount = parseFloat(document.getElementById('goalTargetAmount').value);
    const initialAmount = parseFloat(document.getElementById('goalInitialAmount').value) || 0;
    const deadline = document.getElementById('goalDeadline').value;

    try {
        const res = await fetch(`${API_URL}/goals`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: currentUser.id,
                title: title,
                target_amount: targetAmount,
                current_amount: initialAmount,
                deadline: deadline || null
            })
        });

        if (res.ok) {
            document.getElementById('goalForm').reset();
            document.getElementById('goalInitialAmount').value = 0;
            await fetchGoals();
        } else {
            const data = await res.json();
            alert(data.message || 'Không thể tạo mục tiêu!');
        }
    } catch (err) {
        alert('Lỗi kết nối Backend khi tạo mục tiêu!');
    }
}

async function depositToGoal(goalId, goalTitle) {
    const input = prompt(`Nhập số tiền bạn muốn bỏ thêm vào heo đất "${goalTitle}" (VNĐ):`, '100000');
    if (input === null) return;

    const amount = parseFloat(input);
    if (isNaN(amount) || amount <= 0) {
        alert('Số tiền nạp vào không hợp lệ!');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/goals/${goalId}/deposit`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount })
        });
        if (res.ok) await fetchGoals();
    } catch (err) {
        console.error('Lỗi nạp tiền mục tiêu:', err);
    }
}

async function deleteGoal(goalId) {
    if (confirm('Bạn có chắc chắn muốn xóa mục tiêu tiết kiệm này?')) {
        try {
            const res = await fetch(`${API_URL}/goals/${goalId}`, { method: 'DELETE' });
            if (res.ok) await fetchGoals();
        } catch (err) {
            console.error('Lỗi xóa mục tiêu:', err);
        }
    }
}

function renderGoalsList() {
    const container = document.getElementById('goalsListContainer');
    const badge = document.getElementById('goalsCountBadge');
    if (!container) return;

    if (badge) badge.textContent = `${savingsGoals.length} mục tiêu`;

    if (savingsGoals.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center text-muted py-5">
                <i class="bi bi-piggy-bank fs-1 d-block mb-2 text-primary opacity-50"></i>
                Bạn chưa có mục tiêu tiết kiệm nào. Hãy tạo mục tiêu đầu tiên bên cột trái nhé!
            </div>
        `;
        return;
    }

    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    container.innerHTML = savingsGoals.map(g => {
        const target = parseFloat(g.target_amount);
        const current = parseFloat(g.current_amount);
        const remaining = Math.max(target - current, 0);
        const percent = Math.min(Math.round((current / target) * 100), 100);
        const isCompleted = current >= target;

        let deadlineInfo = '<span class="text-muted">Không giới hạn ngày</span>';
        let dailyAdvice = '';

        if (g.deadline) {
            const dlDate = new Date(g.deadline);
            const diffDays = Math.ceil((dlDate - today) / (1000 * 60 * 60 * 24));
            const dlStr = dlDate.toLocaleDateString('vi-VN');

            if (isCompleted) {
                deadlineInfo = `<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Đã hoàn thành mục tiêu!</span>`;
            } else if (diffDays > 0) {
                const perDay = Math.ceil(remaining / diffDays);
                deadlineInfo = `<span class="text-muted">Hạn chót: <b>${dlStr}</b> (còn ${diffDays} ngày)</span>`;
                dailyAdvice = `<div class="small text-primary mt-2 bg-primary-subtle px-2 py-1 rounded">
                    <i class="bi bi-lightbulb-fill me-1"></i>Gợi ý: Để dành khoảng <b>${fmt(perDay)}/ngày</b> để kịp tiến độ.
                </div>`;
            } else {
                deadlineInfo = `<span class="text-danger fw-semibold">Đã đến/quá hạn (${dlStr})</span>`;
            }
        } else if (isCompleted) {
            deadlineInfo = `<span class="text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i>Đã hoàn thành mục tiêu!</span>`;
        }

        return `
            <div class="col-md-6">
                <div class="p-3 border rounded-3 h-100 d-flex flex-column justify-content-between ${isCompleted ? 'bg-success-subtle border-success' : 'bg-light'}">
                    <div>
                        <div class="d-flex justify-content-between align-items-start mb-1">
                            <h6 class="fw-bold mb-0 text-dark">${g.title}</h6>
                            <button class="btn btn-link text-danger p-0 ms-2" onclick="deleteGoal(${g.id})" title="Xóa mục tiêu">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                        <div class="small mb-2">${deadlineInfo}</div>

                        <div class="d-flex justify-content-between small fw-semibold mb-1">
                            <span class="text-success">${fmt(current)}</span>
                            <span class="text-muted">/ ${fmt(target)} (${percent}%)</span>
                        </div>
                        <div class="progress mb-2" style="height: 12px;">
                            <div class="progress-bar progress-bar-striped ${isCompleted ? 'bg-success' : 'bg-primary'}" style="width: ${percent}%"></div>
                        </div>
                        ${dailyAdvice}
                    </div>

                    <div class="mt-3 pt-2 border-top d-flex justify-content-between align-items-center">
                        <span class="small text-muted">${isCompleted ? 'Đạt 100%!' : `Còn thiếu: <b>${fmt(remaining)}</b>`}</span>
                        <button class="btn btn-sm ${isCompleted ? 'btn-outline-success' : 'btn-success'} fw-semibold" onclick="depositToGoal(${g.id}, '${g.title.replace(/'/g, "\\'")}')">
                            <i class="bi bi-plus-circle me-1"></i> Bỏ ống thêm
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// 7. SỔ NỢ, CHIA TIỀN NHÓM & NHẮC HẠN TRẢ NỢ
async function fetchDebts() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/debts?user_id=${currentUser.id}`);
        debtsList = await res.json();
        renderDebtsTable();
    } catch (err) {
        console.error('Lỗi tải sổ nợ:', err);
    }
}

async function handleCreateDebt(event) {
    event.preventDefault();
    if (!currentUser) return;

    const payload = {
        user_id: currentUser.id,
        type: document.getElementById('debtType').value,
        person_name: document.getElementById('debtPersonName').value.trim(),
        amount: parseFloat(document.getElementById('debtAmount').value),
        due_date: document.getElementById('debtDueDate').value,
        note: document.getElementById('debtNote').value.trim()
    };

    try {
        const res = await fetch(`${API_URL}/debts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            document.getElementById('debtForm').reset();
            await fetchDebts();
        } else {
            const data = await res.json();
            alert(data.message || 'Không thể lưu khoản nợ!');
        }
    } catch (err) {
        alert('Lỗi kết nối Backend khi lưu sổ nợ!');
    }
}

async function settleDebt(id, personName, type) {
    const syncTx = document.getElementById('syncDebtToTx')?.checked ?? true;
    const actionText = type === 'lend'
        ? `xác nhận ${personName} đã trả tiền cho bạn`
        : `xác nhận bạn đã trả tiền cho ${personName}`;
    if (!confirm(`Bạn muốn ${actionText}?`)) return;

    try {
        const res = await fetch(`${API_URL}/debts/${id}/settle`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sync_transaction: syncTx })
        });
        if (res.ok) {
            await fetchDebts();
            if (syncTx) await fetchTransactions();
        }
    } catch (err) {
        console.error('Lỗi tất toán nợ:', err);
    }
}

async function deleteDebt(id) {
    if (confirm('Xóa khoản này khỏi sổ nợ?')) {
        try {
            const res = await fetch(`${API_URL}/debts/${id}`, { method: 'DELETE' });
            if (res.ok) await fetchDebts();
        } catch (err) {
            console.error('Lỗi xóa sổ nợ:', err);
        }
    }
}

function renderDebtsTable() {
    const tbody = document.getElementById('debtsTableBody');
    if (!tbody) return;

    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

    let totalLend = 0;
    let totalBorrow = 0;

    debtsList.forEach(d => {
        if (d.status === 'unpaid') {
            if (d.type === 'lend') totalLend += parseFloat(d.amount);
            else totalBorrow += parseFloat(d.amount);
        }
    });

    document.getElementById('totalLendAmount').textContent = fmt(totalLend);
    document.getElementById('totalBorrowAmount').textContent = fmt(totalBorrow);

    const debtReminderBox = document.getElementById('debtReminderContainer');
    if (debtReminderBox) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const urgentDebts = debtsList.filter(d => {
            if (d.status !== 'unpaid' || !d.due_date) return false;
            const dueDate = new Date(d.due_date);
            dueDate.setHours(0, 0, 0, 0);
            const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
            return diffDays <= 3;
        });

        if (urgentDebts.length > 0) {
            const listHtml = urgentDebts.map(d => {
                const dueDate = new Date(d.due_date);
                dueDate.setHours(0, 0, 0, 0);
                const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));

                const timeLabel = diffDays < 0
                    ? `<span class="text-danger fw-bold">Quá hạn ${Math.abs(diffDays)} ngày</span>`
                    : diffDays === 0
                        ? `<span class="text-danger fw-bold">Đến hạn hôm nay!</span>`
                        : `<span>Còn ${diffDays} ngày (${dueDate.toLocaleDateString('vi-VN')})</span>`;

                const roleLabel = d.type === 'lend'
                    ? `<span class="badge bg-success-subtle text-success me-1">Thu hồi nợ</span> <b>${d.person_name}</b> nợ bạn <b>${fmt(d.amount)}</b>`
                    : `<span class="badge bg-danger-subtle text-danger me-1">Cần trả nợ</span> Bạn nợ <b>${d.person_name}</b> <b>${fmt(d.amount)}</b>`;

                return `
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 py-1 border-bottom border-info-subtle">
                        <span>• ${roleLabel} ${d.note ? `(${d.note})` : ''} — ${timeLabel}</span>
                        <button class="btn btn-success btn-sm py-0 px-2 fw-semibold" onclick="settleDebt(${d.id}, '${d.person_name.replace(/'/g, "\\'")}', '${d.type}')">
                            <i class="bi bi-check-lg me-1"></i>Tất toán ngay
                        </button>
                    </div>
                `;
            }).join('');

            debtReminderBox.innerHTML = `
                <div class="alert alert-info shadow-sm mb-4">
                    <div class="fw-bold mb-1"><i class="bi bi-people-fill me-2"></i>NHẮC NHỞ HẠN TRẢ SỔ NỢ:</div>
                    ${listHtml}
                </div>
            `;
        } else {
            debtReminderBox.innerHTML = '';
        }
    }

    tbody.innerHTML = '';

    if (debtsList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Sổ nợ đang trống. Không có khoản vay/mượn nào!</td></tr>';
        return;
    }

    debtsList.forEach(d => {
        const isLend = d.type === 'lend';
        const isPaid = d.status === 'paid';
        const dueStr = d.due_date ? `Hẹn trả: ${new Date(d.due_date).toLocaleDateString('vi-VN')}` : 'Chưa hẹn ngày';

        const tr = document.createElement('tr');
        if (isPaid) tr.classList.add('opacity-75');

        tr.innerHTML = `
            <td>
                <span class="badge ${isLend ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}">
                    ${isLend ? 'Bạn nợ mình' : 'Mình nợ bạn'}
                </span>
            </td>
            <td class="fw-semibold">${d.person_name}</td>
            <td class="small">
                <div>${d.note || '<span class="text-muted">Không có ghi chú</span>'}</div>
                <div class="text-muted" style="font-size: 0.78rem;">${dueStr}</div>
            </td>
            <td class="text-end fw-bold ${isLend ? 'text-success' : 'text-danger'}">${fmt(d.amount)}</td>
            <td class="text-center text-nowrap">
                ${isPaid
                    ? '<span class="badge bg-secondary"><i class="bi bi-check2-all me-1"></i>Đã thanh toán</span>'
                    : `<button class="btn btn-success btn-sm py-0 px-2 me-1" onclick="settleDebt(${d.id}, '${d.person_name.replace(/'/g, "\\'")}', '${d.type}')">
                           <i class="bi bi-check-lg me-1"></i>Đã trả
                       </button>`
                }
                <button class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteDebt(${d.id})" title="Xóa">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 8. NHẮC NHỞ CHI TIÊU ĐỊNH KỲ
async function fetchRecurring() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/recurring?user_id=${currentUser.id}`);
        recurringList = await res.json();
        renderRecurringTable();
    } catch (err) {
        console.error('Lỗi tải chi tiêu định kỳ:', err);
    }
}

async function handleCreateRecurring(event) {
    event.preventDefault();
    if (!currentUser) return;

    const payload = {
        user_id: currentUser.id,
        title: document.getElementById('recTitle').value.trim(),
        category_id: document.getElementById('recCategory').value || null,
        amount: parseFloat(document.getElementById('recAmount').value),
        due_day: parseInt(document.getElementById('recDueDay').value)
    };

    try {
        const res = await fetch(`${API_URL}/recurring`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            document.getElementById('recurringForm').reset();
            await fetchRecurring();
        }
    } catch (err) {
        alert('Lỗi kết nối Backend khi lưu khoản chi định kỳ!');
    }
}

async function payRecurringNow(id, title) {
    if (!confirm(`Ghi nhận thanh toán "${title}" vào Lịch sử chi tiêu tháng này?`)) return;

    try {
        const res = await fetch(`${API_URL}/recurring/${id}/pay`, { method: 'POST' });
        if (res.ok) {
            await fetchRecurring();
            await fetchTransactions();
        }
    } catch (err) {
        console.error('Lỗi thanh toán định kỳ:', err);
    }
}

async function deleteRecurring(id) {
    if (confirm('Xóa lịch nhắc chi tiêu định kỳ này?')) {
        try {
            const res = await fetch(`${API_URL}/recurring/${id}`, { method: 'DELETE' });
            if (res.ok) await fetchRecurring();
        } catch (err) {
            console.error('Lỗi xóa định kỳ:', err);
        }
    }
}

function renderRecurringTable() {
    const tbody = document.getElementById('recurringTableBody');
    const reminderBox = document.getElementById('recurringReminderContainer');
    const monthBadge = document.getElementById('currentMonthLabel');
    if (!tbody) return;

    const now = new Date();
    const currentMonth = now.toISOString().slice(0, 7);
    const todayDate = now.getDate();

    if (monthBadge) monthBadge.textContent = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;

    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

    const dueSoonItems = recurringList.filter(item => {
        if (item.last_paid_month === currentMonth) return false;
        return item.due_day - todayDate <= 5;
    });

    if (reminderBox) {
        if (dueSoonItems.length > 0) {
            const itemsHtml = dueSoonItems.map(item => {
                const diff = item.due_day - todayDate;
                const statusText = diff < 0
                    ? `<span class="text-danger fw-bold">Quá hạn ${Math.abs(diff)} ngày</span>`
                    : diff === 0
                        ? `<span class="text-danger fw-bold">Đến hạn hôm nay!</span>`
                        : `<span>Còn ${diff} ngày (ngày ${item.due_day})</span>`;
                return `
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 py-1 border-bottom border-warning-subtle">
                        <span>• <b>${item.title}</b> (${fmt(item.amount)}) — ${statusText}</span>
                        <button class="btn btn-warning btn-sm py-0 px-2 fw-semibold" onclick="payRecurringNow(${item.id}, '${item.title.replace(/'/g, "\\'")}')">
                            <i class="bi bi-check2-circle me-1"></i>Ghi nhận chi ngay
                        </button>
                    </div>
                `;
            }).join('');

            reminderBox.innerHTML = `
                <div class="alert alert-warning shadow-sm mb-4">
                    <div class="fw-bold mb-1"><i class="bi bi-bell-fill me-2"></i>NHẮC NHỞ HÓA ĐƠN ĐỊNH KỲ THÁNG ${now.getMonth() + 1}:</div>
                    ${itemsHtml}
                </div>
            `;
        } else {
            reminderBox.innerHTML = '';
        }
    }

    tbody.innerHTML = '';

    if (recurringList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Chưa có khoản chi định kỳ nào. Hãy thêm tiền phòng trọ, Wifi hoặc 4G bên trái!</td></tr>';
        return;
    }

    recurringList.forEach(item => {
        const isPaidThisMonth = item.last_paid_month === currentMonth;
        const tr = document.createElement('tr');

        tr.innerHTML = `
            <td><span class="badge bg-light text-dark border">Ngày ${item.due_day} hàng tháng</span></td>
            <td class="fw-semibold">${item.title}</td>
            <td class="small text-muted">${item.category_name || 'Chi tiêu cố định'}</td>
            <td class="text-end fw-bold text-danger">${fmt(item.amount)}</td>
            <td class="text-center text-nowrap">
                ${isPaidThisMonth
                    ? '<span class="badge bg-success"><i class="bi bi-check-circle-fill me-1"></i>Đã đóng tháng này</span>'
                    : `<button class="btn btn-primary btn-sm py-0 px-2 me-1" onclick="payRecurringNow(${item.id}, '${item.title.replace(/'/g, "\\'")}')">
                           <i class="bi bi-cash-coin me-1"></i>Chi ngay
                       </button>`
                }
                <button class="btn btn-outline-danger btn-sm py-0 px-2" onclick="deleteRecurring(${item.id})" title="Xóa">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 9. HẠN MỨC CHI TIÊU TỔNG, CẢNH BÁO ĐỘT BIẾN NGÀY & BIỂU ĐỒ
function changeBudgetLimit() {
    const newLimit = prompt('Nhập Hạn Mức Chi Tiêu Tháng mới (VNĐ):', currentBudgetLimit);
    if (newLimit !== null) {
        const parsedLimit = parseFloat(newLimit);
        if (!isNaN(parsedLimit) && parsedLimit > 0) {
            currentBudgetLimit = parsedLimit;
            if (currentUser) {
                localStorage.setItem(`sf_budget_${currentUser.id}`, currentBudgetLimit);
            }
            updateDashboardAndReports();
        } else {
            alert('Số tiền nhập vào không hợp lệ!');
        }
    }
}

function updateDashboardAndReports() {
    let totalIncome = 0;
    let totalExpense = 0;
    const catExpenseMap = {};
    const walletBalances = { cash: 0, bank: 0, ewallet: 0 };

    transactions.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        const w = walletBalances.hasOwnProperty(t.wallet) ? t.wallet : 'cash';

        if (!t.category_id) {
            walletBalances[w] += amt;
        } else if (t.type === 'income') {
            totalIncome += amt;
            walletBalances[w] += amt;
        } else if (t.type === 'expense') {
            totalExpense += amt;
            walletBalances[w] -= amt;
            const catName = t.category_name || 'Khác';
            catExpenseMap[catName] = (catExpenseMap[catName] || 0) + amt;
        }
    });

    const totalBalance = totalIncome - totalExpense;
    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

    document.getElementById('statIncome').textContent = fmt(totalIncome);
    document.getElementById('statExpense').textContent = fmt(totalExpense);
    document.getElementById('statBalance').textContent = fmt(totalBalance);
    document.getElementById('budgetCapsText').textContent = fmt(currentBudgetLimit);

    document.getElementById('walletCashBalance').textContent = fmt(walletBalances.cash);
    document.getElementById('walletBankBalance').textContent = fmt(walletBalances.bank);
    document.getElementById('walletEwalletBalance').textContent = fmt(walletBalances.ewallet);

    const profTotalTrans = document.getElementById('profileTotalTrans');
    const profBudgetCap = document.getElementById('profileBudgetCap');
    if (profTotalTrans) profTotalTrans.textContent = `${transactions.length} giao dịch`;
    if (profBudgetCap) profBudgetCap.textContent = fmt(currentBudgetLimit);

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentMonthStr = todayStr.slice(0, 7);
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const currentDay = now.getDate();

    const getLocalDateStr = (rawDate) => {
        if (!rawDate) return '';
        const d = new Date(rawDate);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    let currentMonthExpense = 0;
    let todayExpense = 0;

    transactions.forEach(t => {
        if (!t.category_id || t.type !== 'expense') return;
        const dStr = getLocalDateStr(t.transaction_date);
        const amt = parseFloat(t.amount) || 0;
        if (dStr.slice(0, 7) === currentMonthStr) {
            currentMonthExpense += amt;
        }
        if (dStr === todayStr) {
            todayExpense += amt;
        }
    });

    const spentPercent = Math.round((currentMonthExpense / currentBudgetLimit) * 100);
    const timePercent = Math.round((currentDay / daysInMonth) * 100);
    const dailyAllowance = currentBudgetLimit / daysInMonth;
    const actualDailyAvg = currentMonthExpense / currentDay;
    const projectedExpense = Math.round(actualDailyAvg * daysInMonth);
    const dailySpikeThreshold = Math.max(dailyAllowance * 2, currentBudgetLimit * 0.15);

    document.getElementById('budgetSpentVal').textContent = fmt(currentMonthExpense);
    document.getElementById('budgetPercentText').textContent = `${spentPercent}%`;

    const progressBar = document.getElementById('totalBudgetProgressBar');
    if (progressBar) {
        progressBar.style.width = `${Math.min(spentPercent, 100)}%`;
        progressBar.className = `progress-bar progress-bar-striped progress-bar-animated ${
            spentPercent >= 100 ? 'bg-danger' : (spentPercent > 80 || actualDailyAvg > dailyAllowance * 1.1 || todayExpense > dailySpikeThreshold) ? 'bg-warning' : 'bg-success'
        }`;
    }

    const alertBox = document.getElementById('globalAlertContainer');
    if (alertBox) {
        const remainingBudget = Math.max(currentBudgetLimit - currentMonthExpense, 0);
        const remainingDays = Math.max(daysInMonth - currentDay, 1);
        const safeDailyNext = Math.floor(remainingBudget / remainingDays);

        if (currentMonthExpense > currentBudgetLimit) {
            const overAmount = currentMonthExpense - currentBudgetLimit;
            alertBox.innerHTML = `
                <div class="alert alert-danger alert-dismissible fade show d-flex align-items-center shadow-sm mb-4" role="alert">
                    <i class="bi bi-exclamation-triangle-fill fs-3 me-3"></i>
                    <div>
                        <strong>CẢNH BÁO CHI TIÊU QUÁ HẠN MỨC!</strong><br>
                        Tháng này bạn đã chi <strong>${fmt(currentMonthExpense)}</strong>, vượt quá hạn mức <strong>${fmt(currentBudgetLimit)}</strong> 
                        <span class="badge bg-dark ms-1">Vượt ${fmt(overAmount)} (${spentPercent}%)</span>. Hãy thắt chặt chi tiêu!
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
        } else if (todayExpense > dailySpikeThreshold) {
            const todayPercentOfMonth = Math.round((todayExpense / currentBudgetLimit) * 100);
            alertBox.innerHTML = `
                <div class="alert alert-warning alert-dismissible fade show d-flex align-items-center shadow-sm mb-4" role="alert">
                    <i class="bi bi-lightning-charge-fill fs-3 me-3 text-danger"></i>
                    <div>
                        <strong>CẢNH BÁO CHI TIÊU ĐỘT BIẾN TRONG NGÀY!</strong><br>
                        Chỉ riêng hôm nay (<strong>${now.toLocaleDateString('vi-VN')}</strong>) bạn đã chi tới <strong>${fmt(todayExpense)}</strong> 
                        (chiếm <strong>${todayPercentOfMonth}%</strong> hạn mức cả tháng, gấp <strong>${(todayExpense / dailyAllowance).toFixed(1)} lần</strong> định mức trung bình ${fmt(Math.round(dailyAllowance))}/ngày).<br>
                        <span class="text-dark small">Gợi ý: Ngân sách còn lại là <strong>${fmt(remainingBudget)}</strong> — bạn chỉ nên chi tối đa <strong>${fmt(safeDailyNext)}/ngày</strong> cho ${remainingDays} ngày cuối tháng.</span>
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
        } else if (currentMonthExpense > 0 && actualDailyAvg > dailyAllowance * 1.1) {
            alertBox.innerHTML = `
                <div class="alert alert-warning alert-dismissible fade show d-flex align-items-center shadow-sm mb-4" role="alert">
                    <i class="bi bi-speedometer2 fs-3 me-3"></i>
                    <div>
                        <strong>CẢNH BÁO TỐC ĐỘ CHI TIÊU NHANH!</strong><br>
                        Mới ngày <strong>${currentDay}/${daysInMonth}</strong> (${timePercent}% tháng) nhưng bạn đã tiêu <strong>${fmt(currentMonthExpense)}</strong> (${spentPercent}% hạn mức).
                        Nếu giữ tốc độ này, cuối tháng bạn sẽ tiêu khoảng <strong>${fmt(projectedExpense)}</strong>.<br>
                        <span class="text-dark small">Gợi ý: Những ngày còn lại chỉ nên chi tối đa <strong>${fmt(safeDailyNext)}/ngày</strong> để không bị lố ngân sách.</span>
                    </div>
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;
        } else {
            alertBox.innerHTML = '';
        }
    }

    renderCharts(catExpenseMap, totalIncome, totalExpense);
}

function renderCharts(catExpenseMap, totalIncome, totalExpense) {
    const fmt = (n) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
    const hasDataLabelsPlugin = typeof ChartDataLabels !== 'undefined';

    const categoryCanvas = document.getElementById('categoryChart');
    if (categoryCanvas && typeof Chart !== 'undefined') {
        if (categoryChartInstance) categoryChartInstance.destroy();

        const hasExpenseData = Object.keys(catExpenseMap).length > 0;
        const rawCatNames = hasExpenseData ? Object.keys(catExpenseMap) : ['Chưa có chi tiêu'];
        const catValues = hasExpenseData ? Object.values(catExpenseMap) : [1];
        const totalCatExpense = catValues.reduce((sum, v) => sum + v, 0);

        const legendLabels = hasExpenseData
            ? rawCatNames.map((name, idx) => {
                const pct = totalCatExpense > 0 ? ((catValues[idx] / totalCatExpense) * 100).toFixed(1) : 0;
                return `${name} (${pct}%)`;
            })
            : ['Chưa có chi tiêu (0%)'];

        categoryChartInstance = new Chart(categoryCanvas.getContext('2d'), {
            type: 'doughnut',
            plugins: hasDataLabelsPlugin ? [ChartDataLabels] : [],
            data: {
                labels: legendLabels,
                datasets: [{
                    data: catValues,
                    backgroundColor: ['#0d6efd', '#dc3545', '#f59e0b', '#198754', '#0dcaf0', '#6f42c1', '#fd7e14', '#6c757d'],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                cutout: '42%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { padding: 14, font: { size: 12, weight: '600' } }
                    },
                    datalabels: {
                        color: '#ffffff',
                        textAlign: 'center',
                        font: { weight: 'bold', size: 11 },
                        formatter: (value, ctx) => {
                            if (!hasExpenseData) return '0%';
                            const pct = totalCatExpense > 0 ? ((value / totalCatExpense) * 100).toFixed(1) : 0;
                            if (parseFloat(pct) < 5) return `${pct}%`;
                            const name = rawCatNames[ctx.dataIndex] || '';
                            return `${name}\n${pct}%`;
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                if (!hasExpenseData) return ' Chưa có dữ liệu chi tiêu';
                                const val = context.parsed || 0;
                                return ` ${context.label}: ${fmt(val)}`;
                            }
                        }
                    }
                }
            }
        });
    }

    const compareCanvas = document.getElementById('compareChart');
    if (compareCanvas && typeof Chart !== 'undefined') {
        if (compareChartInstance) compareChartInstance.destroy();

        const totalFlow = totalIncome + totalExpense;
        const incomePct = totalFlow > 0 ? ((totalIncome / totalFlow) * 100).toFixed(1) : 0;
        const expensePct = totalFlow > 0 ? ((totalExpense / totalFlow) * 100).toFixed(1) : 0;

        compareChartInstance = new Chart(compareCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: [`Thu Nhập (${incomePct}%)`, `Chi Tiêu (${expensePct}%)`],
                datasets: [{
                    label: 'Số tiền (VNĐ)',
                    data: [totalIncome, totalExpense],
                    backgroundColor: ['#198754', '#dc3545'],
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return ` ${context.label}: ${fmt(context.parsed.y || 0)}`;
                            }
                        }
                    }
                }
            }
        });
    }

    const trendCanvas = document.getElementById('monthlyTrendChart');
    if (trendCanvas && typeof Chart !== 'undefined') {
        const monthMap = {};
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthMap[key] = { label: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`, income: 0, expense: 0 };
        }

        transactions.forEach(t => {
            if (!t.transaction_date || !t.category_id) return;
            const key = new Date(t.transaction_date).toISOString().slice(0, 7);
            if (monthMap[key]) {
                if (t.type === 'income') monthMap[key].income += parseFloat(t.amount) || 0;
                else if (t.type === 'expense') monthMap[key].expense += parseFloat(t.amount) || 0;
            }
        });

        const monthKeys = Object.keys(monthMap);
        if (monthlyTrendChartInstance) monthlyTrendChartInstance.destroy();
        monthlyTrendChartInstance = new Chart(trendCanvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: monthKeys.map(k => monthMap[k].label),
                datasets: [
                    {
                        label: 'Thu Nhập (VNĐ)',
                        data: monthKeys.map(k => monthMap[k].income),
                        borderColor: '#198754',
                        backgroundColor: 'rgba(25, 135, 84, 0.12)',
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Chi Tiêu (VNĐ)',
                        data: monthKeys.map(k => monthMap[k].expense),
                        borderColor: '#dc3545',
                        backgroundColor: 'rgba(220, 53, 69, 0.12)',
                        tension: 0.3,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } }
            }
        });
    }
}

function switchTabFromFooter(targetSelector) {
    const tabBtn = document.querySelector(`#mainTabs button[data-bs-target="${targetSelector}"]`);
    if (tabBtn) {
        const tab = bootstrap.Tab.getOrCreateInstance(tabBtn);
        tab.show();
    }
    scrollMainToTop();
}

function openWalletModalFromFooter() {
    switchTabFromFooter('#tab-dashboard');
    const modalEl = document.getElementById('transferWalletModal');
    if (modalEl) {
        bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
}

function scrollMainToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==================== TRỢ LÝ CHAT AI S-FINANCES (THÔNG MINH & LINH HOẠT) ====================
const SFINANCES_GEMINI_API_KEY = '';

function toggleAiChat() {
    const box = document.getElementById('aiChatBox');
    if (!box) return;
    box.classList.toggle('d-none');
    if (!box.classList.contains('d-none')) {
        const input = document.getElementById('aiChatInput');
        if (input) input.focus();
    }
}

function sendQuickAiPrompt(text) {
    const input = document.getElementById('aiChatInput');
    if (!input) return;
    input.value = text;
    handleSendAiMessage(new Event('submit'));
}

function parseVndNumber(text) {
    if (!text) return 0;
    const digits = String(text).replace(/[^\d-]/g, '');
    return Number(digits) || 0;
}

function formatVnd(num) {
    return (Number(num) || 0).toLocaleString('vi-VN') + ' ₫';
}

function getFinanceSnapshot() {
    const balanceVal = parseVndNumber(document.getElementById('statBalance')?.textContent);
    const incomeVal = parseVndNumber(document.getElementById('statIncome')?.textContent);
    const expenseVal = parseVndNumber(document.getElementById('statExpense')?.textContent);
    const capVal = parseVndNumber(document.getElementById('budgetCapsText')?.textContent) || 3000000;
    const cashVal = parseVndNumber(document.getElementById('walletCashBalance')?.textContent);
    const bankVal = parseVndNumber(document.getElementById('walletBankBalance')?.textContent);
    const ewalletVal = parseVndNumber(document.getElementById('walletEwalletBalance')?.textContent);
    const lendVal = parseVndNumber(document.getElementById('totalLendAmount')?.textContent);
    const borrowVal = parseVndNumber(document.getElementById('totalBorrowAmount')?.textContent);
    const userName = document.getElementById('currentUserDisplay')?.textContent?.trim() || 'bạn';

    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = Math.max(daysInMonth - dayOfMonth, 1);

    const remainBudget = capVal - expenseVal;
    const percentUsed = capVal > 0 ? Math.round((expenseVal / capVal) * 100) : 0;
    const dailyAvgExpense = Math.round(expenseVal / Math.max(dayOfMonth, 1));
    const safeDailyRemain = remainBudget > 0 ? Math.round(remainBudget / daysLeft) : 0;

    return {
        userName,
        balanceVal,
        incomeVal,
        expenseVal,
        capVal,
        remainBudget,
        percentUsed,
        cashVal,
        bankVal,
        ewalletVal,
        lendVal,
        borrowVal,
        dayOfMonth,
        daysLeft,
        dailyAvgExpense,
        safeDailyRemain
    };
}

async function handleSendAiMessage(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('aiChatInput');
    const msgContainer = document.getElementById('aiChatMessages');
    if (!input || !msgContainer) return;

    const userText = input.value.trim();
    if (!userText) return;

    const userBubble = document.createElement('div');
    userBubble.className = 'ai-msg ai-msg-user';
    userBubble.textContent = userText;
    msgContainer.appendChild(userBubble);
    input.value = '';
    msgContainer.scrollTop = msgContainer.scrollHeight;

    const typingBubble = document.createElement('div');
    typingBubble.className = 'ai-msg ai-msg-bot text-muted fst-italic';
    typingBubble.textContent = 'Đang suy nghĩ...';
    msgContainer.appendChild(typingBubble);
    msgContainer.scrollTop = msgContainer.scrollHeight;

    const snap = getFinanceSnapshot();
    let replyHtml = '';

    if (SFINANCES_GEMINI_API_KEY) {
        try {
            replyHtml = await askGeminiWithContext(userText, snap);
        } catch (err) {
            replyHtml = generateSmartLocalReply(userText, snap);
        }
    } else {
        await new Promise(r => setTimeout(r, 220));
        replyHtml = generateSmartLocalReply(userText, snap);
    }

    typingBubble.classList.remove('text-muted', 'fst-italic');
    typingBubble.innerHTML = replyHtml;
    msgContainer.scrollTop = msgContainer.scrollHeight;
}

async function askGeminiWithContext(question, snap) {
    const prompt = `Bạn là trợ lý tài chính cá nhân thân thiện cho sinh viên trên hệ thống Quản lý chi tiêu sinh viên. Trả lời tự nhiên bằng tiếng Việt, ngắn gọn, dễ hiểu, có định dạng HTML cơ bản (<br>, <strong>).
Dữ liệu hiện tại của ${snap.userName}:
- Số dư: ${formatVnd(snap.balanceVal)} (Tiền mặt: ${formatVnd(snap.cashVal)}, Ngân hàng: ${formatVnd(snap.bankVal)}, Ví điện tử: ${formatVnd(snap.ewalletVal)})
- Tổng thu: ${formatVnd(snap.incomeVal)}, Tổng chi: ${formatVnd(snap.expenseVal)}
- Hạn mức tháng: ${formatVnd(snap.capVal)} (đã dùng ${snap.percentUsed}%, còn lại ${formatVnd(snap.remainBudget)}, còn ${snap.daysLeft} ngày cuối tháng)
- Sổ nợ: đang cho mượn ${formatVnd(snap.lendVal)}, đang mượn ${formatVnd(snap.borrowVal)}

Câu hỏi của người dùng: ${question}`;

    const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(SFINANCES_GEMINI_API_KEY)}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        }
    );
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty response');
    return rawText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
}

function generateSmartLocalReply(question, snap) {
    const q = question.toLowerCase().trim();

    if (/^(hi|hello|chào|xin chào|ê|ơi|bạn ơi|alo)/.test(q) || q.includes('chào tôi') || q.includes('chào bạn')) {
        const greetings = [
            `Chào <strong>${snap.userName}</strong>! 👋 Hôm nay của bạn thế nào? Hiện số dư của bạn là <strong>${formatVnd(snap.balanceVal)}</strong>. Bạn muốn mình tính toán hay tư vấn khoản chi tiêu nào không?`,
            `Hello <strong>${snap.userName}</strong>! 😊 Mình đang ở đây. Tháng này bạn mới dùng <strong>${snap.percentUsed}%</strong> hạn mức thôi, khá ổn áp đó. Hỏi mình bất kỳ chuyện chi tiêu nào nhé!`
        ];
        return greetings[Math.floor(Math.random() * greetings.length)];
    }

    if (q.includes('cảm ơn') || q.includes('thanks') || q.includes('tạm biệt') || q.includes('bye')) {
        return `Không có gì nha <strong>${snap.userName}</strong>! Chúc bạn học tốt và chi tiêu thật chủ động nhé 💙`;
    }

    if (q.includes('còn lại') || q.includes('mỗi ngày') || q.includes('chi bao nhiêu') || q.includes('hạn mức')) {
        if (snap.remainBudget >= 0) {
            return `Tháng này bạn có hạn mức <strong>${formatVnd(snap.capVal)}</strong>, đã chi <strong>${formatVnd(snap.expenseVal)}</strong> (${snap.percentUsed}%).<br>
            • Còn lại trong hạn mức: <strong>${formatVnd(snap.remainBudget)}</strong><br>
            • Còn <strong>${snap.daysLeft} ngày</strong> nữa hết tháng → mức chi gợi ý an toàn khoảng <strong>${formatVnd(snap.safeDailyRemain)}/ngày</strong>.`;
        }
        return `Bạn đã chi vượt hạn mức tháng <strong>${formatVnd(Math.abs(snap.remainBudget))}</strong> (${snap.percentUsed}%). Từ giờ đến cuối tháng nên ưu tiên ăn uống tiết kiệm và tạm hoãn các khoản chưa cần thiết nhé.`;
    }

    if (q.includes('thu chi') || q.includes('số dư') || q.includes('ví') || q.includes('tình hình') || q.includes('phân tích')) {
        return `Tổng quan tài chính của <strong>${snap.userName}</strong>:<br>
        • <strong>Số dư tổng:</strong> ${formatVnd(snap.balanceVal)} (Tiền mặt: ${formatVnd(snap.cashVal)} • Ngân hàng: ${formatVnd(snap.bankVal)} • Ví điện tử: ${formatVnd(snap.ewalletVal)})<br>
        • <strong>Thu nhập:</strong> ${formatVnd(snap.incomeVal)} | <strong>Chi tiêu:</strong> ${formatVnd(snap.expenseVal)}<br>
        • <strong>Trung bình đã chi:</strong> ~${formatVnd(snap.dailyAvgExpense)}/ngày (từ đầu tháng tới nay).`;
    }

    if (q.includes('nợ') || q.includes('mượn') || q.includes('chia tiền')) {
        return `Sổ nợ hiện tại của bạn:<br>
        • <strong>Bạn bè nợ bạn:</strong> <span class="text-success fw-bold">${formatVnd(snap.lendVal)}</span><br>
        • <strong>Bạn đang mượn:</strong> <span class="text-danger fw-bold">${formatVnd(snap.borrowVal)}</span><br>
        Nếu thu hồi đủ khoản cho mượn, số dư thực tế của bạn sẽ tăng thêm <strong>${formatVnd(snap.lendVal)}</strong>.`;
    }

    if (q.includes('tiết kiệm') || q.includes('mẹo') || q.includes('sinh viên') || q.includes('trọ') || q.includes('ăn')) {
        return `Với sinh viên, cách dễ giữ tiền nhất là:<br>
        1. Vừa nhận tiền chu cấp hoặc lương làm thêm, trích ngay <strong>15–20%</strong> sang tab <em>Tiết Kiệm</em>.<br>
        2. Chốt sẵn ngân sách cố định cho <strong>tiền trọ + điện nước + ăn uống</strong> trước.<br>
        3. Các khoản lặt vặt (cà phê, trà sữa, mua sắm) chỉ lấy từ phần dư còn lại, tránh quẹt ví liên tục khi chưa ghi chép.`;
    }

    return `Về câu hỏi <em>"${question}"</em>:<br>
    Hiện bạn đang có số dư <strong>${formatVnd(snap.balanceVal)}</strong>, đã chi <strong>${formatVnd(snap.expenseVal)}</strong> (còn <strong>${formatVnd(snap.remainBudget)}</strong> trong hạn mức tháng cho <strong>${snap.daysLeft} ngày</strong> tới).<br>
    Bạn có thể hỏi cụ thể hơn như: <em>"Mỗi ngày còn lại mình nên chi bao nhiêu?"</em>, <em>"Tình hình ví và nợ của mình sao?"</em> hoặc <em>"Gợi ý cách tiết kiệm tiền trọ, ăn uống"</em> nhé!`;
}

document.querySelectorAll('#mainTabs button[data-bs-toggle="tab"]').forEach(btn => {
    btn.addEventListener('shown.bs.tab', () => {
        if (window.innerWidth < 992) {
            document.querySelector('main')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});