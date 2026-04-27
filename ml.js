// ===== EWMA Machine Learning Engine =====

class EWMAPredictor {
  constructor(alpha = 0.5) {
    this.alpha = alpha;
    this.history = [];
    this.predictions = [];
    this.lastPrediction = null;
  }

  setAlpha(val) { this.alpha = val; }

  predict(actualBurst) {
    if (this.lastPrediction === null) {
      this.lastPrediction = actualBurst;
      this.history.push(actualBurst);
      this.predictions.push(actualBurst);
      return actualBurst;
    }
    const predicted = this.alpha * actualBurst + (1 - this.alpha) * this.lastPrediction;
    this.lastPrediction = predicted;
    this.history.push(actualBurst);
    this.predictions.push(parseFloat(predicted.toFixed(2)));
    return predicted;
  }

  getAccuracy() {
    if (this.history.length < 2) return 100;
    let totalError = 0;
    for (let i = 1; i < this.history.length; i++) {
      totalError += Math.abs(this.history[i] - this.predictions[i - 1]);
    }
    const avgError = totalError / (this.history.length - 1);
    const avgBurst = this.history.reduce((a, b) => a + b, 0) / this.history.length;
    return Math.max(0, parseFloat((100 - (avgError / avgBurst) * 100).toFixed(1)));
  }

  reset() {
    this.history = [];
    this.predictions = [];
    this.lastPrediction = null;
  }
}

// Smart recommendation engine
function recommendAlgorithm(processes) {
  if (!processes || processes.length === 0) return { algo: 'FCFS', reason: 'Default for empty process set' };

  const bursts = processes.map(p => p.burst);
  const avg = bursts.reduce((a, b) => a + b, 0) / bursts.length;
  const variance = bursts.reduce((s, b) => s + Math.pow(b - avg, 2), 0) / bursts.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / avg; // coefficient of variation

  const hasPriorities = processes.some(p => p.priority !== undefined && p.priority !== 1);
  const maxBurst = Math.max(...bursts);
  const minBurst = Math.min(...bursts);
  const range = maxBurst - minBurst;

  if (hasPriorities && range > avg) {
    return { algo: 'Priority', reason: `High priority variance detected. Priority scheduling ensures critical tasks execute first.`, character: 'Ichigo (Bankai)', theme: 'priority' };
  }
  if (avg < 5 && cv < 0.5) {
    return { algo: 'SJF', reason: `Low average burst (${avg.toFixed(1)}) with low variance. SJF minimizes average waiting time for short, uniform jobs.`, character: 'Gojo Satoru', theme: 'sjf' };
  }
  if (cv > 0.8) {
    return { algo: 'MLFQ', reason: `High burst variance (CV=${cv.toFixed(2)}). MLFQ adapts queue levels dynamically for mixed workloads.`, character: 'Naruto (Six Paths)', theme: 'mlfq' };
  }
  if (cv > 0.4) {
    return { algo: 'Round Robin', reason: `Moderate variance (CV=${cv.toFixed(2)}). Round Robin ensures fair CPU sharing across all processes.`, character: 'Luffy (Gear 5)', theme: 'rr' };
  }
  return { algo: 'FCFS', reason: `Uniform burst times with low complexity. FCFS provides simplicity and minimal scheduling overhead.`, character: 'Xin (Kingdom)', theme: 'fcfs' };
}
