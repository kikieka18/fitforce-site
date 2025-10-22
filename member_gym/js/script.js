// Global Variables
let selectedService = null;
let currentUser = null;

// DOM Content Loaded Event Listener
document.addEventListener('DOMContentLoaded', function() {
    // Initialize navigation
    initNavigation();
    
    // Check user authentication
    checkUserAuth();
    
    // Initialize page-specific functionality
    const currentPage = getCurrentPage();
    initPageSpecificFeatures(currentPage);
    
    // Create demo user if not exists
    createDemoUser();
});

// Navigation Functions
function initNavigation() {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.getElementById('navMenu');
    
    if (navToggle) {
        navToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
            
            // Animate hamburger
            const bars = navToggle.querySelectorAll('.bar');
            bars.forEach((bar, index) => {
                if (navMenu.classList.contains('active')) {
                    if (index === 0) bar.style.transform = 'rotate(45deg) translate(5px, 5px)';
                    if (index === 1) bar.style.opacity = '0';
                    if (index === 2) bar.style.transform = 'rotate(-45deg) translate(7px, -6px)';
                } else {
                    bar.style.transform = 'none';
                    bar.style.opacity = '1';
                }
            });
        });
    }
    
    // Close mobile menu when clicking on links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            if (navMenu && navMenu.classList.contains('active')) {
                navMenu.classList.remove('active');
                const bars = navToggle.querySelectorAll('.bar');
                bars.forEach(bar => {
                    bar.style.transform = 'none';
                    bar.style.opacity = '1';
                });
            }
        });
    });
}

function getCurrentPage() {
    const path = window.location.pathname;
    const page = path.split('/').pop().replace('.html', '') || 'index';
    return page;
}

// Authentication Functions
function checkUserAuth() {
    currentUser = getCurrentUser();
    updateNavigation();
}

function updateNavigation() {
    const navMenu = document.getElementById('navMenu');
    const isAuthenticated = !!currentUser;
    
    // Update navigation based on auth status
    const registerLink = navMenu.querySelector('a[href="register.html"]');
    const loginLink = navMenu.querySelector('a[href="login.html"]');
    const dashboardLink = navMenu.querySelector('a[href="dashboard.html"]');
    
    if (isAuthenticated) {
        if (registerLink) registerLink.style.display = 'none';
        if (loginLink) loginLink.style.display = 'none';
        
        // Add dashboard link if not exists
        if (!dashboardLink) {
            const dashLink = document.createElement('a');
        dashLink.href = 'dashboard.html';
            dashLink.className = 'nav-link';
            dashLink.textContent = 'Dashboard';
            
            // Insert before BMI Calculator link
        const bmiLink = navMenu.querySelector('a[href="bmi.html"]');
            if (bmiLink) {
                navMenu.insertBefore(dashLink, bmiLink.nextSibling);
            }
        }
    } else {
        // Protect dashboard page
        if (window.location.pathname.includes('dashboard.html')) {
            showAlert('Please log in to access your dashboard.', 'error');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        }
    }
}

function getCurrentUser() {
    const userStr = localStorage.getItem('currentUser');
    return userStr ? JSON.parse(userStr) : null;
}

function createDemoUser() {
    const users = getUsers();
    const demoExists = users.find(user => user.email === 'demo@powerfit.com');
    
    if (!demoExists) {
        const demoUser = {
            id: 'demo-user-' + Date.now(),
            fullName: 'Demo User',
            email: 'demo@powerfit.com',
            phone: '(555) 123-4567',
            password: 'demo123',
            package: 'Yoga & Wellness',
            registrationDate: new Date().toISOString(),
            isDemo: true
        };
        
        users.push(demoUser);
        localStorage.setItem('gymUsers', JSON.stringify(users));
    }
}

function getUsers() {
    const usersStr = localStorage.getItem('gymUsers');
    return usersStr ? JSON.parse(usersStr) : [];
}

// Page-Specific Initialization
function initPageSpecificFeatures(page) {
    switch(page) {
        case 'register':
            initRegisterForm();
            break;
        case 'login':
            // Initialize member login form, inline admin login and tabs
            initLoginForm();
            initInlineAdminLogin();
            // initLoginTabs is defined below (added)
            try { initLoginTabs(); } catch (e) { /* ignore if not present */ }
            break;
        case 'dashboard':
            initDashboard();
            break;
        case 'bmi':
            initBMICalculator();
            break;
        case 'services':
            initServicesPage();
            break;
        default:
            // Home page or other pages
            break;
    }
}

function initInlineAdminLogin() {
    const adminSubmit = document.getElementById('adminLoginSubmit');
    if (!adminSubmit) return;
    adminSubmit.addEventListener('click', async () => {
        const email = document.getElementById('adminEmail2').value.trim();
        const password = document.getElementById('adminPassword2').value;
        const errEl = document.getElementById('adminLoginError');
        errEl.textContent = '';
        if (!email || !password) return errEl.textContent = 'Email dan password diperlukan.';

        try {
            const res = await fetch('http://localhost:3000/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
            const text = await res.text();
            let j = {};
            try { j = text ? JSON.parse(text) : {}; } catch(e) { j = { message: text }; }
            if (!res.ok) return errEl.textContent = j.message || 'Login admin gagal';
            if (j.admin_key) localStorage.setItem('adminKey', j.admin_key);
            // redirect to admin UI
            window.location.href = 'admin.html';
        } catch (err) {
            console.error('Admin login failed', err);
            errEl.textContent = 'Gagal terhubung ke server';
        }
    });
}

// Tab switching for login page (Member / Admin)
function initLoginTabs() {
    const tabMember = document.getElementById('tabMember');
    const tabAdmin = document.getElementById('tabAdmin');
    const memberPanel = document.getElementById('memberPanel');
    const adminPanel = document.getElementById('adminPanel');
    if (!tabMember || !tabAdmin || !memberPanel || !adminPanel) return;

    function showMember() {
        memberPanel.style.display = '';
        adminPanel.style.display = 'none';
        // make member tab look active (primary) and admin tab secondary
        tabMember.classList.add('btn-primary');
        tabMember.classList.remove('btn-secondary');
        tabAdmin.classList.add('btn-secondary');
        tabAdmin.classList.remove('btn-primary');
    }

    function showAdmin() {
        memberPanel.style.display = 'none';
        adminPanel.style.display = '';
        // make admin tab active (primary) and member tab secondary
        tabAdmin.classList.add('btn-primary');
        tabAdmin.classList.remove('btn-secondary');
        tabMember.classList.add('btn-secondary');
        tabMember.classList.remove('btn-primary');
    }

    tabMember.addEventListener('click', showMember);
    tabAdmin.addEventListener('click', showAdmin);

    // default show member
    showMember();
}

// Initialize admin login modal on login page
function initAdminModal() {
    const openBtn = document.getElementById('openAdminLogin');
    const modal = document.getElementById('adminModal');
    const cancel = document.getElementById('adminCancelBtn');
    const submit = document.getElementById('adminSubmitBtn');
    const msg = document.getElementById('adminLoginMsg');

    if (!openBtn || !modal) return;

    openBtn.addEventListener('click', () => { modal.style.display = 'flex'; });
    cancel.addEventListener('click', () => { modal.style.display = 'none'; msg.textContent = ''; });

    submit.addEventListener('click', async () => {
        const email = document.getElementById('adminEmailInput').value.trim();
        const password = document.getElementById('adminPassInput').value;
        msg.textContent = '';
        if (!email || !password) return msg.textContent = 'Email & password diperlukan';

        try {
            const res = await fetch('http://localhost:3000/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
            const text = await res.text();
            let j = {};
            try { j = text ? JSON.parse(text) : {}; } catch(e) { j = { message: text }; }
            if (!res.ok) return msg.textContent = j.message || 'Login admin gagal';
            if (j.admin_key) localStorage.setItem('adminKey', j.admin_key);
            modal.style.display = 'none';
            window.location.href = 'admin.html';
        } catch (err) {
            console.error('Admin login error', err);
            msg.textContent = 'Gagal terhubung ke server';
        }
    });
}

// Registration Form Functions
function initRegisterForm() {
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegistration);
        
        // Add real-time validation
        const inputs = registerForm.querySelectorAll('input, select');
        inputs.forEach(input => {
            input.addEventListener('blur', validateField);
            input.addEventListener('input', clearError);
        });
    }
}

function handleRegistration(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const userData = {
        fullName: formData.get('fullName'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        password: formData.get('password'),
        confirmPassword: formData.get('confirmPassword'),
        package: formData.get('package'),
        terms: formData.get('terms')
    };
    
    if (validateRegistrationForm(userData)) {
        registerUser(userData);
    }
}

function validateRegistrationForm(userData) {
    let isValid = true;
    
    // Clear previous errors
    clearAllErrors();
    
    // Validate full name
    if (!userData.fullName || userData.fullName.trim().length < 2) {
        showFieldError('fullNameError', 'Full name must be at least 2 characters long');
        isValid = false;
    }
    
    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!userData.email || !emailRegex.test(userData.email)) {
        showFieldError('emailError', 'Please enter a valid email address');
        isValid = false;
    }
    
    // Check if email already exists
    // const users = getUsers();
    // if (users.find(user => user.email === userData.email)) {
    //     showFieldError('emailError', 'Email address is already registered');
    //     isValid = false;
    // }
    
    // Validate phone
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!userData.phone || userData.phone.replace(/\D/g, '').length < 10) {
        showFieldError('phoneError', 'Please enter a valid phone number');
        isValid = false;
    }
    
    // Validate password
    if (!userData.password || userData.password.length < 6) {
        showFieldError('passwordError', 'Password must be at least 6 characters long');
        isValid = false;
    }
    
    // Validate confirm password
    if (userData.password !== userData.confirmPassword) {
        showFieldError('confirmPasswordError', 'Passwords do not match');
        isValid = false;
    }
    
    // Validate package selection
    if (!userData.package) {
        showFieldError('packageError', 'Please select a package');
        isValid = false;
    }
    
    // Validate terms acceptance
    if (!userData.terms) {
        showFieldError('termsError', 'You must agree to the terms and conditions');
        isValid = false;
    }
    
    return isValid;
}

function registerUser(userData) {
    fetch('http://localhost:3000/register', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            nama_lengkap: userData.fullName,
            email: userData.email,
            nomer_telepon: userData.phone,
            kata_sandi: userData.password,
            konfirmasi_kata_sandi: userData.confirmPassword,
            pilih_paket: userData.package
        })
    })
    .then(async response => {
        const text = await response.text(); // ambil teks mentahan dulu

        try {
            const data = JSON.parse(text); // coba parse JSON
            if (response.ok) {
                showAlert('Pendaftaran berhasil! Silakan login.', 'success');
                setTimeout(() => window.location.href = 'login.html', 1500);
            } else {
                showAlert(data.message || 'Pendaftaran gagal.', 'error');
            }
        } catch (err) {
            console.error('❌ Server kirim data non-JSON:', text);
            showAlert('Terjadi kesalahan di server (respon tidak valid).', 'error');
        }
    })
    .catch(err => {
        console.error('❌ Tidak bisa terhubung ke server:', err);
        showAlert('Tidak dapat terhubung ke server. Pastikan server berjalan di port 3000.', 'error');
    });
}


// Login Form Functions
function initLoginForm() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
}

function handleLogin(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password'),
        rememberMe: formData.get('rememberMe')
    };
    
    if (validateLoginForm(loginData)) {
        authenticateUser(loginData);
    }
}

function validateLoginForm(loginData) {
    let isValid = true;
    
    clearAllErrors();
    
    if (!loginData.email) {
        showFieldError('loginEmailError', 'Email is required');
        isValid = false;
    }
    
    if (!loginData.password) {
        showFieldError('loginPasswordError', 'Password is required');
        isValid = false;
    }
    
    return isValid;
}

function authenticateUser(loginData) {
    fetch('http://localhost:3000/login', {   // pastikan 3000, bukan 5500!
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: loginData.email,
            kata_sandi: loginData.password
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.user) {
            localStorage.setItem('currentUser', JSON.stringify(data.user));
            showAlert('Login berhasil! Selamat datang kembali!', 'success');
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 1500);
        } else {
            showFieldError('loginPasswordError', data.message || 'Email atau password salah');
        }
    })
    .catch(err => {
        showFieldError('loginPasswordError', 'Login gagal: ' + err);
        console.error("Error detail:", err); // biar kelihatan di console browser
    });
}


function fillDemoCredentials() {
    document.getElementById('loginEmail').value = 'demo@powerfit.com';
    document.getElementById('loginPassword').value = 'demo123';
}  

function logout() {
    localStorage.removeItem('currentUser');
    currentUser = null;
    showAlert('You have been logged out successfully', 'info');
    setTimeout(() => {
    window.location.href = 'index.html';
    }, 1500);
}

// Dashboard Functions
function initDashboard() {
    if (!currentUser) {
    window.location.href = 'login.html';
        return;
    }
    
    populateDashboard();
}

// Admin login UI handlers
function initAdminQuickLogin() {
    const adminBtn = document.getElementById('adminLoginBtn');
    const modal = document.getElementById('adminLoginModal');
    const cancel = document.getElementById('adminCancel');
    const submit = document.getElementById('adminSubmit');

    if (!adminBtn || !modal) return;

    adminBtn.addEventListener('click', () => {
        modal.style.display = 'flex';
    });

    cancel.addEventListener('click', () => { modal.style.display = 'none'; });

    submit.addEventListener('click', async () => {
        const email = document.getElementById('adminEmail').value.trim();
        const password = document.getElementById('adminPass').value;
        const resultEl = document.getElementById('adminLoginResult');
        resultEl.textContent = '';
        if (!email || !password) return resultEl.textContent = 'Email & password required';

        try {
            const res = await fetch('/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const j = await res.json();
            if (!res.ok) return resultEl.textContent = j.message || 'Login failed';
            // store admin key and redirect to admin page
            if (j.admin_key) localStorage.setItem('adminKey', j.admin_key);
            modal.style.display = 'none';
            window.location.href = 'admin.html';
        } catch (err) {
            console.error('Admin login error', err);
            resultEl.textContent = 'Gagal terhubung ke server';
        }
    });
}

function populateDashboard() {
    // Update member name
    const memberNameEl = document.getElementById('memberName');
    const dashboardNameEl = document.getElementById('dashboardName');
    const dashboardEmailEl = document.getElementById('dashboardEmail');
    const dashboardPhoneEl = document.getElementById('dashboardPhone');
    const dashboardPackageEl = document.getElementById('dashboardPackage');
    const memberSinceEl = document.getElementById('memberSince');
    const currentPlanEl = document.getElementById('currentPlan');
    
    if (memberNameEl) memberNameEl.textContent = currentUser.fullName.split(' ')[0];
    if (dashboardNameEl) dashboardNameEl.textContent = currentUser.fullName;
    if (dashboardEmailEl) dashboardEmailEl.textContent = currentUser.email;
    if (dashboardPhoneEl) dashboardPhoneEl.textContent = currentUser.phone;
    if (dashboardPackageEl) dashboardPackageEl.textContent = currentUser.package;
    if (currentPlanEl) currentPlanEl.textContent = currentUser.package;
    
    if (memberSinceEl) {
        const date = new Date(currentUser.registrationDate);
        memberSinceEl.textContent = date.toLocaleDateString();
    }
}

// BMI Calculator Functions
function initBMICalculator() {
    const bmiForm = document.getElementById('bmiForm');
    if (bmiForm) {
        bmiForm.addEventListener('submit', handleBMICalculation);
    }
}

function handleBMICalculation(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const bmiData = {
        height: parseFloat(formData.get('height')),
        weight: parseFloat(formData.get('weight')),
        heightUnit: formData.get('heightUnit') || 'cm',
        weightUnit: formData.get('weightUnit') || 'kg'
    };
    
    if (validateBMIForm(bmiData)) {
        calculateAndDisplayBMI(bmiData);
    }
}

function validateBMIForm(bmiData) {
    let isValid = true;
    
    clearAllErrors();
    
    if (!bmiData.height || bmiData.height <= 0) {
        showFieldError('heightError', 'Please enter a valid height');
        isValid = false;
    }
    
    if (!bmiData.weight || bmiData.weight <= 0) {
        showFieldError('weightError', 'Please enter a valid weight');
        isValid = false;
    }
    
    return isValid;
}

function calculateAndDisplayBMI(bmiData) {
    // Convert to metric units
    let heightInMeters = bmiData.height;
    let weightInKg = bmiData.weight;
    
    // Convert height to meters
    if (bmiData.heightUnit === 'ft') {
        heightInMeters = bmiData.height * 0.3048;
    } else {
        heightInMeters = bmiData.height / 100;
    }
    
    // Convert weight to kg
    if (bmiData.weightUnit === 'lbs') {
        weightInKg = bmiData.weight * 0.453592;
    }
    
    // Calculate BMI
    const bmi = weightInKg / (heightInMeters * heightInMeters);
    
    // Determine category
    let category, description, categoryClass;
    
    if (bmi < 18.5) {
        category = 'Underweight';
        description = 'Your BMI indicates that you are underweight. Consider consulting with a healthcare provider about healthy weight gain strategies.';
        categoryClass = 'underweight';
    } else if (bmi >= 18.5 && bmi < 25) {
        category = 'Normal Weight';
        description = 'Your BMI indicates a normal weight for your height. Maintain your current lifestyle with regular exercise and balanced nutrition.';
        categoryClass = 'normal';
    } else if (bmi >= 25 && bmi < 30) {
        category = 'Overweight';
        description = 'Your BMI indicates that you are overweight. Consider incorporating more physical activity and a balanced diet into your routine.';
        categoryClass = 'overweight';
    } else {
        category = 'Obese';
        description = 'Your BMI indicates obesity. It\'s recommended to consult with a healthcare provider for personalized weight management strategies.';
        categoryClass = 'obese';
    }
    
    // Display results
    displayBMIResult(bmi, category, description, categoryClass);
}

function displayBMIResult(bmi, category, description, categoryClass) {
    const resultDiv = document.getElementById('bmiResult');
    const bmiValueEl = document.getElementById('bmiValue');
    const categoryValueEl = document.getElementById('categoryValue');
    const bmiDescriptionEl = document.getElementById('bmiDescription');
    
    if (resultDiv && bmiValueEl && categoryValueEl && bmiDescriptionEl) {
        bmiValueEl.textContent = bmi.toFixed(1);
        categoryValueEl.textContent = category;
        categoryValueEl.className = `category-value ${categoryClass}`;
        bmiDescriptionEl.textContent = description;
        
        resultDiv.style.display = 'block';
        resultDiv.scrollIntoView({ behavior: 'smooth' });
    }
}

// Services Page Functions
function initServicesPage() {
    // Service selection is handled by the selectService function called from HTML
}

function selectService(serviceName, price) {
    selectedService = { name: serviceName, price: price };
    
    // Store selected service in localStorage
    localStorage.setItem('selectedService', JSON.stringify(selectedService));
    
    // Instead of redirecting immediately to register, open payment modal
    openPaymentModal(serviceName, price);
}

// Payment modal logic
function openPaymentModal(pkg, price) {
    const modal = document.getElementById('paymentModal');
    if (!modal) return;
    document.getElementById('paymentPackage').textContent = pkg;
    document.getElementById('paymentAmount').textContent = price + 'k';
    modal.style.display = 'block';

    // method selection
    const methods = modal.querySelectorAll('.payment-methods button');
    methods.forEach(b => {
        b.classList.remove('active');
        b.onclick = () => {
            methods.forEach(x => x.classList.remove('active'));
            b.classList.add('active');
            document.getElementById('paymentInstruction').textContent = `Metode dipilih: ${b.dataset.method}`;
        };
    });

    document.getElementById('closePaymentBtn').onclick = () => { modal.style.display = 'none'; };
    document.getElementById('startPaymentBtn').onclick = () => {
        const active = modal.querySelector('.payment-methods button.active');
        if (!active) return showAlert('Pilih metode pembayaran terlebih dahulu', 'warning');
        const metode = active.dataset.method;
        createTransaction(pkg, price, metode);
    };
}

function createTransaction(pkg, price, metode) {
    const user = getCurrentUser();
    if (!user || !user.email) {
        showAlert('Silakan login atau daftar terlebih dahulu sebelum membayar', 'warning');
        return;
    }

    fetch('http://localhost:3000/create-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, paket: pkg, metode: metode, amount: parseFloat(price) })
    })
    .then(res => res.json())
    .then(data => {
        if (!data.tx_id) return showAlert('Gagal membuat transaksi', 'error');
        showAlert('Transaksi dibuat. Ikuti instruksi pembayaran.', 'success');
        // show instruction
        const instr = document.getElementById('paymentInstruction');
        instr.innerHTML = `<pre>${JSON.stringify(data.instruction, null, 2)}</pre>`;
        // store tx id and poll status
        localStorage.setItem('lastTx', data.tx_id);
        // If method returns VA or requires proof, redirect to proof upload page
        if (data.instruction && (data.instruction.type === 'VA' || data.instruction.type === 'UNKNOWN')) {
            // redirect to payment-proof page with tx query
            setTimeout(() => {
                window.location.href = `payment-proof.html?tx=${encodeURIComponent(data.tx_id)}`;
            }, 1200);
        } else {
            // start polling for e-wallet/QR-based payments
            pollTransactionStatus(data.tx_id);
        }
    })
    .catch(err => {
        console.error('createTransaction error', err);
        showAlert('Gagal membuat transaksi', 'error');
    });
}

function pollTransactionStatus(tx_id, attempts = 0) {
    if (attempts > 30) return showAlert('Waktu tunggu pembayaran habis', 'error');
    fetch(`http://localhost:3000/transaction-status/${tx_id}`)
    .then(res => res.json())
    .then(data => {
        if (data.status === 'PAID' || data.status === 'SUCCESS') {
            showAlert('Pembayaran berhasil! Anda akan diarahkan untuk membuat akun.', 'success');
            // clear last tx
            localStorage.removeItem('lastTx');
            // redirect to register after short delay
            setTimeout(() => window.location.href = 'register.html', 1500);
        } else if (data.status === 'PENDING') {
            // poll again in 3s
            setTimeout(() => pollTransactionStatus(tx_id, attempts + 1), 3000);
        } else {
            showAlert('Status pembayaran: ' + data.status, 'info');
        }
    })
    .catch(err => {
        console.error('poll status error', err);
        setTimeout(() => pollTransactionStatus(tx_id, attempts + 1), 3000);
    });
}

// Utility Functions
function validateField(event) {
    const field = event.target;
    const fieldName = field.name;
    const value = field.value.trim();
    
    clearError(event);
    
    // Field-specific validation
    switch(fieldName) {
        case 'fullName':
            if (value.length < 2) {
                showFieldError(fieldName + 'Error', 'Full name must be at least 2 characters long');
            }
            break;
        case 'email':
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                showFieldError(fieldName + 'Error', 'Please enter a valid email address');
            }
            break;
        case 'phone':
            if (value.replace(/\D/g, '').length < 10) {
                showFieldError(fieldName + 'Error', 'Please enter a valid phone number');
            }
            break;
        case 'password':
            if (value.length < 6) {
                showFieldError(fieldName + 'Error', 'Password must be at least 6 characters long');
            }
            break;
    }
}

function clearError(event) {
    const field = event.target;
    const errorEl = document.getElementById(field.name + 'Error');
    if (errorEl) {
        errorEl.textContent = '';
    }
}

function clearAllErrors() {
    const errorElements = document.querySelectorAll('.error-message');
    errorElements.forEach(el => el.textContent = '');
}

function showFieldError(errorElementId, message) {
    const errorEl = document.getElementById(errorElementId);
    if (errorEl) {
        errorEl.textContent = message;
    }
}

function showAlert(message, type = 'info') {
    // Create alert element
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.style.cssText = `
        position: fixed;
        top: 90px;
        right: 20px;
        background: ${getAlertColor(type)};
        color: white;
        padding: 15px 20px;
        border-radius: 10px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        z-index: 10000;
        font-weight: 500;
        max-width: 400px;
        animation: slideInRight 0.3s ease;
        border-left: 4px solid ${getAlertBorderColor(type)};
    `;
    
    // Add animation keyframes if not exists
    if (!document.querySelector('#alertAnimations')) {
        const style = document.createElement('style');
        style.id = 'alertAnimations';
        style.textContent = `
            @keyframes slideInRight {
                from { transform: translateX(400px); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOutRight {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(400px); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }
    
    alertDiv.textContent = message;
    document.body.appendChild(alertDiv);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        alertDiv.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.parentNode.removeChild(alertDiv);
            }
        }, 300);
    }, 4000);
}

function getAlertColor(type) {
    const colors = {
        success: 'linear-gradient(135deg, #2ecc71, #27ae60)',
        error: 'linear-gradient(135deg, #e74c3c, #c0392b)',
        warning: 'linear-gradient(135deg, #f39c12, #e67e22)',
        info: 'linear-gradient(135deg, #3498db, #2980b9)'
    };
    return colors[type] || colors.info;
}

function getAlertBorderColor(type) {
    const colors = {
        success: '#27ae60',
        error: '#c0392b',
        warning: '#e67e22',
        info: '#2980b9'
    };
    return colors[type] || colors.info;
}

// Smooth scrolling for anchor links
document.addEventListener('click', function(e) {
    if (e.target.matches('a[href^="#"]')) {
        e.preventDefault();
        const target = document.querySelector(e.target.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    }
});

// Add scroll effects for navbar
window.addEventListener('scroll', function() {
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        if (window.scrollY > 100) {
            navbar.style.background = 'rgba(15, 15, 15, 0.98)';
            navbar.style.backdropFilter = 'blur(20px)';
        } else {
            navbar.style.background = 'rgba(15, 15, 15, 0.95)';
            navbar.style.backdropFilter = 'blur(20px)';
        }
    }
});

// Pre-fill selected service in registration form
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('register.html')) {
        const selectedServiceStr = localStorage.getItem('selectedService');
        if (selectedServiceStr) {
            const selectedService = JSON.parse(selectedServiceStr);
            const packageSelect = document.getElementById('package');
            if (packageSelect) {
                // Find and select the matching option
                const options = packageSelect.querySelectorAll('option');
                options.forEach(option => {
                    if (option.value === selectedService.name) {
                        option.selected = true;
                    }
                });
            }
            // Clear the selected service from localStorage after use
            localStorage.removeItem('selectedService');
        }
    }
});

// =====================================================
// FUNGSI UNTUK MENGATUR KELAS MENDATANG (GABUNG / PESAN)
// =====================================================
function initUpcomingClasses() {
    // Ambil semua tombol "Gabung" dan "Pesan"
    const classButtons = document.querySelectorAll('.class-item .class-action');
    if (!classButtons || classButtons.length === 0) return;

    // Tambahkan event click ke setiap tombol
    classButtons.forEach(button => {
        // Jika listener sudah terpasang, lewati (mencegah double attach)
        if (button.dataset.listenerAttached === '1') return;
        button.dataset.listenerAttached = '1';

        button.addEventListener('click', function () {
            // Jika sedang mengirim, hentikan (mencegah duplicate request)
            if (this.dataset.sending === '1' || this.disabled) return;
            // Tandai sedang mengirim dan non-aktifkan tombol segera
            this.dataset.sending = '1';
            this.disabled = true;
            // Ambil elemen class-item terdekat
            const classItem = this.closest('.class-item');

            // Ambil data dari dalam elemen
            const className = classItem.querySelector('.class-name').textContent;
            const instructor = classItem.querySelector('.class-instructor').textContent.replace('dengan ', '');
            const time = classItem.querySelector('.time').textContent;
            const date = classItem.querySelector('.date').textContent;

            // Pastikan user sudah login
            if (!currentUser || !currentUser.email) {
                showAlert('Silakan login terlebih dahulu!', 'warning');
                // reset flag jika tidak login
                this.dataset.sending = '0';
                this.disabled = false;
                return;
            }

            // Kirim data kelas ke server untuk disimpan di database
            fetch('http://localhost:3000/kelas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: currentUser.email,
                    nama_kelas: className,
                    instruktur: instructor,
                    waktu_kelas: time,
                    tanggal_kelas: date
                })
            })
            .then(res => res.json())
            .then(data => {
                // Tampilkan pesan sukses dan ubah tampilan tombol
                showAlert(data.message, 'success');
                this.textContent = 'Sudah Dipesan';
                this.disabled = true;
                this.style.opacity = '0.7';
                this.style.cursor = 'not-allowed';
            })
            .catch(err => {
                console.error(err);
                showAlert('Terjadi kesalahan saat menyimpan kelas', 'error');
                // jika error, kembalikan tombol ke status semula agar bisa coba lagi
                this.dataset.sending = '0';
                this.disabled = false;
                this.style.opacity = '';
                this.style.cursor = '';
            });
        });
    });
}

// NOTE: initUpcomingClasses is started later together with other dashboard inits.

// =====================================================
// FITUR: TINGKATKAN & PERPANJANG PAKET
// =====================================================

function initMembershipActions() {
    const upgradeBtn = document.getElementById('upgradePackage'); // Tombol Tingkatkan Paket
    const renewBtn = document.getElementById('renewPackage');     // Tombol Perpanjang Paket

    currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser || !currentUser.email) {
        console.warn('User belum login, tidak bisa ubah paket');
        return;
    }

    // ================== Tombol Tingkatkan Paket ==================
    if (upgradeBtn) {
        upgradeBtn.addEventListener('click', async () => {
            const newPackage = prompt('Masukkan nama paket baru (contoh: Premium, Fitness Training, Yoga Plan):');
            if (!newPackage) {
                showAlert('Nama paket tidak boleh kosong!', 'warning');
                return;
            }

            try {
                const res = await fetch('http://localhost:3000/update-paket', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: currentUser.email,
                        paket_baru: newPackage
                    })
                });

                const data = await res.json();
                if (res.ok) {
                    showAlert('Paket berhasil diperbarui menjadi ' + newPackage, 'success');
                    document.getElementById('currentPlan').textContent = newPackage;

                    // Update data di localStorage
                    currentUser.package = newPackage;
                    localStorage.setItem('currentUser', JSON.stringify(currentUser));
                } else {
                    showAlert(data.message || 'Gagal memperbarui paket', 'error');
                }
            } catch (err) {
                console.error('Error saat update paket:', err);
                showAlert('Gagal terhubung ke server!', 'error');
            }
        });
    }

    // ================== Tombol Perpanjang Paket ==================
    if (renewBtn) {
        renewBtn.addEventListener('click', async () => {
            try {
                const res = await fetch('http://localhost:3000/perpanjang-paket', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: currentUser.email
                    })
                });

                const data = await res.json();
                if (res.ok) {
                    showAlert('Paket berhasil diperpanjang hingga tahun depan 🎉', 'success');
                } else {
                    showAlert(data.message || 'Gagal memperpanjang paket', 'error');
                }
            } catch (err) {
                console.error('Error saat perpanjang paket:', err);
                showAlert('Gagal terhubung ke server!', 'error');
            }
        });
    }
}

// Jalankan otomatis saat dashboard terbuka
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('dashboard.html')) {
        setTimeout(() => {
            initUpcomingClasses();   // fungsi lama kamu
            initMembershipActions(); // fungsi baru ini
            initAdminQuickLogin();   // init admin quick login button
        }, 500);
    }
});
