"""
One-time migration for Task 16 (JWT auth).
Adds the revoked_tokens table used to blacklist tokens on logout.
Run once:  python migrate_jwt.py
Does NOT touch users/products/orders — safe to run on your existing DB.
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
CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti         VARCHAR(36) PRIMARY KEY,
    expires_at  TIMESTAMP NOT NULL
)
""")

conn.commit()
cursor.close()
conn.close()
print("revoked_tokens table ready.")
