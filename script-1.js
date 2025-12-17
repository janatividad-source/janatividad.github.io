// --- GLOBAL DATA STORAGE (INITIALLY EMPTY) ---
let customers = []; 
let readings = [];
let leaks = [];
let bills = [];
let audit = [];
let pendingPaymentIndex = null; // Stores index for payment confirmation

// --- INIT ---
window.onload = () => {
    document.getElementById('current-date').innerText = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    refreshCustomerDropdown();
};

// --- AUTHENTICATION ---
function handleLogin(e) {
    e.preventDefault();
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;
    
    if (u === 'admin' && p === 'admin123') {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        notify("Welcome back, Administrator!", "success");
        // Initialize Empty Dashboards
        renderBilling(); 
        updateDashboard();
        updateStats(); 
    } else {
        notify("Invalid Credentials. Try again.", "error");
    }
}

function handleLogout() {
    window.location.reload();
}

// --- NAVIGATION ---
function navigate(viewId, btn) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    btn.classList.add('active');
}

// --- MODULE 1: CUSTOMER REGISTRATION ---
function registerCustomer(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value;
    const id = document.getElementById('reg-id').value;
    const zone = document.getElementById('reg-zone').value;
    const prev = parseInt(document.getElementById('reg-prev').value);

    // Add to Array
    customers.push({ id, name, zone, prev });
    refreshCustomerDropdown();
    updateDashboard();
    notify(`Customer ${name} Registered!`, "success");
    logAudit("Registration", `Added customer #${id}`);
    e.target.reset();
}

function refreshCustomerDropdown() {
    const select = document.getElementById('mrs-customer');
    if (customers.length === 0) {
        select.innerHTML = '<option value="">-- Register a Customer First --</option>';
        return;
    }
    select.innerHTML = '<option value="">-- Select Customer --</option>';
    customers.forEach(c => {
        const option = document.createElement('option');
        option.value = c.id;
        option.text = `${c.id} - ${c.name} (${c.zone})`;
        select.appendChild(option);
    });
}

// --- MODULE 2: METER READING ---
function loadPrevReading() {
    const id = document.getElementById('mrs-customer').value;
    if(!id) {
        document.getElementById('mrs-prev').value = "";
        return;
    }
    const cust = customers.find(c => c.id == id);
    document.getElementById('mrs-prev').value = cust ? cust.prev : "";
}

function submitReading(e) {
    e.preventDefault();
    const id = document.getElementById('mrs-customer').value;
    if(!id) { notify("Please select a customer first.", "error"); return; }

    const cust = customers.find(c => c.id == id);
    const curr = parseInt(document.getElementById('mrs-current').value);
    const status = document.getElementById('mrs-status').value;

    if(curr < cust.prev) { notify("Reading cannot be lower than previous.", "error"); return; }

    const used = curr - cust.prev;
    let validation = used > 50 ? "⚠️ High Usage" : "Valid";

    // 1. Save Reading
    readings.unshift({ name: cust.name, used, status, validation, date: new Date().toLocaleDateString() });
    
    // 2. Update Customer's Last Reading
    cust.prev = curr; 

    // 3. Auto-generate Bill (Rate: 15 pesos per unit)
    const amount = used * 15;
    bills.unshift({
        name: cust.name,
        used: used,
        amount: amount,
        status: 'Pending',
        date: new Date().toLocaleDateString()
    });

    renderReadings();
    renderBilling(); // Auto-update billing table
    notify("Reading Submitted & Bill Generated", "success");
    logAudit("Meter Read", `Reading for #${cust.id}: ${used} m³`);
    
    e.target.reset();
    document.getElementById('mrs-prev').value = curr;

    // AUTO SCROLL TO RECENT READINGS
    const readingSection = document.getElementById('recent-readings-card');
    readingSection.scrollIntoView({ behavior: 'smooth' });
}

function renderReadings() {
    const tbody = document.getElementById('readings-table');
    if (readings.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#999;">No readings recorded yet.</td></tr>`;
        return;
    }
    tbody.innerHTML = readings.map(r => `
        <tr>
            <td>${r.name}</td>
            <td>${r.used} m³</td>
            <td><span style="color:${r.status=='Normal'?'green':'red'}">${r.status}</span></td>
            <td>${r.validation}</td>
        </tr>
    `).join('');
}

// --- MODULE 3: LEAK REPORTS (FIXED FUNCTIONALITY) ---
function submitLeak(e) {
    e.preventDefault();
    const loc = document.getElementById('lns-location').value;
    const sev = document.getElementById('lns-severity').value;
    const id = "L-" + Math.floor(1000 + Math.random() * 9000); // 4-digit ID

    leaks.unshift({ id, loc, sev, status: 'Pending' });
    
    renderLeaks();
    updateDashboard();
    notify("Leak Reported Successfully", "success");
    e.target.reset();
}

function renderLeaks() {
    const tbody = document.getElementById('leaks-table');
    if(leaks.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#999;">No leaks reported.</td></tr>`;
        return;
    }

    tbody.innerHTML = leaks.map((l, index) => {
        let badgeClass = '';
        let actionBtn = '';

        if (l.status === 'Pending') {
            badgeClass = 'pending';
            actionBtn = `<button class="btn btn-dispatch" onclick="updateLeakStatus(${index}, 'In Progress')">Dispatch</button>`;
        } else if (l.status === 'In Progress') {
            badgeClass = 'progress';
            actionBtn = `<button class="btn btn-resolve" onclick="updateLeakStatus(${index}, 'Resolved')">Resolve</button>`;
        } else {
            badgeClass = 'resolved';
            actionBtn = `<span style="color:green; font-size:0.8rem;">Completed</span>`;
        }

        return `
            <tr>
                <td><strong>${l.id}</strong></td>
                <td>${l.loc}</td>
                <td>${l.sev}</td>
                <td><span class="badge ${badgeClass}">${l.status}</span></td>
                <td>${actionBtn}</td>
            </tr>
        `;
    }).join('');
}

function updateLeakStatus(index, newStatus) {
    leaks[index].status = newStatus;
    renderLeaks();
    updateDashboard(); // Updates Active Leak count
    notify(`Ticket ${leaks[index].id} updated to ${newStatus}`, "success");
    logAudit("Maintenance", `Ticket ${leaks[index].id}: ${newStatus}`);
}

// --- MODULE 4: BILLING & PAYMENTS (CONFIRMATION MODAL FIX) ---
function renderBilling() {
    const tbody = document.getElementById('billing-table');
    if(bills.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#999;">No bills generated yet.</td></tr>`;
        return;
    }
    
    tbody.innerHTML = bills.map((b, index) => {
        let badgeClass = b.status === 'Paid' ? 'paid' : 'pending';
        let btnDisabled = b.status === 'Paid' ? 'disabled' : '';
        let btnClass = b.status === 'Paid' ? 'btn-disabled' : 'btn-pay';
        let btnText = b.status === 'Paid' ? 'Paid' : 'Pay Now';

        return `
            <tr>
                <td><strong>${b.name}</strong></td>
                <td>${b.used} m³</td>
                <td>₱ ${b.amount.toFixed(2)}</td>
                <td><span class="badge ${badgeClass}">${b.status}</span></td>
                <td>
                    <button class="btn ${btnClass}" onclick="openConfirmModal(${index})" ${btnDisabled}>${btnText}</button>
                    <button class="btn btn-print" onclick="showReceipt(${index})">View Receipt</button>
                </td>
            </tr>
        `;
    }).join('');
    updateStats();
}

// --- CUSTOM CONFIRMATION MODAL LOGIC ---
function openConfirmModal(index) {
    pendingPaymentIndex = index;
    const bill = bills[index];
    document.getElementById('confirm-message').innerHTML = `Confirm payment of <strong>₱${bill.amount.toFixed(2)}</strong> for <strong>${bill.name}</strong>?`;
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeConfirm() {
    document.getElementById('confirm-modal').classList.add('hidden');
    pendingPaymentIndex = null;
}

function processPaymentConfirmation() {
    if (pendingPaymentIndex !== null) {
        const index = pendingPaymentIndex;
        bills[index].status = 'Paid';
        
        closeConfirm(); // Close the confirmation modal
        renderBilling(); // Refresh table
        
        notify("Payment Record Saved!", "success");
        logAudit("Collection", `Payment received: ₱${bills[index].amount}`);
        
        // Auto-show receipt after payment
        setTimeout(() => showReceipt(index), 500);
    }
}

// --- RECEIPT MODAL LOGIC ---
function showReceipt(i) {
    const b = bills[i];
    const modal = document.getElementById('receipt-modal');
    const body = document.getElementById('receipt-body');
    const randomReceiptNo = "RCPT-" + Math.floor(100000 + Math.random() * 900000); 

    body.innerHTML = `
        <div class="receipt-row"><span>Receipt #:</span> <strong>${randomReceiptNo}</strong></div>
        <div class="receipt-row"><span>Date:</span> <strong>${b.date}</strong></div>
        <div class="dashed-line"></div>
        <div class="receipt-row"><span>Customer:</span> <strong>${b.name}</strong></div>
        <div class="receipt-row"><span>Account Status:</span> <strong style="color:green; font-weight:700;">${b.status.toUpperCase()}</strong></div>
        <div class="receipt-row"><span>Consumption:</span> <strong>${b.used} m³</strong></div>
        <div class="receipt-row"><span>Rate per m³:</span> <strong>₱ 15.00</strong></div>
    `;

    document.getElementById('receipt-total').innerText = "₱ " + b.amount.toFixed(2);
    modal.classList.remove('hidden');
}

function closeReceipt() {
    document.getElementById('receipt-modal').classList.add('hidden');
}

function printReceipt() {
    const btnText = document.querySelector('.receipt-footer .btn-primary');
    const originalText = btnText.innerText;
    btnText.innerText = "Printing...";
    setTimeout(() => {
        notify("Receipt sent to printer!", "success"); // Changed alert to notify
        btnText.innerText = originalText;
    }, 1000);
}

// --- UTILITIES ---
function updateStats() {
    let pending = bills.filter(b => b.status === 'Pending').reduce((a,b)=>a+b.amount,0);
    let paid = bills.filter(b => b.status === 'Paid').reduce((a,b)=>a+b.amount,0);
    
    document.getElementById('bill-pending-total').innerText = "₱ " + pending.toLocaleString(undefined, {minimumFractionDigits: 2});
    document.getElementById('bill-collected-total').innerText = "₱ " + paid.toLocaleString(undefined, {minimumFractionDigits: 2});
    document.getElementById('dash-revenue').innerText = "₱ " + paid.toLocaleString(undefined, {minimumFractionDigits: 2});
}

function updateDashboard() {
    document.getElementById('dash-customers').innerText = customers.length;
    // Count only active (non-resolved) leaks
    const activeCount = leaks.filter(l => l.status !== 'Resolved').length;
    document.getElementById('dash-active-leaks').innerText = activeCount;
}

function logAudit(role, action) {
    const table = document.getElementById('audit-table');
    const time = new Date().toLocaleTimeString('en-US', {hour:'2-digit', minute:'2-digit'});
    const row = `<tr><td>${time}</td><td>${role}</td><td>${action}</td><td><span style="color:green">● Success</span></td></tr>`;
    
    // Remove "No activities" row if present
    if (table.innerHTML.includes("No activities")) {
        table.innerHTML = row;
    } else {
        table.innerHTML = row + table.innerHTML;
    }
}

function notify(msg, type) {
    const area = document.getElementById('notification-area');
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.innerText = msg;
    area.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}