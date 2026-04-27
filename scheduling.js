// ===== SCHEDULING ALGORITHMS =====

function runFCFS(processes) {
  const sorted = [...processes].sort((a, b) => a.arrival - b.arrival);
  let time = 0;
  const results = [];
  const gantt = [];

  sorted.forEach(p => {
    const start = Math.max(time, p.arrival);
    if (start > time) {
      gantt.push({ pid: 'idle', start: time, end: start, color: '#333' });
    }
    const end = start + p.burst;
    const waiting = start - p.arrival;
    const turnaround = end - p.arrival;
    results.push({ ...p, start, end, waiting, turnaround });
    gantt.push({ pid: p.pid, start, end, color: p.color });
    time = end;
  });

  return { results, gantt, name: 'FCFS' };
}

function runSJF(processes) {
  const procs = processes.map(p => ({ ...p }));
  let time = 0;
  const results = [];
  const gantt = [];
  const completed = new Set();

  while (completed.size < procs.length) {
    const available = procs.filter(p => !completed.has(p.pid) && p.arrival <= time);
    if (available.length === 0) {
      const next = procs.filter(p => !completed.has(p.pid)).sort((a, b) => a.arrival - b.arrival)[0];
      gantt.push({ pid: 'idle', start: time, end: next.arrival, color: '#333' });
      time = next.arrival;
      continue;
    }
    available.sort((a, b) => a.burst - b.burst);
    const p = available[0];
    const start = time;
    const end = start + p.burst;
    const waiting = start - p.arrival;
    const turnaround = end - p.arrival;
    results.push({ ...p, start, end, waiting, turnaround });
    gantt.push({ pid: p.pid, start, end, color: p.color });
    time = end;
    completed.add(p.pid);
  }

  return { results, gantt, name: 'SJF' };
}

function runRoundRobin(processes, quantum = 2) {
  const procs = processes.map(p => ({ ...p, remaining: p.burst }));
  let time = 0;
  const gantt = [];
  const queue = [];
  const arrived = new Set();
  const completionTimes = {};

  // Add first arrivals
  procs.filter(p => p.arrival <= time).forEach(p => { queue.push(p); arrived.add(p.pid); });

  let safety = 0;
  while (queue.length > 0 && safety < 10000) {
    safety++;
    const p = queue.shift();
    const execTime = Math.min(quantum, p.remaining);
    const start = time;
    time += execTime;
    p.remaining -= execTime;
    gantt.push({ pid: p.pid, start, end: time, color: p.color });

    // Check for new arrivals during this execution
    procs.filter(pr => !arrived.has(pr.pid) && pr.arrival <= time).forEach(pr => {
      queue.push(pr);
      arrived.add(pr.pid);
    });

    if (p.remaining > 0) {
      queue.push(p);
    } else {
      completionTimes[p.pid] = time;
    }

    if (queue.length === 0) {
      const remaining = procs.filter(pr => !arrived.has(pr.pid));
      if (remaining.length > 0) {
        remaining.sort((a, b) => a.arrival - b.arrival);
        const next = remaining[0];
        gantt.push({ pid: 'idle', start: time, end: next.arrival, color: '#333' });
        time = next.arrival;
        queue.push(next);
        arrived.add(next.pid);
      }
    }
  }

  const results = procs.map(p => {
    const ct = completionTimes[p.pid];
    return { ...p, end: ct, waiting: ct - p.arrival - p.burst, turnaround: ct - p.arrival, start: 0 };
  });

  return { results, gantt, name: 'Round Robin' };
}

function runPriority(processes) {
  const procs = processes.map(p => ({ ...p }));
  let time = 0;
  const results = [];
  const gantt = [];
  const completed = new Set();

  while (completed.size < procs.length) {
    const available = procs.filter(p => !completed.has(p.pid) && p.arrival <= time);
    if (available.length === 0) {
      const next = procs.filter(p => !completed.has(p.pid)).sort((a, b) => a.arrival - b.arrival)[0];
      gantt.push({ pid: 'idle', start: time, end: next.arrival, color: '#333' });
      time = next.arrival;
      continue;
    }
    available.sort((a, b) => a.priority - b.priority);
    const p = available[0];
    const start = time;
    const end = start + p.burst;
    const waiting = start - p.arrival;
    const turnaround = end - p.arrival;
    results.push({ ...p, start, end, waiting, turnaround });
    gantt.push({ pid: p.pid, start, end, color: p.color });
    time = end;
    completed.add(p.pid);
  }

  return { results, gantt, name: 'Priority' };
}

function runMLFQ(processes, q1 = 2, q2 = 4) {
  const procs = processes.map(p => ({ ...p, remaining: p.burst, queueLevel: 0 }));
  let time = 0;
  const gantt = [];
  const arrived = new Set();
  const completionTimes = {};
  const queues = [[], [], []]; // 3 priority queues

  procs.filter(p => p.arrival <= time).forEach(p => { queues[0].push(p); arrived.add(p.pid); });

  let safety = 0;
  while (safety < 10000) {
    safety++;
    // Find highest priority non-empty queue
    let currentQueue = -1;
    for (let i = 0; i < 3; i++) {
      if (queues[i].length > 0) { currentQueue = i; break; }
    }
    if (currentQueue === -1) {
      const remaining = procs.filter(p => !arrived.has(p.pid));
      if (remaining.length === 0) break;
      remaining.sort((a, b) => a.arrival - b.arrival);
      gantt.push({ pid: 'idle', start: time, end: remaining[0].arrival, color: '#333' });
      time = remaining[0].arrival;
      procs.filter(p => !arrived.has(p.pid) && p.arrival <= time).forEach(p => { queues[0].push(p); arrived.add(p.pid); });
      continue;
    }

    const quantum = currentQueue === 0 ? q1 : currentQueue === 1 ? q2 : 9999;
    const p = queues[currentQueue].shift();
    const execTime = Math.min(quantum, p.remaining);
    const start = time;
    time += execTime;
    p.remaining -= execTime;
    gantt.push({ pid: p.pid, start, end: time, color: p.color });

    procs.filter(pr => !arrived.has(pr.pid) && pr.arrival <= time).forEach(pr => { queues[0].push(pr); arrived.add(pr.pid); });

    if (p.remaining > 0) {
      const nextLevel = Math.min(p.queueLevel + 1, 2);
      p.queueLevel = nextLevel;
      queues[nextLevel].push(p);
    } else {
      completionTimes[p.pid] = time;
    }
  }

  const results = procs.map(p => {
    const ct = completionTimes[p.pid] || time;
    return { ...p, end: ct, waiting: ct - p.arrival - p.burst, turnaround: ct - p.arrival, start: 0 };
  });

  return { results, gantt, name: 'MLFQ' };
}

// Compare all algorithms
function compareAll(processes, quantum) {
  return {
    fcfs: runFCFS(processes),
    sjf: runSJF(processes),
    rr: runRoundRobin(processes, quantum),
    priority: runPriority(processes),
    mlfq: runMLFQ(processes)
  };
}
