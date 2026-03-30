let bookings = JSON.parse(localStorage.getItem('homestay_final_v29')) || [];
let users = JSON.parse(localStorage.getItem('homestay_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('homestay_current_user')) || null;
const roomsCount = 10;
let weeklyOffset = 0;
let sourceChart = null;

function getTodayStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * 1. KHỞI TẠO
 */
function init() {
    if (currentUser) {
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        document.getElementById('user-display').innerText = `Chủ nhà: ${currentUser.name}`;
        renderRooms();
    }
    const rSelect = document.getElementById('bk-room-id');
    if (rSelect) {
        rSelect.innerHTML = "";
        for (let i = 1; i <= roomsCount; i++) rSelect.innerHTML += `<option value="R${i}">Phòng R${i}</option>`;
    }
}

/**
 * 2. SƠ ĐỒ PHÒNG (LOGIC 12H/14H)
 */
function renderRooms() {
    const gOcc = document.getElementById('grid-occupied'), gOut = document.getElementById('grid-checkout'), gIn = document.getElementById('grid-checkin');
    gOcc.innerHTML = ''; gOut.innerHTML = ''; gIn.innerHTML = '';
    const todayStr = getTodayStr(), currentHour = new Date().getHours();

    for(let i=1; i<=roomsCount; i++) {
        const rid = `R${i}`;
        const active = bookings.find(b => rid === b.roomId && (todayStr >= b.checkIn && todayStr < b.checkOut));
        const checkOutToday = bookings.find(b => rid === b.roomId && b.checkOut === todayStr && currentHour < 12);
        const checkInToday = bookings.find(b => rid === b.roomId && b.checkIn === todayStr && currentHour < 14);

        if (active) gOcc.innerHTML += createCard(rid, active.name, 'border-red-500');
        if (checkOutToday) gOut.innerHTML += createCard(rid, checkOutToday.name, 'border-orange-500');
        if (checkInToday) gIn.innerHTML += createCard(rid, checkInToday.name, 'border-emerald-500');
    }
}

/**
 * 3. LỊCH 7 NGÀY (THÊM SĐT VÀO DƯỚI TÊN)
 */
function renderWeeklyGrid() {
    const table = document.getElementById('table-weekly-grid'), range = document.getElementById('weekly-grid-range');
    table.innerHTML = '';
    let mon = getMonday(new Date()); mon.setDate(mon.getDate() + (weeklyOffset * 7));
    const dates = []; const header = document.createElement('tr'); header.innerHTML = '<th>Phòng</th>';
    for (let i = 0; i < 7; i++) {
        let dObj = new Date(mon); dObj.setDate(mon.getDate() + i);
        const dStr = `${dObj.getFullYear()}-${String(dObj.getMonth()+1).padStart(2,'0')}-${String(dObj.getDate()).padStart(2,'0')}`;
        dates.push(dStr);
        header.innerHTML += `<th>${dObj.toLocaleDateString('vi-VN', {weekday: 'short', day: '2-digit'})}</th>`;
    }
    table.appendChild(header);
    range.innerText = `${dates[0]} - ${dates[6]}`;

    for (let r = 1; r <= roomsCount; r++) {
        const rid = `R${r}`, row = document.createElement('tr'); row.innerHTML = `<td class="font-black text-indigo-700">${rid}</td>`;
        dates.forEach(dt => {
            const b = bookings.find(bk => bk.roomId === rid && (dt >= bk.checkIn && dt < bk.checkOut));
            if(b) {
                // Hiển thị tên và SĐT ở dưới
                row.innerHTML += `<td class="cell-booked">
                    <div class="font-bold">${b.name}</div>
                    <div class="text-[9px] opacity-70">${b.phone || ''}</div>
                </td>`;
            } else {
                row.innerHTML += `<td>-</td>`;
            }
        });
        table.appendChild(row);
    }
}

/**
 * 4. BÁO CÁO DOANH THU & BIỂU ĐỒ NGUỒN KHÁCH
 */
function renderReports() {
    renderWeeklyGrid();
    const now = new Date(), curMonth = now.toISOString().substring(0, 7);
    let rev = 0, soldNights = 0, bCount = 0;
    let sourceStats = { 'Facebook': 0, 'Zalo': 0, 'Booking.com': 0, 'Khách quen': 0 };

    bookings.forEach(b => {
        if (b.checkIn.startsWith(curMonth)) {
            rev += b.totalPrice;
            bCount++;
            sourceStats[b.source] = (sourceStats[b.source] || 0) + 1;
            const nights = Math.max(1, Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000));
            soldNights += nights;
        }
    });

    // KPI UI
    document.getElementById('stat-revenue').innerText = rev.toLocaleString() + 'đ';
    document.getElementById('stat-occupancy').innerText = Math.round((soldNights / (30 * roomsCount)) * 100) + "%";
    document.getElementById('stat-booking-count').innerText = bCount;

    // Chi tiết Table S4
    const body = document.getElementById('rpt-detail-body'); body.innerHTML = "";
    bookings.filter(b => b.checkIn.startsWith(curMonth)).forEach(b => {
        const n = Math.max(1, Math.ceil((new Date(b.checkOut) - new Date(b.checkIn)) / 86400000));
        body.innerHTML += `<tr><td class="p-5 font-black">${b.name}</td><td>${b.phone}</td><td class="text-center font-bold">${b.roomId}</td><td class="text-center">${b.checkIn}</td><td class="text-center">${b.checkOut}</td><td class="text-center">${n}</td><td class="text-right p-5 font-black">${b.totalPrice.toLocaleString()}đ</td></tr>`;
    });

    updateChart(sourceStats, bCount);
}

/**
 * 5. VẼ BIỂU ĐỒ SOURCE CHART
 */
function updateChart(stats, total) {
    const ctx = document.getElementById('sourceChart').getContext('2d');
    const labels = Object.keys(stats);
    const data = Object.values(stats);
    const labelContainer = document.getElementById('sourceLabels');
    labelContainer.innerHTML = "";

    if (sourceChart) sourceChart.destroy();

    sourceChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#4338ca', '#10b981', '#f59e0b', '#ef4444'],
                borderWidth: 0
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            cutout: '70%'
        }
    });

    labels.forEach((label, i) => {
        const percent = total > 0 ? Math.round((data[i] / total) * 100) : 0;
        labelContainer.innerHTML += `
            <div class="text-[10px] flex items-center gap-1">
                <span class="w-2 h-2 rounded-full" style="background:${sourceChart.data.datasets[0].backgroundColor[i]}"></span>
                <span class="font-bold">${percent}%</span> <span class="text-slate-400">${label}</span>
            </div>`;
    });
}

/**
 * UTILS (CHỐNG TRÙNG & NGÀY QUÁ KHỨ)
 */
function addBooking() {
    const name = document.getElementById('bk-name').value.trim(), cin = document.getElementById('bk-in').value, cout = document.getElementById('bk-out').value, rid = document.getElementById('bk-room-id').value, phone = document.getElementById('bk-phone').value.trim();
    const todayStr = getTodayStr();
    if (!name || !cin || !cout) return showToast("Nhập đủ tên và ngày!", "error");
    if (cin < todayStr) return showToast("Không đặt được ngày quá khứ!", "error");
    if (cin >= cout) return showToast("Ngày trả không hợp lệ!", "error");
    if (bookings.some(b => b.roomId === rid && (cin < b.checkOut && cout > b.checkIn))) return showToast("Trùng lịch!", "error");

    let p = parseInt(document.getElementById('bk-price').value) || 0;
    if(!p) { let c = new Date(cin); while(c < new Date(cout)) { p += (c.getDay()===5||c.getDay()===6)?1500000:1200000; c.setDate(c.getDate()+1); } }
    
    bookings.push({ name, phone, roomId: rid, checkIn: cin, checkOut: cout, source: document.getElementById('bk-source').value, totalPrice: p, id: Date.now() });
    localStorage.setItem('homestay_final_v29', JSON.stringify(bookings));
    showToast(`Đã lưu booking khách ${name}!`); switchTab('rooms');
}

function switchTab(t) {
    document.querySelectorAll('main > section').forEach(s => s.classList.add('hidden'));
    document.getElementById(`sec-${t}`).classList.remove('hidden');
    document.querySelectorAll('nav button').forEach(b => b.classList.remove('tab-active'));
    document.getElementById(`btn-${t}`).classList.add('tab-active');
    if(t === 'rooms') renderRooms(); if(t === 'reports') renderReports();
}
function moveWeeklyGrid(d) { weeklyOffset += d; renderWeeklyGrid(); }
function createCard(r, n, c) { return `<div class="room-card ${c} p-5 shadow-lg animate-fade-in"><span class="text-xl font-black text-slate-400">${r}</span><p class="font-black truncate mt-3 text-indigo-800">${n}</p></div>`; }
function getMonday(d) { d = new Date(d); let day = d.getDay(); return new Date(d.setDate(d.getDate() - day + (day === 0 ? -6 : 1))); }
function showToast(m, t='success') { const c = document.getElementById('toast-container'), toast = document.createElement('div'); toast.className = `p-4 rounded-xl text-white shadow-2xl font-bold bg-${t==='success'?'emerald':'rose'}-500`; toast.innerText = m; c.appendChild(toast); setTimeout(() => toast.remove(), 4000); }
function logout() { localStorage.removeItem('homestay_current_user'); location.reload(); }
function handleAuth() {
    const phone = document.getElementById('auth-phone').value.trim();
    if (!phone) return showToast("Nhập SĐT!", "error");
    if (!document.getElementById('register-fields').classList.contains('hidden')) {
        const name = document.getElementById('auth-name').value.trim();
        users.push({ phone, name }); localStorage.setItem('homestay_users', JSON.stringify(users));
        showToast("Đã đăng ký!"); toggleAuthMode();
    } else {
        const user = users.find(u => u.phone === phone);
        if (user) { currentUser = user; localStorage.setItem('homestay_current_user', JSON.stringify(user)); init(); }
        else showToast("SĐT chưa đăng ký!", "error");
    }
}
function toggleAuthMode() { document.getElementById('register-fields').classList.toggle('hidden'); }
function exportToExcel() { const wb = XLSX.utils.table_to_book(document.getElementById('table-detail-export')); XLSX.writeFile(wb, `Homestay_Export.xlsx`); }

init();