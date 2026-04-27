// ===== CHRONOS-AI: Main Application Logic (MySQL-backed) =====

const API = ''; // Same origin — Flask serves frontend
const COLORS = ['#22eafc', '#ff6b35', '#27f8a6', '#ff5555', '#ffd700', '#c084fc', '#f472b6'];
let processes = [];
let processCounter = 1;
let currentAlgo = 'fcfs';
let lastResults = null;
let currentUser = null;
let sessionId = null;
const predictor = new EWMAPredictor(0.5);

const algorithmInfo = {
  rr: {
    title: 'Luffy (Gear 5) — Round Robin',
    desc: 'His elastic nature fits the circular time-slice rotation perfectly. Each process gets an equal time quantum, just like Luffy stretches to reach everyone. The Round Robin algorithm cycles through all processes fairly, giving each a fixed CPU time slice before moving to the next.',
    icon: '🏴‍☠️',
    loaderHTML: '<div style="position:relative;width:80px;height:80px"><div style="position:absolute;inset:0;border:4px solid transparent;border-top-color:cyan;border-right-color:#27f8a6;border-radius:50%;animation:spin 1s linear infinite"></div><div style="position:absolute;inset:12px;border:4px solid transparent;border-bottom-color:#22eafc;border-radius:50%;animation:spin 0.7s linear infinite reverse"></div></div>'
  },
  mlfq: {
    title: 'Naruto (Six Paths) — Multilevel Feedback Queue',
    desc: 'His Shadow Clones represent tasks moving through different priority queues. MLFQ uses multiple queues with different priorities and time quanta. Processes that use too much CPU time are demoted to lower-priority queues.',
    icon: '🌀',
    loaderHTML: '<div style="display:flex;gap:12px;align-items:flex-end;height:60px"><div style="width:14px;height:14px;background:orange;border-radius:50%;animation:mlfqBounce 0.8s ease-in-out infinite alternate;box-shadow:0 0 10px orange"></div><div style="width:14px;height:14px;background:orange;border-radius:50%;animation:mlfqBounce 0.8s ease-in-out infinite alternate;animation-delay:0.15s;box-shadow:0 0 10px orange"></div><div style="width:18px;height:18px;background:#ff8c00;border-radius:50%;animation:mlfqBounce 0.8s ease-in-out infinite alternate;animation-delay:0.3s;box-shadow:0 0 15px orange"></div><div style="width:14px;height:14px;background:orange;border-radius:50%;animation:mlfqBounce 0.8s ease-in-out infinite alternate;animation-delay:0.45s;box-shadow:0 0 10px orange"></div><div style="width:14px;height:14px;background:orange;border-radius:50%;animation:mlfqBounce 0.8s ease-in-out infinite alternate;animation-delay:0.6s;box-shadow:0 0 10px orange"></div></div>'
  },
  sjf: {
    title: 'Gojo Satoru — Shortest Job First',
    desc: 'Infinity and his Six Eyes allow him to see the future — predicting burst times with precision. SJF selects the process with the smallest burst time next, minimizing average waiting time.',
    icon: '👁️',
    loaderHTML: '<div style="position:relative;width:100px;height:100px"><div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:16px;height:16px;background:white;border-radius:50%;box-shadow:0 0 30px cyan,0 0 60px rgba(34,234,252,0.3);animation:sjfPulse 2s ease-in-out infinite"></div><div style="position:absolute;inset:0;border:1px solid rgba(34,234,252,0.3);border-radius:50%;animation:spin 3s linear infinite"><div style="position:absolute;top:-3px;left:50%;width:6px;height:6px;background:#22eafc;border-radius:50%;box-shadow:0 0 8px #22eafc"></div></div></div>'
  },
  priority: {
    title: 'Ichigo (Bankai) — Priority Scheduling',
    desc: 'His massive Spiritual Pressure represents a High Priority process that overrides others. Priority scheduling assigns each process a priority number. The CPU is allocated to the process with highest priority first.',
    icon: '⚡',
    loaderHTML: '<div style="position:relative;width:80px;height:80px"><div style="position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(255,50,50,0.8),transparent);animation:priorityPulse 1.2s ease-in-out infinite"></div><div style="position:absolute;inset:-10px;border-radius:50%;background:radial-gradient(circle,rgba(255,50,50,0.4),transparent);animation:priorityPulse 1.2s ease-in-out infinite;animation-delay:0.4s"></div><div style="position:absolute;inset:-20px;border-radius:50%;background:radial-gradient(circle,rgba(255,50,50,0.2),transparent);animation:priorityPulse 1.2s ease-in-out infinite;animation-delay:0.8s"></div></div>'
  },
  fcfs: {
    title: 'Xin (Kingdom) — First Come First Served',
    desc: 'He leads from the front; the first one to charge is the first one to fight. FCFS is the simplest scheduling algorithm — processes are executed in the exact order they arrive.',
    icon: '⚔️',
    loaderHTML: '<div style="width:220px"><div style="width:100%;height:8px;background:rgba(255,255,255,0.1);border-radius:4px;overflow:hidden"><div style="height:100%;width:0;background:linear-gradient(90deg,#27f8a6,#22eafc);border-radius:4px;animation:fcfsMarch 2s ease-in-out infinite"></div></div><div style="display:flex;gap:8px;margin-top:12px;justify-content:center"><div style="width:10px;height:10px;background:#27f8a6;border-radius:2px;animation:soldierStep 2s ease-in-out infinite"></div><div style="width:10px;height:10px;background:#27f8a6;border-radius:2px;animation:soldierStep 2s ease-in-out infinite;animation-delay:0.2s"></div><div style="width:10px;height:10px;background:#27f8a6;border-radius:2px;animation:soldierStep 2s ease-in-out infinite;animation-delay:0.4s"></div><div style="width:10px;height:10px;background:#27f8a6;border-radius:2px;animation:soldierStep 2s ease-in-out infinite;animation-delay:0.6s"></div></div></div>'
  }
};

// ===== AUTH SYSTEM (API-backed) =====
function showRegister() {
  document.getElementById('loginForm').classList.add('hidden');
  document.getElementById('registerForm').classList.remove('hidden');
}
function showLogin() {
  document.getElementById('registerForm').classList.add('hidden');
  document.getElementById('loginForm').classList.remove('hidden');
}

async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('regUser').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPass').value;
  try {
    const res = await fetch(API + '/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    const data = await res.json();
    if (res.ok) {
      alert('Registration successful! Please login.');
      showLogin();
    } else {
      alert(data.error || 'Registration failed');
    }
  } catch (err) {
    alert('Server not reachable. Make sure Flask is running.');
  }
  return false;
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value;
  try {
    const res = await fetch(API + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (res.ok) {
      currentUser = data.user;
      sessionId = data.session_id;
      localStorage.setItem('chronos_user', JSON.stringify(currentUser));
      localStorage.setItem('chronos_session', sessionId);
      enterApp();
    } else {
      alert(data.error || 'Invalid credentials');
    }
  } catch (err) {
    alert('Server not reachable. Start Flask: python server.py');
  }
  return false;
}

function handleLogout() {
  currentUser = null;
  sessionId = null;
  localStorage.removeItem('chronos_user');
  localStorage.removeItem('chronos_session');
  localStorage.removeItem('chronos_loggedIn');
  document.getElementById('authSection').classList.remove('hidden');
  document.getElementById('appSection').classList.remove('visible');
  document.getElementById('appSection').style.display = 'none';
  document.getElementById('navAdmin').style.display = 'none';
}

function enterApp() {
  document.getElementById('authSection').classList.add('hidden');
  const app = document.getElementById('appSection');
  app.style.display = '';
  app.classList.add('visible');
  // Show admin nav if admin
  if (currentUser && currentUser.role === 'admin') {
    document.getElementById('navAdmin').style.display = 'flex';
  }
  setTimeout(() => drawGantt('ganttChart', [], 0), 300);
  setTimeout(() => drawPredictionChart('predictionChart', [], []), 300);
}

// ===== NAVIGATION =====
function navigateTo(pageId, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(pageId).classList.add('active');
  if (navEl) navEl.classList.add('active');
  if (pageId === 'pageDashboard' && lastResults) {
    setTimeout(() => drawGantt('ganttChart', lastResults.gantt, lastResults.gantt[lastResults.gantt.length - 1]?.end), 100);
  }
  if (pageId === 'pageML') {
    setTimeout(() => drawPredictionChart('predictionChart', predictor.history, predictor.predictions), 100);
  }
  if (pageId === 'pageAdmin') { loadAdminData(); }
}

// ===== ALGORITHM SELECTION =====
function selectAlgorithm(algo) {
  currentAlgo = algo;
  document.getElementById('algoSelect').value = algo;
  startAlgorithmLoader(algo, () => {
    navigateTo('pageSimulator', document.getElementById('navSim'));
  });
}

// ===== LOADER + FLASH CARD =====
function startAlgorithmLoader(algo, callback) {
  const loader = document.getElementById('loader');
  const flashCard = document.getElementById('flashCard');
  const info = algorithmInfo[algo];
  document.getElementById('flashIcon').textContent = info.icon;
  document.getElementById('algoTitle').textContent = info.title;
  document.getElementById('algoDesc').textContent = info.desc;
  document.getElementById('loaderAnimation').innerHTML = info.loaderHTML;
  loader.className = 'loader active ' + algo;
  setTimeout(() => flashCard.classList.add('active'), 400);
  setTimeout(() => {
    flashCard.classList.remove('active');
    setTimeout(() => { loader.className = 'loader'; if (callback) callback(); }, 500);
  }, 3000);
}

// ===== PROCESS MANAGEMENT (API-backed) =====
async function addProcess() {
  const pid = document.getElementById('inputPID').value || `P${processCounter}`;
  const arrival = parseInt(document.getElementById('inputArrival').value) || 0;
  const burst = parseInt(document.getElementById('inputBurst').value);
  const priority = parseInt(document.getElementById('inputPriority').value) || 1;
  if (!burst || burst < 1) { alert('Enter a valid burst time'); return; }

  const proc = { pid, arrival, burst, priority, color: COLORS[(processCounter - 1) % COLORS.length] };
  processes.push(proc);

  // Save to MySQL
  if (currentUser) {
    try {
      await fetch(API + '/api/processes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id, pid_name: pid,
          arrival_time: arrival, burst_time: burst,
          priority, session_id: sessionId
        })
      });
    } catch (e) { console.warn('DB save failed:', e); }
  }

  processCounter++;
  document.getElementById('inputPID').value = `P${processCounter}`;
  document.getElementById('inputBurst').value = '';
  document.getElementById('inputArrival').value = '0';
  document.getElementById('inputPriority').value = '1';
  renderProcessTable();
}

function removeProcess(idx) {
  processes.splice(idx, 1);
  renderProcessTable();
}

function renderProcessTable() {
  const tbody = document.getElementById('processBody');
  const emptyMsg = document.getElementById('emptyMsg');
  tbody.innerHTML = '';
  emptyMsg.style.display = processes.length === 0 ? 'block' : 'none';
  processes.forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span style="color:${p.color}">●</span> ${p.pid}</td>
      <td>${p.arrival}</td><td>${p.burst}</td><td>${p.priority}</td>
      <td><button class="btn-remove" onclick="removeProcess(${i})"><i class="fas fa-times"></i></button></td>`;
    tbody.appendChild(tr);
  });
}

function clearProcesses() {
  processes = [];
  processCounter = 1;
  document.getElementById('inputPID').value = 'P1';
  if (currentUser) {
    fetch(API + `/api/processes/clear?user_id=${currentUser.id}&session_id=${sessionId}`, { method: 'DELETE' }).catch(() => {});
  }
  renderProcessTable();
}

function loadSample() {
  processes = [
    { pid: 'P1', arrival: 0, burst: 5, priority: 3, color: COLORS[0] },
    { pid: 'P2', arrival: 1, burst: 3, priority: 1, color: COLORS[1] },
    { pid: 'P3', arrival: 2, burst: 8, priority: 4, color: COLORS[2] },
    { pid: 'P4', arrival: 3, burst: 2, priority: 2, color: COLORS[3] },
    { pid: 'P5', arrival: 4, burst: 6, priority: 5, color: COLORS[4] },
  ];
  processCounter = 6;
  document.getElementById('inputPID').value = 'P6';
  renderProcessTable();
}

// ===== RUN ALGORITHM =====
async function runSelected() {
  if (processes.length === 0) { alert('Add at least one process!'); return; }
  const algo = document.getElementById('algoSelect').value;
  const quantum = parseInt(document.getElementById('inputQuantum').value) || 2;

  startAlgorithmLoader(algo, async () => {
    let result;
    switch (algo) {
      case 'fcfs': result = runFCFS(processes); break;
      case 'sjf': result = runSJF(processes); break;
      case 'rr': result = runRoundRobin(processes, quantum); break;
      case 'priority': result = runPriority(processes); break;
      case 'mlfq': result = runMLFQ(processes); break;
    }
    lastResults = result;
    processes.forEach(p => predictor.predict(p.burst));

    // Update dashboard
    updateMetrics(result.results);
    updateResultsTable(result.results);
    const totalTime = result.gantt.length > 0 ? result.gantt[result.gantt.length - 1].end : 0;
    drawGantt('ganttChart', result.gantt, totalTime);

    const allResults = compareAll(processes, quantum);
    updateComparison(allResults);

    const rec = recommendAlgorithm(processes);
    document.getElementById('recAlgo').textContent = rec.algo;
    document.getElementById('recReason').textContent = rec.reason;

    // Save results to MySQL
    if (currentUser) {
      const avgWait = (result.results.reduce((s, r) => s + r.waiting, 0) / result.results.length);
      const avgTurn = (result.results.reduce((s, r) => s + r.turnaround, 0) / result.results.length);
      const totalBurst = result.results.reduce((s, r) => s + r.burst, 0);
      const cpuUtil = (totalBurst / totalTime) * 100;
      try {
        await fetch(API + '/api/results', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: currentUser.id, algorithm: result.name,
            avg_waiting: avgWait, avg_turnaround: avgTurn,
            cpu_utilization: cpuUtil, process_count: processes.length,
            gantt_data: result.gantt
          })
        });
      } catch (e) { console.warn('Save result failed:', e); }
    }

    navigateTo('pageDashboard', document.getElementById('navDash'));
  });
}

// ===== ML PAGE =====
function updateAlpha(val) {
  document.getElementById('alphaDisplay').textContent = parseFloat(val).toFixed(2);
  predictor.setAlpha(parseFloat(val));
}

async function addPrediction() {
  const burst = parseFloat(document.getElementById('mlBurstInput').value);
  if (!burst || burst < 0) { alert('Enter a valid burst time'); return; }
  const predicted = predictor.predict(burst);
  document.getElementById('mlBurstInput').value = '';

  const list = document.getElementById('predictionList');
  const item = document.createElement('div');
  item.className = 'prediction-item';
  item.innerHTML = `<span>Step ${predictor.history.length}</span><span class="actual">Actual: ${burst}</span><span class="predicted">Predicted: ${predicted.toFixed(2)}</span>`;
  list.prepend(item);
  drawPredictionChart('predictionChart', predictor.history, predictor.predictions);

  // Save to MySQL
  if (currentUser) {
    try {
      await fetch(API + '/api/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.id, actual_burst: burst,
          predicted_burst: predicted, alpha: predictor.alpha
        })
      });
    } catch (e) { console.warn('Save prediction failed:', e); }
  }
}

// ===== ADMIN PANEL =====
async function loadAdminData() {
  if (!currentUser || currentUser.role !== 'admin') return;
  try {
    // Stats
    const statsRes = await fetch(API + '/api/admin/stats?user_id=' + currentUser.id);
    const stats = await statsRes.json();
    document.getElementById('statUsers').textContent = stats.total_users || 0;
    document.getElementById('statRuns').textContent = stats.total_runs || 0;
    document.getElementById('statPreds').textContent = stats.total_predictions || 0;
    document.getElementById('statProcs').textContent = stats.total_processes || 0;

    // Users
    const usersRes = await fetch(API + '/api/admin/users?user_id=' + currentUser.id);
    const users = await usersRes.json();
    if (users.error) return; // Not admin
    const tbody = document.getElementById('adminUsersBody');
    tbody.innerHTML = '';
    users.forEach(u => {
      const tr = document.createElement('tr');
      const date = u.created_at ? new Date(u.created_at).toLocaleDateString() : '--';
      tr.innerHTML = `
        <td>${u.id}</td><td>${u.username}</td><td>${u.email || '--'}</td>
        <td><span class="role-badge ${u.role}">${u.role.toUpperCase()}</span></td>
        <td>${date}</td>
        <td>${u.role !== 'admin' ? `<button class="btn-remove" onclick="adminDeleteUser(${u.id})"><i class="fas fa-trash"></i></button>` : '<span style="color:var(--text-dim);font-size:0.75rem">Protected</span>'}</td>`;
      tbody.appendChild(tr);
    });
  } catch (e) { console.warn('Admin load failed:', e); }
}

async function adminDeleteUser(uid) {
  if (!confirm('Delete this user and all their data?')) return;
  try {
    await fetch(API + `/api/admin/users/${uid}?user_id=${currentUser.id}`, { method: 'DELETE' });
    loadAdminData();
  } catch (e) { alert('Delete failed'); }
}

async function captureOSData() {
  try {
    const res = await fetch(API + '/api/capture_os?user_id=' + currentUser.id);
    const data = await res.json();
    document.getElementById('osCpuBar').style.width = data.cpu_percent + '%';
    document.getElementById('osCpuVal').textContent = data.cpu_percent + '%';
    document.getElementById('osMemBar').style.width = data.memory_percent + '%';
    document.getElementById('osMemVal').textContent = data.memory_percent + '% (' + data.memory_total_gb + ' GB)';

    const tbody = document.getElementById('osProcessBody');
    tbody.innerHTML = '';
    document.getElementById('osTable').style.display = 'table';
    data.processes.forEach(p => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.pid}</td><td>${p.name}</td><td>${p.cpu_percent}%</td><td>${p.est_burst}</td>
        <td><button class="btn-import" onclick="importOSProcess('${p.name}', ${p.est_burst})">+ Import</button></td>`;
      tbody.appendChild(tr);
    });
  } catch (e) { alert('OS capture failed. Is Flask running?'); }
}

function importOSProcess(name, burst) {
  const pid = `P${processCounter}`;
  processes.push({ pid, arrival: 0, burst: Math.max(1, Math.round(burst)), priority: 1, color: COLORS[(processCounter - 1) % COLORS.length] });
  processCounter++;
  renderProcessTable();
  navigateTo('pageSimulator', document.getElementById('navSim'));
}

// ===== PARTICLE SYSTEM =====
function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  const COUNT = 50;
  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  resize(); window.addEventListener('resize', resize);
  for (let i = 0; i < COUNT; i++) {
    particles.push({ x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      r: Math.random()*2+0.5, vx: (Math.random()-0.5)*0.4, vy: (Math.random()-0.5)*0.4,
      alpha: Math.random()*0.3+0.05 });
  }
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = canvas.width; if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height; if (p.y > canvas.height) p.y = 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(255,255,255,${p.alpha})`; ctx.fill();
    });
    for (let i = 0; i < particles.length; i++) {
      for (let j = i+1; j < particles.length; j++) {
        const dx = particles[i].x-particles[j].x, dy = particles[i].y-particles[j].y;
        const dist = Math.sqrt(dx*dx+dy*dy);
        if (dist < 120) {
          ctx.beginPath(); ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(255,255,255,${0.04*(1-dist/120)})`; ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
}

// ===== CURSOR GLOW =====
function initCursorGlow() {
  const glow = document.getElementById('cursorGlow');
  document.addEventListener('mousemove', e => { glow.style.left = e.clientX+'px'; glow.style.top = e.clientY+'px'; });
}

// ===== BUTTON RIPPLE =====
document.addEventListener('click', e => {
  const btn = e.target.closest('.btn');
  if (!btn) return;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  const rect = btn.getBoundingClientRect();
  ripple.style.width = ripple.style.height = Math.max(rect.width, rect.height) + 'px';
  ripple.style.left = e.clientX - rect.left - Math.max(rect.width, rect.height)/2 + 'px';
  ripple.style.top = e.clientY - rect.top - Math.max(rect.width, rect.height)/2 + 'px';
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
});

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initCursorGlow();
  // Check saved session
  const savedUser = localStorage.getItem('chronos_user');
  const savedSession = localStorage.getItem('chronos_session');
  if (savedUser && savedSession) {
    currentUser = JSON.parse(savedUser);
    sessionId = savedSession;
    enterApp();
  }
  document.getElementById('inputPID').value = `P${processCounter}`;
});
