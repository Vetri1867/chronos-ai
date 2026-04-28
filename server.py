import sqlite3
import mysql.connector
import hashlib
import json
import uuid
import psutil
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
from config import *

app = Flask(__name__, static_folder='.', static_url_path='')
app.secret_key = SECRET_KEY
CORS(app)

# Try MySQL, fallback to SQLite if password is wrong
USE_MYSQL = False
try:
    db = mysql.connector.connect(host=MYSQL_HOST, user=MYSQL_USER, password=MYSQL_PASSWORD)
    db.close()
    USE_MYSQL = True
    print("[OK] MySQL Connection Successful!")
except Exception as e:
    print(f"[FAILED] MySQL Connection Failed: {e}")
    print("[INFO] Using SQLite fallback so the app still works. Update config.py with your MySQL password!")

def get_db():
    if USE_MYSQL:
        return mysql.connector.connect(
            host=MYSQL_HOST, user=MYSQL_USER,
            password=MYSQL_PASSWORD, database=MYSQL_DATABASE
        )
    else:
        # Vercel uses a read-only filesystem, so use /tmp for SQLite fallback
        db_path = '/tmp/chronos_fallback.db' if os.environ.get('VERCEL') == '1' or not os.access('.', os.W_OK) else 'chronos_fallback.db'
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        return conn

def get_hash(pw):
    return hashlib.sha256(pw.encode()).hexdigest()

def setup_sqlite():
    conn = get_db()
    cur = conn.cursor()
    cur.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL, email TEXT,
        password TEXT NOT NULL, role TEXT DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    cur.execute('''CREATE TABLE IF NOT EXISTS processes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER, pid_name TEXT NOT NULL,
        arrival_time INTEGER DEFAULT 0, burst_time INTEGER NOT NULL,
        priority INTEGER DEFAULT 1, session_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    cur.execute('''CREATE TABLE IF NOT EXISTS results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER, algorithm TEXT NOT NULL,
        avg_waiting REAL, avg_turnaround REAL,
        cpu_utilization REAL, process_count INTEGER,
        gantt_data TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    cur.execute('''CREATE TABLE IF NOT EXISTS predictions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER, actual_burst REAL NOT NULL,
        predicted_burst REAL NOT NULL, alpha REAL DEFAULT 0.5,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    try:
        cur.execute("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)",
                    ("admin", "admin@chronos.ai", get_hash("admin123"), "admin"))
    except sqlite3.IntegrityError:
        pass
    conn.commit()
    conn.close()

if not USE_MYSQL:
    setup_sqlite()

# Helper to execute queries dynamically based on DB type
def run_query(query, params=(), fetchone=False, fetchall=False, commit=False):
    conn = get_db()
    cur = conn.cursor(dictionary=True) if USE_MYSQL else conn.cursor()
    
    # Convert MySQL %s to SQLite ?
    if not USE_MYSQL:
        query = query.replace('%s', '?')
        
    try:
        cur.execute(query, params)
        if commit:
            conn.commit()
            return cur.lastrowid
        if fetchone:
            res = cur.fetchone()
            return dict(res) if res and not USE_MYSQL else res
        if fetchall:
            res = cur.fetchall()
            return [dict(r) for r in res] if res and not USE_MYSQL else res
    finally:
        cur.close()
        conn.close()

# ===== SERVE FRONTEND =====
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('.', path)

# ===== AUTH ENDPOINTS =====
@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username', '').strip()
    password = data.get('password', '')
    try:
        run_query("INSERT INTO users (username, email, password, role) VALUES (%s,%s,%s,'user')",
                  (username, data.get('email', ''), get_hash(password)), commit=True)
        return jsonify({"message": "Registration successful"})
    except Exception as e:
        return jsonify({"error": "Username already exists"}), 409

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    user = run_query("SELECT id, username, role FROM users WHERE username=%s AND password=%s",
                     (data.get('username', ''), get_hash(data.get('password', ''))), fetchone=True)
    if user:
        return jsonify({"message": "Login successful", "user": dict(user), "session_id": str(uuid.uuid4())[:8]})
    return jsonify({"error": "Invalid credentials"}), 401

# ===== PROCESS ENDPOINTS =====
@app.route('/api/processes', methods=['GET'])
def get_processes():
    rows = run_query("SELECT * FROM processes WHERE user_id=%s AND session_id=%s ORDER BY id",
                     (request.args.get('user_id'), request.args.get('session_id')), fetchall=True)
    return jsonify([dict(r) for r in rows] if rows else [])

@app.route('/api/processes', methods=['POST'])
def add_process():
    data = request.json
    pid = run_query("INSERT INTO processes (user_id, pid_name, arrival_time, burst_time, priority, session_id) VALUES (%s,%s,%s,%s,%s,%s)",
                    (data['user_id'], data['pid_name'], data['arrival_time'], data['burst_time'], data['priority'], data['session_id']), commit=True)
    return jsonify({"message": "Process added", "id": pid})

@app.route('/api/processes/clear', methods=['DELETE'])
def clear_processes():
    run_query("DELETE FROM processes WHERE user_id=%s AND session_id=%s",
              (request.args.get('user_id'), request.args.get('session_id')), commit=True)
    return jsonify({"message": "Cleared"})

# ===== RESULTS ENDPOINTS =====
@app.route('/api/results', methods=['POST'])
def save_result():
    data = request.json
    run_query("INSERT INTO results (user_id, algorithm, avg_waiting, avg_turnaround, cpu_utilization, process_count, gantt_data) VALUES (%s,%s,%s,%s,%s,%s,%s)",
              (data['user_id'], data['algorithm'], data['avg_waiting'], data['avg_turnaround'], data['cpu_utilization'], data['process_count'], json.dumps(data.get('gantt_data', []))), commit=True)
    return jsonify({"message": "Result saved"})

@app.route('/api/results', methods=['GET'])
def get_results():
    rows = run_query("SELECT * FROM results WHERE user_id=%s ORDER BY created_at DESC LIMIT 20", (request.args.get('user_id'),), fetchall=True)
    return jsonify([dict(r) for r in rows] if rows else [])

# ===== PREDICTION ENDPOINTS =====
@app.route('/api/predictions', methods=['POST'])
def save_prediction():
    data = request.json
    run_query("INSERT INTO predictions (user_id, actual_burst, predicted_burst, alpha) VALUES (%s,%s,%s,%s)",
              (data['user_id'], data['actual_burst'], data['predicted_burst'], data['alpha']), commit=True)
    return jsonify({"message": "Prediction saved"})

# ===== ADMIN ENDPOINTS =====
def is_admin(user_id):
    if not user_id: return False
    user = run_query("SELECT role FROM users WHERE id=%s", (user_id,), fetchone=True)
    return user and user['role'] == 'admin'

@app.route('/api/admin/users', methods=['GET'])
def admin_users():
    if not is_admin(request.args.get('user_id')):
        return jsonify({"error": "Unauthorized"}), 403
    rows = run_query("SELECT id, username, email, role, created_at FROM users ORDER BY created_at DESC", fetchall=True)
    return jsonify([dict(r) for r in rows] if rows else [])

@app.route('/api/admin/users/<int:uid>', methods=['DELETE'])
def admin_delete_user(uid):
    if not is_admin(request.args.get('user_id')):
        return jsonify({"error": "Unauthorized"}), 403
    run_query("DELETE FROM users WHERE id=%s AND role != 'admin'", (uid,), commit=True)
    return jsonify({"message": "User deleted"})

@app.route('/api/admin/stats', methods=['GET'])
def admin_stats():
    if not is_admin(request.args.get('user_id')):
        return jsonify({"error": "Unauthorized"}), 403
    users = run_query("SELECT COUNT(*) as count FROM users", fetchone=True)['count']
    runs = run_query("SELECT COUNT(*) as count FROM results", fetchone=True)['count']
    preds = run_query("SELECT COUNT(*) as count FROM predictions", fetchone=True)['count']
    procs = run_query("SELECT COUNT(*) as count FROM processes", fetchone=True)['count']
    return jsonify({"total_users": users, "total_runs": runs, "total_predictions": preds, "total_processes": procs})

@app.route('/api/capture_os', methods=['GET'])
def capture_os():
    if not is_admin(request.args.get('user_id')):
        return jsonify({"error": "Unauthorized"}), 403
    procs = []
    for p in psutil.process_iter(['pid', 'name', 'cpu_percent']):
        try:
            if p.info['cpu_percent'] and p.info['cpu_percent'] > 0:
                procs.append({"pid": p.info['pid'], "name": p.info['name'], "cpu_percent": p.info['cpu_percent'], "est_burst": round(p.info['cpu_percent']/10, 2)})
        except: pass
    procs.sort(key=lambda x: x['cpu_percent'], reverse=True)
    return jsonify({"cpu_percent": psutil.cpu_percent(), "memory_percent": psutil.virtual_memory().percent, "memory_total_gb": round(psutil.virtual_memory().total/(1024**3), 2), "processes": procs[:15]})

if __name__ == '__main__':
    print("[STARTED] Chronos-AI Server starting...")
    app.run(host=FLASK_HOST, port=FLASK_PORT, debug=FLASK_DEBUG)
