"""
One-time migration for Task 18 (Profile & Settings).
Adds the avatar_url column to the users table.
Run once:  python migrate_profile.py
Safe to run on your existing DB — does not touch existing rows'
name/email/password, just adds a new nullable column.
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

cursor.execute("SHOW COLUMNS FROM users LIKE 'avatar_url'")
already_exists = cursor.fetchone() is not None

if already_exists:
    print("avatar_url column already exists — nothing to do.")
else:
    cursor.execute("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255) DEFAULT NULL")
    conn.commit()
    print("avatar_url column added to users table.")

cursor.close()
conn.close()
