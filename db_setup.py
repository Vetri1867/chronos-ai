"""
Chronos-AI Database Setup
Run this once to create the database, tables, and default admin user.
Usage: python db_setup.py
"""
import mysql.connector
from config import MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
import hashlib

def get_hash(password):
    return hashlib.sha256(password.encode()).hexdigest()

def setup():
    # Connect without database first to create it
    conn = mysql.connector.connect(
        host=MYSQL_HOST, user=MYSQL_USER, password=MYSQL_PASSWORD
    )
    cursor = conn.cursor()

    cursor.execute(f"CREATE DATABASE IF NOT EXISTS {MYSQL_DATABASE}")
    cursor.execute(f"USE {MYSQL_DATABASE}")
    print(f"[OK] Database '{MYSQL_DATABASE}' ready")

    # Users table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            email VARCHAR(100),
            password VARCHAR(256) NOT NULL,
            role ENUM('user','admin') DEFAULT 'user',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    print("[OK] Table 'users' ready")

    # Processes table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS processes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            pid_name VARCHAR(20) NOT NULL,
            arrival_time INT DEFAULT 0,
            burst_time INT NOT NULL,
            priority INT DEFAULT 1,
            session_id VARCHAR(50),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)
    print("[OK] Table 'processes' ready")

    # Results table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS results (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            algorithm VARCHAR(50) NOT NULL,
            avg_waiting FLOAT,
            avg_turnaround FLOAT,
            cpu_utilization FLOAT,
            process_count INT,
            gantt_data TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)
    print("[OK] Table 'results' ready")

    # Predictions table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS predictions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            actual_burst FLOAT NOT NULL,
            predicted_burst FLOAT NOT NULL,
            alpha FLOAT DEFAULT 0.5,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)
    print("[OK] Table 'predictions' ready")

    # Create default admin account
    try:
        cursor.execute(
            "INSERT INTO users (username, email, password, role) VALUES (%s, %s, %s, %s)",
            ("admin", "admin@chronos.ai", get_hash("admin123"), "admin")
        )
        conn.commit()
        print("[OK] Admin account created (admin / admin123)")
    except mysql.connector.IntegrityError:
        print("[OK] Admin account already exists")

    cursor.close()
    conn.close()
    print("\n✅ Database setup complete! Run 'python server.py' to start.")

if __name__ == "__main__":
    setup()
