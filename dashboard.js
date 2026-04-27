// ===== Dashboard: Gantt Chart + Metrics =====

function drawGantt(canvasId, ganttData, totalTime) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;

  let containerW = canvas.parentElement.clientWidth - 20;
  if (containerW <= 0) containerW = Math.min(window.innerWidth - 60, 800); // Fallback if hidden
  canvas.style.width = containerW + 'px';
  canvas.style.height = '220px';
  canvas.width = containerW * dpr;
  canvas.height = 220 * dpr;
  ctx.scale(dpr, dpr);

  const W = containerW;
  const H = 220;
  ctx.clearRect(0, 0, W, H);

  if (!ganttData || ganttData.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '14px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText('Run an algorithm to see the Gantt chart', W / 2, H / 2);
    return;
  }

  const maxTime = totalTime || ganttData[ganttData.length - 1].end;
  const padding = { top: 40, bottom: 40, left: 20, right: 20 };
  const barH = 50;
  const chartW = W - padding.left - padding.right;
  const scale = chartW / maxTime;

  // Title
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 12px Orbitron';
  ctx.textAlign = 'left';
  ctx.fillText('GANTT CHART', padding.left, 24);

  // Draw bars with animation-ready data
  ganttData.forEach((block, i) => {
    const x = padding.left + block.start * scale;
    const w = (block.end - block.start) * scale;
    const y = padding.top;

    // Bar background
    const grad = ctx.createLinearGradient(x, y, x + w, y + barH);
    if (block.pid === 'idle') {
      grad.addColorStop(0, 'rgba(100,100,100,0.3)');
      grad.addColorStop(1, 'rgba(60,60,60,0.3)');
    } else {
      grad.addColorStop(0, block.color || '#22eafc');
      grad.addColorStop(1, adjustColor(block.color || '#22eafc', -30));
    }
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, barH, 6);
    ctx.fill();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, barH, 6);
    ctx.stroke();

    // PID label
    ctx.fillStyle = block.pid === 'idle' ? 'rgba(255,255,255,0.4)' : '#fff';
    ctx.font = w > 30 ? '600 11px Orbitron' : '600 8px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText(block.pid === 'idle' ? 'IDLE' : block.pid, x + w / 2, y + barH / 2 + 4);
  });

  // Time markers
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '10px Poppins';
  ctx.textAlign = 'center';
  const timeSet = new Set();
  ganttData.forEach(b => { timeSet.add(b.start); timeSet.add(b.end); });
  [...timeSet].sort((a, b) => a - b).forEach(t => {
    const x = padding.left + t * scale;
    ctx.fillText(t, x, padding.top + barH + 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(x, padding.top + barH); ctx.lineTo(x, padding.top + barH + 8); ctx.stroke();
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function adjustColor(hex, amount) {
  let r = parseInt(hex.slice(1, 3), 16) + amount;
  let g = parseInt(hex.slice(3, 5), 16) + amount;
  let b = parseInt(hex.slice(5, 7), 16) + amount;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `rgb(${r},${g},${b})`;
}

function updateMetrics(results) {
  if (!results || results.length === 0) return;
  const avgWait = (results.reduce((s, r) => s + r.waiting, 0) / results.length).toFixed(2);
  const avgTurn = (results.reduce((s, r) => s + r.turnaround, 0) / results.length).toFixed(2);
  const totalBurst = results.reduce((s, r) => s + r.burst, 0);
  const totalTime = Math.max(...results.map(r => r.end));
  const cpuUtil = ((totalBurst / totalTime) * 100).toFixed(1);

  const el = (id) => document.getElementById(id);
  if (el('avgWait')) el('avgWait').textContent = avgWait;
  if (el('avgTurn')) el('avgTurn').textContent = avgTurn;
  if (el('cpuUtil')) el('cpuUtil').textContent = cpuUtil + '%';
}

function updateResultsTable(results) {
  const tbody = document.getElementById('resultsBody');
  if (!tbody) return;
  tbody.innerHTML = '';
  results.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span style="color:${r.color}">●</span> ${r.pid}</td>
      <td>${r.arrival}</td>
      <td>${r.burst}</td>
      <td>${r.priority || '-'}</td>
      <td>${r.waiting}</td>
      <td>${r.turnaround}</td>
    `;
    tbody.appendChild(tr);
  });
}

function updateComparison(allResults) {
  const tbody = document.getElementById('comparisonBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  const data = Object.entries(allResults).map(([key, res]) => {
    const avgWait = (res.results.reduce((s, r) => s + r.waiting, 0) / res.results.length).toFixed(2);
    const avgTurn = (res.results.reduce((s, r) => s + r.turnaround, 0) / res.results.length).toFixed(2);
    return { name: res.name, avgWait: parseFloat(avgWait), avgTurn: parseFloat(avgTurn) };
  });

  const bestWait = Math.min(...data.map(d => d.avgWait));
  const bestTurn = Math.min(...data.map(d => d.avgTurn));

  data.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${d.name}</td>
      <td class="${d.avgWait === bestWait ? 'best' : ''}">${d.avgWait}</td>
      <td class="${d.avgTurn === bestTurn ? 'best' : ''}">${d.avgTurn}</td>
    `;
    tbody.appendChild(tr);
  });
}

function drawPredictionChart(canvasId, actuals, predictions) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  let cW = canvas.parentElement.clientWidth - 20;
  if (cW <= 0) cW = Math.min(window.innerWidth - 60, 800);
  canvas.style.width = cW + 'px';
  canvas.style.height = '250px';
  canvas.width = cW * dpr;
  canvas.height = 250 * dpr;
  ctx.scale(dpr, dpr);

  const W = cW, H = 250;
  ctx.clearRect(0, 0, W, H);

  if (actuals.length < 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '14px Poppins';
    ctx.textAlign = 'center';
    ctx.fillText('Add more data points to see prediction chart', W / 2, H / 2);
    return;
  }

  const pad = { top: 30, bottom: 30, left: 40, right: 20 };
  const all = [...actuals, ...predictions];
  const maxV = Math.max(...all) * 1.2 || 10;
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;
  const stepX = chartW / (actuals.length - 1);

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (chartH / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '10px Poppins'; ctx.textAlign = 'right';
    ctx.fillText((maxV - (maxV / 4) * i).toFixed(1), pad.left - 6, y + 4);
  }

  // Actual line
  ctx.beginPath(); ctx.strokeStyle = '#22eafc'; ctx.lineWidth = 2;
  actuals.forEach((v, i) => {
    const x = pad.left + i * stepX;
    const y = pad.top + chartH - (v / maxV) * chartH;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Prediction line
  ctx.beginPath(); ctx.strokeStyle = '#27f8a6'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
  predictions.forEach((v, i) => {
    const x = pad.left + i * stepX;
    const y = pad.top + chartH - (v / maxV) * chartH;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Dots
  actuals.forEach((v, i) => {
    const x = pad.left + i * stepX;
    const y = pad.top + chartH - (v / maxV) * chartH;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#22eafc'; ctx.fill();
  });
  predictions.forEach((v, i) => {
    const x = pad.left + i * stepX;
    const y = pad.top + chartH - (v / maxV) * chartH;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#27f8a6'; ctx.fill();
  });

  // Legend
  ctx.font = '10px Poppins'; ctx.textAlign = 'left';
  ctx.fillStyle = '#22eafc'; ctx.fillText('● Actual', W - 160, 18);
  ctx.fillStyle = '#27f8a6'; ctx.fillText('● Predicted', W - 80, 18);
}
