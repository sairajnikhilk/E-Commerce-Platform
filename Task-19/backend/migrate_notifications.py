"""
One-time migration for Task 19 (Real-Time Notifications).
Creates the notifications table.
Run once:  python migrate_notifications.py
Safe to run on your existing DB — does not touch any other table.
"""
import mysql.connector

DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "nikhil@123",
    "database": "ecommerce"
}

conn = mysql.connector.connect(**DB_CONFIG)
cursor = conn.cursor()

cursor.execute("""
CREATE TABLE IF NOT EXISTS notifications (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL,
    message     VARCHAR(255) NOT NULL,
    type        ENUM('order','info','alert') DEFAULT 'info',
    is_read     BOOLEAN DEFAULT FALSE,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
)
""")

conn.commit()
cursor.close()
conn.close()
print("notifications table ready.")
