// app.js - Blood Bank Management System (multi-file version with added features)
// Features: register/edit/delete donors, adjust inventory, admin login (client-side), export/import, validation, recent requests.

// --- Storage keys
const DONORS_KEY = 'bb_donors_v1';
const REQUESTS_KEY = 'bb_requests_v1';
const ADMIN_KEY = 'bb_admin_logged_in_v1';

// --- App state
let donors = JSON.parse(localStorage.getItem(DONORS_KEY) || '[]');
let requests = JSON.parse(localStorage.getItem(REQUESTS_KEY) || '[]');
let adminLogged = localStorage.getItem(ADMIN_KEY) === 'true';

const BLOOD_GROUPS = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

// --- Helpers
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
function saveAll(){ localStorage.setItem(DONORS_KEY, JSON.stringify(donors)); localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests)); localStorage.setItem(ADMIN_KEY, adminLogged ? 'true' : 'false'); }

// --- Init
document.addEventListener('DOMContentLoaded', () => {
  // nav links
  $$('.navlink').forEach(btn => btn.addEventListener('click', (e)=> {
    $$('.navlink').forEach(n=>n.classList.remove('active'));
    e.currentTarget.classList.add('active');
    showView(e.currentTarget.dataset.target);
  }));
  // buttons
  $('#donorForm').addEventListener('submit', onAddDonor);
  $('#requestForm').addEventListener('submit', onRequest);
  $('#searchBtn').addEventListener('click', onSearch);
  $('#exportBtn').addEventListener('click', onExport);
  $('#importBtn').addEventListener('click', ()=>$('#importInput').click());
  $('#importInput').addEventListener('change', onImportFile);
  $('#loginBtn').addEventListener('click', openLogin);
  $('#modalLogin').addEventListener('click', performLogin);
  $('#modalClose').addEventListener('click', closeLogin);
  $('#clearAll').addEventListener('click', clearAllData);

  // initial render
  renderDonors(); renderInventory(); renderRequests(); renderStats();
  setAdminUI(adminLogged);
  showView('donor');
});

// --- Views
function showView(id){
  $$('.view').forEach(v => v.style.display = 'none');
  const el = document.getElementById(id);
  if(el) el.style.display = 'block';
}

// --- Donor CRUD
function onAddDonor(e){
  e.preventDefault();
  const name = $('#donorName').value.trim();
  const age = parseInt($('#donorAge').value,10);
  const blood = $('#donorBlood').value;
  const mobile = $('#donorMobile').value.trim();
  const units = parseInt($('#donorUnits').value,10) || 1;
  const note = $('#donorNote').value.trim();

  if(!name || !age || !mobile || !blood){ alert('Please fill all required fields.'); return; }
  if(age < 18 || age > 65){ alert('Donor age must be between 18 and 65.'); return; }

  const donor = { id: uid(), name, age, blood, mobile, units, note, created: Date.now() };
  donors.unshift(donor);
  saveAll();
  renderDonors(); renderInventory(); renderStats();
  $('#donorForm').reset();
  alert('Donor registered successfully.');
}

function renderDonors(){
  const tbody = document.querySelector('#donorTable tbody');
  tbody.innerHTML = '';
  donors.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(d.name)}</td>
                    <td>${escapeHtml(d.age)}</td>
                    <td>${escapeHtml(d.blood)}</td>
                    <td>${escapeHtml(d.units)}</td>
                    <td>${escapeHtml(d.mobile)}</td>
                    <td>${escapeHtml(d.note||'')}</td>
                    <td>
                      <button class="btn ghost small" data-action="edit" data-id="${d.id}">Edit</button>
                      <button class="btn ghost small" data-action="delete" data-id="${d.id}">Delete</button>
                    </td>`;
    tbody.appendChild(tr);
  });
  // attach actions
  tbody.querySelectorAll('button[data-action]').forEach(btn => {
    const id = btn.dataset.id;
    btn.addEventListener('click', (e)=>{
      const action = e.currentTarget.dataset.action;
      if(action === 'edit') editDonor(id);
      if(action === 'delete') deleteDonor(id);
    });
  });
}

function editDonor(id){
  const d = donors.find(x=>x.id===id);
  if(!d) return alert('Donor not found');
  // prefill form and switch to donor view
  showView('donor');
  $('.navlink[data-target="donor"]').classList.add('active');
  $('#donorName').value = d.name;
  $('#donorAge').value = d.age;
  $('#donorBlood').value = d.blood;
  $('#donorMobile').value = d.mobile;
  $('#donorUnits').value = d.units;
  $('#donorNote').value = d.note || '';
  // change add button to update
  const addBtn = $('#addDonorBtn');
  addBtn.textContent = 'Update Donor';
  addBtn.removeEventListener('click', onAddDonor);
  // we'll repurpose form submit handler to perform update
  $('#donorForm').onsubmit = function(e){
    e.preventDefault();
    d.name = $('#donorName').value.trim();
    d.age = parseInt($('#donorAge').value,10);
    d.blood = $('#donorBlood').value;
    d.mobile = $('#donorMobile').value.trim();
    d.units = parseInt($('#donorUnits').value,10) || 1;
    d.note = $('#donorNote').value.trim();
    saveAll();
    renderDonors(); renderInventory(); renderStats();
    $('#donorForm').reset();
    addBtn.textContent = 'Register Donor';
    // restore submit handler
    $('#donorForm').onsubmit = onAddDonor;
    alert('Donor updated.');
  };
}

function deleteDonor(id){
  if(!confirm('Delete this donor?')) return;
  donors = donors.filter(d=>d.id!==id);
  saveAll();
  renderDonors(); renderInventory(); renderStats();
}

// --- Inventory
function computeInventory(){
  const inv = {};
  BLOOD_GROUPS.forEach(g => inv[g]=0);
  donors.forEach(d => {
    if(inv.hasOwnProperty(d.blood)) inv[d.blood] += (parseInt(d.units,10) || 0);
  });
  return inv;
}

function renderInventory(){
  const inv = computeInventory();
  const tbody = document.querySelector('#inventoryTable tbody');
  tbody.innerHTML = '';
  BLOOD_GROUPS.forEach(g => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${g}</td>
                    <td>${inv[g]}</td>
                    <td>
                      <input type="number" min="0" value="0" data-group="${g}" style="width:80px;padding:6px;border-radius:6px;border:1px solid #ddd">
                      <button class="btn ghost small" data-adjust="${g}">Apply</button>
                    </td>`;
    tbody.appendChild(tr);
  });
  // attach adjust handlers
  tbody.querySelectorAll('button[data-adjust]').forEach(btn=>{
    btn.addEventListener('click', (e)=>{
      const g = e.currentTarget.dataset.adjust;
      const input = tbody.querySelector(`input[data-group="${g}"]`);
      let delta = parseInt(input.value,10) || 0;
      // choose to add delta units by creating a synthetic donor entry (admin only)
      if(!adminLogged){ alert('Admin only: please login to adjust units.'); return; }
      if(delta === 0) return alert('Enter units to add (positive integer).');
      const donor = { id: uid(), name: 'Inventory Adjustment', age: 0, blood: g, mobile: '-', units: delta, note: 'adjusted by admin', created: Date.now() };
      donors.unshift(donor);
      saveAll(); renderDonors(); renderInventory(); renderStats();
      alert('Inventory adjusted.');
    });
  });
}

// --- Requests
function onRequest(e){
  e.preventDefault();
  const patient = $('#reqPatient').value.trim();
  const blood = $('#reqBlood').value;
  const units = parseInt($('#reqUnits').value,10) || 0;
  if(!patient || !blood || units<=0) return alert('Please fill request details.');
  const inv = computeInventory();
  if(inv[blood] >= units){
    // consume units by removing from donors FIFO (simple approach)
    let need = units;
    for(let i=donors.length-1;i>=0 && need>0;i--){ // iterate oldest donors last -> consume earliest entries (FIFO)
      const d = donors[i];
      if(d.blood !== blood) continue;
      const take = Math.min(need, d.units);
      d.units -= take;
      need -= take;
      if(d.units === 0){ donors.splice(i,1); } // remove donor record if no units left
    }
    const req = { id: uid(), patient, blood, units, date: Date.now() };
    requests.unshift(req);
    saveAll(); renderDonors(); renderInventory(); renderRequests(); renderStats();
    $('#requestForm').reset();
    alert('Request fulfilled and inventory updated.');
  } else {
    alert('Insufficient units for the requested blood group.');
  }
}

function renderRequests(){
  const tbody = document.querySelector('#requestsTable tbody');
  tbody.innerHTML = '';
  requests.slice(0,20).forEach(r=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(r.patient)}</td><td>${r.blood}</td><td>${r.units}</td><td>${new Date(r.date).toLocaleString()}</td>`;
    tbody.appendChild(tr);
  });
}

// --- Search
function onSearch(e){
  e.preventDefault();
  const blood = $('#searchBlood').value;
  const nameq = $('#searchName').value.trim().toLowerCase();
  const tbody = document.querySelector('#searchTable tbody');
  tbody.innerHTML = '';
  donors.filter(d=>{
    if(blood && d.blood !== blood) return false;
    if(nameq && !d.name.toLowerCase().includes(nameq)) return false;
    return true;
  }).forEach(d=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(d.name)}</td><td>${d.blood}</td><td>${d.units}</td><td>${escapeHtml(d.mobile)}</td>`;
    tbody.appendChild(tr);
  });
}

// --- Export / Import
function onExport(){
  const payload = { donors, requests, exportedAt: Date.now() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='bloodbank_export.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function onImportFile(e){
  const f = e.target.files[0];
  if(!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const obj = JSON.parse(reader.result);
      if(Array.isArray(obj.donors)) donors = obj.donors;
      if(Array.isArray(obj.requests)) requests = obj.requests;
      saveAll(); renderDonors(); renderInventory(); renderRequests(); renderStats();
      alert('Import successful.');
    }catch(err){ alert('Invalid JSON file.'); }
  };
  reader.readAsText(f);
  e.target.value = '';
}

// --- Admin login (client-side demo)
function openLogin(){ $('#modal').setAttribute('aria-hidden','false'); $('#adminPass').value=''; $('#adminPass').focus(); }
function closeLogin(){ $('#modal').setAttribute('aria-hidden','true'); }
function performLogin(){
  const pass = $('#adminPass').value;
  if(pass === 'admin123'){ adminLogged = true; saveAll(); setAdminUI(true); closeLogin(); alert('Admin logged in.'); }
  else { alert('Incorrect password.'); }
}
function setAdminUI(flag){
  adminLogged = !!flag;
  if(adminLogged) document.getElementById('adminPanel').style.display = 'block';
  else document.getElementById('adminPanel').style.display = 'none';
}

// --- Admin actions
function clearAllData(){
  if(!adminLogged) return alert('Admin only.');
  if(!confirm('Clear ALL donors and request history? This cannot be undone.')) return;
  donors = []; requests = []; saveAll(); renderDonors(); renderRequests(); renderInventory(); renderStats();
  alert('All data cleared.');
}

// --- Stats
function renderStats(){
  const total = donors.length;
  const inv = computeInventory();
  const units = Object.values(inv).reduce((a,b)=>a+b,0);
  $('#statTotal').textContent = total;
  $('#statUnits').textContent = units;
}

// --- Utilities
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
