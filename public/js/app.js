const $ = (selector) => document.querySelector(selector);
const toast = (message) => { const el = $('#toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2800); };
async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed.');
  return data;
}
const formData = (form) => Object.fromEntries(new FormData(form).entries());
const escapeHTML = (value='') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
$('#year').textContent = new Date().getFullYear();
$('#menuToggle').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
document.querySelectorAll('#mainNav a').forEach(a => a.addEventListener('click', () => $('#mainNav').classList.remove('open')));
$('#navLogin').addEventListener('click', () => document.querySelector('#account').scrollIntoView({behavior:'smooth'}));
$('#showRegister').addEventListener('click', () => {
  document.body.classList.remove('login-first');
  document.body.classList.add('registration-first');
});
$('#logoutBtn').addEventListener('click', async () => { try { await api('/api/auth/logout', { method:'POST' }); await loadSession(); toast('You have logged out.'); } catch(e) { toast(e.message); } });


$('#registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const form = e.currentTarget;
    const message = $('#registerMessage');

    message.textContent = 'Creating your account...';
    const data = formData(form);


    try {
        const result = await api('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify(data)
        });

        message.textContent = 'Registration successful! Please log in.';
        document.body.classList.remove('registration-first');
document.body.classList.add('login-first');

form.reset();

form.parentElement.classList.add('hidden');

document.querySelector('#loginForm').parentElement.classList.remove('hidden');
document.querySelector('#loginForm').scrollIntoView({ behavior: 'smooth' });

    } catch (err) {
        message.textContent = err.message;
    }
});


$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const form = e.currentTarget;
  const message = $('#loginMessage');

  try {
    const result = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(formData(form))
    });

    message.textContent = result.message;
    form.reset();

    await loadSession();
    toast(result.message);
  } catch (err) {
    message.textContent = err.message;
  }
});

$('#searchForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const box = $('#donorResults'); box.innerHTML = '<p class="muted">Searching…</p>';
  const params = new URLSearchParams(); if ($('#searchGroup').value) params.set('blood_group',$('#searchGroup').value); if ($('#searchCity').value.trim()) params.set('city',$('#searchCity').value.trim());
  try { const { donors } = await api('/api/donors?' + params.toString());
    if (!donors.length) { box.innerHTML = '<p class="muted">No available donors matched your search.</p>'; return; }
    box.innerHTML = donors.map(d => `<article class="donor-card"><h3>${escapeHTML(d.name)} <span class="blood-tag">${escapeHTML(d.blood_group)}</span></h3><p>📍 ${escapeHTML(d.city)}</p><p>Phone: <a href="tel:${escapeHTML(d.phone)}">${escapeHTML(d.phone)}</a></p></article>`).join('');
  } catch(err) { box.textContent = err.message; }
});
$('#requestForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const message = $('#requestMessage');
  try { const data = formData(e.currentTarget); data.units = Number(data.units); const result = await api('/api/requests', { method:'POST', body:JSON.stringify(data) }); message.textContent = result.message; e.currentTarget.reset(); await loadMyRequests(); toast(result.message); }
  catch(err) { message.textContent = err.message; }
});
async function loadMyRequests() {
  try { const {requests} = await api('/api/requests/mine');
    $('#myRequests').innerHTML = requests.length ? `<div class="table-wrap"><table><thead><tr><th>Patient</th><th>Group</th><th>Hospital</th><th>Status</th></tr></thead><tbody>${requests.map(r=>`<tr><td>${escapeHTML(r.patient_name)}</td><td>${escapeHTML(r.blood_group)}</td><td>${escapeHTML(r.hospital)}</td><td>${escapeHTML(r.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">You have not submitted any requests.</p>';
  } catch { $('#myRequests').innerHTML = '<p class="muted">Log in to view your requests.</p>'; }
}
async function loadAdmin() {
  $('#adminPanel').classList.remove('hidden');
  try {
    const [summary, requestData, donorData] = await Promise.all([api('/api/admin/summary'),api('/api/requests/admin/all'),api('/api/admin/donors')]);
    $('#adminSummary').innerHTML = [['Donors',summary.donors],['Available',summary.availableDonors],['Requests',summary.requests],['Pending',summary.pendingRequests]].map(([label,value])=>`<div class="summary-box"><strong>${value}</strong><span>${label}</span></div>`).join('');
    $('#adminRequests').innerHTML = requestData.requests.length ? `<div class="table-wrap"><table><thead><tr><th>Patient</th><th>Group</th><th>City</th><th>Status</th><th>Update</th></tr></thead><tbody>${requestData.requests.map(r=>`<tr><td>${escapeHTML(r.patient_name)}</td><td>${escapeHTML(r.blood_group)}</td><td>${escapeHTML(r.city)}</td><td>${escapeHTML(r.status)}</td><td><select class="status-select" data-request-id="${r.id}"><option ${r.status==='Pending'?'selected':''}>Pending</option><option ${r.status==='In Progress'?'selected':''}>In Progress</option><option ${r.status==='Fulfilled'?'selected':''}>Fulfilled</option><option ${r.status==='Cancelled'?'selected':''}>Cancelled</option></select></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No requests yet.</p>';
    $('#adminDonors').innerHTML = donorData.donors.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Group</th><th>City</th><th>Phone</th><th>Available</th></tr></thead><tbody>${donorData.donors.map(d=>`<tr><td>${escapeHTML(d.name)}</td><td>${escapeHTML(d.blood_group)}</td><td>${escapeHTML(d.city)}</td><td>${escapeHTML(d.phone)}</td><td>${d.available?'Yes':'No'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No donors registered.</p>';
    document.querySelectorAll('[data-request-id]').forEach(select => select.addEventListener('change', async () => { try { await api(`/api/requests/admin/${select.dataset.requestId}/status`,{method:'PATCH',body:JSON.stringify({status:select.value})}); toast('Request status updated.'); } catch(err) { toast(err.message); } }));
  } catch(err) { toast(err.message); }
}


async function loadSession() {
  try {
    const { user } = await api('/api/auth/me');

    if (user) {
      document.body.classList.remove('login-first');
document.body.classList.remove('registration-first');

      $('#navLogin').classList.add('hidden');
      $('#logoutBtn').classList.remove('hidden');
      $('#accountIntro').textContent = `Signed in as ${user.name} (${user.role}).`;
      $('#loginForm').parentElement.classList.add('hidden');

      await loadMyRequests();

      if (user.role === 'admin') {
        await loadAdmin();
      }
    } else {
      document.body.classList.remove('registration-first');
document.body.classList.add('login-first');

      $('#navLogin').classList.remove('hidden');
      $('#logoutBtn').classList.add('hidden');
      $('#accountIntro').textContent = 'Log in to view your account and requests.';
      $('#loginForm').parentElement.classList.remove('hidden');
      $('#adminPanel').classList.add('hidden');
      $('#myRequests').innerHTML = '<p class="muted">Log in to view your requests.</p>';
    }
  } catch (err) {
    console.error(err);
  }
}
loadSession();