import os
import uuid
from functools import wraps
from datetime import timedelta, datetime, timezone

from flask import Flask, request, jsonify
from flask_bcrypt import Bcrypt
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity, get_jwt
)
from flask_socketio import SocketIO, emit, join_room
import mysql.connector

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173"])  # no cookies now -> no supports_credentials needed
bcrypt = Bcrypt(app)

# ---------------- SocketIO (Task 19) ----------------
socketio = SocketIO(app, cors_allowed_origins="http://localhost:5173", async_mode='eventlet')

# ---------------- DB CONNECTION ----------------
DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "nikhil@123",
    "database": "ecommerce"
}

def get_db():
    return mysql.connector.connect(**DB_CONFIG)

# ---------------- JWT CONFIG (Task 16) ----------------
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'change-this-jwt-secret-in-production')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=15)
app.config['JWT_REFRESH_TOKEN_EXPIRES'] = timedelta(days=7)
app.config['JWT_TOKEN_LOCATION'] = ['headers']
app.config['JWT_HEADER_NAME'] = 'Authorization'
app.config['JWT_HEADER_TYPE'] = 'Bearer'

jwt = JWTManager(app)


# =================================================
# SOCKET.IO EVENT HANDLERS (Task 19 — Day 1)
# =================================================
@socketio.on('connect')
def on_connect():
    print(f'Client connected: {request.sid}')


@socketio.on('disconnect')
def on_disconnect():
    print(f'Client disconnected: {request.sid}')


@socketio.on('join')
def on_join(data):
    """Client sends their user_id and role right after connecting.
    We put every admin in a shared 'admins' room so we can target
    order notifications to all admins at once, and each user in
    their own personal room for future 1-to-1 notifications."""
    user_id = data.get('user_id')
    role = data.get('role')

    personal_room = f"user_{user_id}"
    join_room(personal_room)

    if role == 'admin':
        join_room('admins')

    emit('joined', {'room': personal_room, 'role': role})


# =================================================
# TOKEN BLOCKLIST (bonus: revoke on logout)
# revoked_tokens(jti VARCHAR(36) PRIMARY KEY, expires_at TIMESTAMP)
# =================================================
@jwt.token_in_blocklist_loader
def check_if_token_revoked(jwt_header, jwt_payload):
    jti = jwt_payload["jti"]
    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT jti FROM revoked_tokens WHERE jti=%s", (jti,))
    revoked = cursor.fetchone() is not None
    cursor.close(); db.close()
    return revoked


# ---------------- JWT ERROR HANDLERS ----------------
@jwt.expired_token_loader
def expired_token_callback(jwt_header, jwt_payload):
    return jsonify({"error": "Token has expired", "code": "token_expired"}), 401

@jwt.invalid_token_loader
def invalid_token_callback(reason):
    return jsonify({"error": "Invalid token", "code": "invalid_token"}), 401

@jwt.unauthorized_loader
def missing_token_callback(reason):
    return jsonify({"error": "Authorization token required", "code": "auth_required"}), 401

@jwt.revoked_token_loader
def revoked_token_callback(jwt_header, jwt_payload):
    return jsonify({"error": "Token has been revoked", "code": "token_revoked"}), 401


# ---------------- ROLE-BASED DECORATOR ----------------
def admin_required(fn):
    """Wrap a route with @jwt_required() and additionally check the 'role' claim."""
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        claims = get_jwt()
        if claims.get('role') != 'admin':
            return jsonify({"error": "Admin access required"}), 403
        return fn(*args, **kwargs)
    return wrapper


# ---------------- UPLOAD CONFIG (Task 14) ----------------
UPLOAD_FOLDER = 'static/uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp'}
MAX_FILE_SIZE = 2 * 1024 * 1024  # 2 MB

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE

def allowed_file(filename):
    ext = filename.rsplit('.', 1)[-1].lower() if '.' in filename else ''
    return ext in ALLOWED_EXTENSIONS


def make_tokens(user):
    """Create a matched access/refresh pair for a user row."""
    identity = str(user['id'])
    claims = {'role': user['role'], 'name': user['name']}
    access_token = create_access_token(identity=identity, additional_claims=claims)
    refresh_token = create_refresh_token(identity=identity, additional_claims=claims)
    return access_token, refresh_token


# =================================================
# AUTH ROUTES
# =================================================
@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')

    if not name or not email or not password:
        return jsonify({"error": "All fields are required"}), 400

    hashed_pw = bcrypt.generate_password_hash(password).decode('utf-8')

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT id FROM users WHERE email=%s", (email,))
    if cursor.fetchone():
        cursor.close(); db.close()
        return jsonify({"error": "Email already registered"}), 400

    cursor.execute(
        "INSERT INTO users (name, email, password, role) VALUES (%s,%s,%s,%s)",
        (name, email, hashed_pw, 'customer')
    )
    db.commit()
    user_id = cursor.lastrowid
    cursor.close(); db.close()

    user = {'id': user_id, 'name': name, 'role': 'customer'}
    access_token, refresh_token = make_tokens(user)

    return jsonify({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {"id": user_id, "name": name, "email": email, "role": "customer"}
    }), 201


@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE email=%s", (email,))
    user = cursor.fetchone()
    cursor.close(); db.close()

    if not user or not bcrypt.check_password_hash(user['password'], password):
        return jsonify({"error": "Invalid email or password"}), 401

    access_token, refresh_token = make_tokens(user)

    return jsonify({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {
            "id": user['id'], "name": user['name'],
            "email": user['email'], "role": user['role']
        }
    }), 200


@app.route('/api/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE id=%s", (user_id,))
    user = cursor.fetchone()
    cursor.close(); db.close()

    if not user:
        return jsonify({"error": "User no longer exists"}), 401

    new_access_token = create_access_token(
        identity=str(user['id']),
        additional_claims={'role': user['role'], 'name': user['name']}
    )
    return jsonify({"access_token": new_access_token}), 200


@app.route('/api/logout', methods=['GET'])
@jwt_required(verify_type=False)  # accept either an access or refresh token
def logout():
    jwt_data = get_jwt()
    jti = jwt_data["jti"]
    exp = jwt_data["exp"]
    expires_at = datetime.fromtimestamp(exp, tz=timezone.utc)

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        "INSERT IGNORE INTO revoked_tokens (jti, expires_at) VALUES (%s, %s)",
        (jti, expires_at)
    )
    db.commit()
    cursor.close(); db.close()

    return jsonify({"message": "Logged out"}), 200


@app.route('/api/me', methods=['GET'])
@jwt_required()
def me():
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute(
        "SELECT id, name, email, role, avatar_url, created_at FROM users WHERE id=%s",
        (user_id,)
    )
    user = cursor.fetchone()
    cursor.close(); db.close()

    if not user:
        return jsonify({"error": "User not found"}), 404

    if user.get('created_at'):
        user['created_at'] = user['created_at'].strftime('%Y-%m-%d')

    return jsonify(user), 200


@app.route('/api/me', methods=['PUT'])
@jwt_required()
def update_profile():
    user_id = get_jwt_identity()
    data = request.get_json()
    name = data.get('name', '').strip()
    email = data.get('email', '').strip()

    if not name or not email:
        return jsonify({"error": "Name and email required"}), 400

    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        cursor.execute(
            "UPDATE users SET name=%s, email=%s WHERE id=%s",
            (name, email, user_id)
        )
        db.commit()

        cursor.execute(
            "SELECT id, name, email, role, avatar_url, created_at FROM users WHERE id=%s",
            (user_id,)
        )
        user = cursor.fetchone()
        if user.get('created_at'):
            user['created_at'] = user['created_at'].strftime('%Y-%m-%d')

        return jsonify({"message": "Profile updated", "user": user}), 200
    except mysql.connector.IntegrityError:
        return jsonify({"error": "Email already in use"}), 409
    finally:
        cursor.close(); db.close()


@app.route('/api/me/password', methods=['PUT'])
@jwt_required()
def change_password():
    user_id = get_jwt_identity()
    data = request.get_json()
    current = data.get('current_password')
    new_pass = data.get('new_password')
    confirm = data.get('confirm_password')

    if not current or not new_pass or not confirm:
        return jsonify({"error": "All fields are required"}), 400

    if new_pass != confirm:
        return jsonify({"error": "Passwords do not match"}), 400

    if len(new_pass) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE id=%s", (user_id,))
    user = cursor.fetchone()

    if not user or not bcrypt.check_password_hash(user['password'], current):
        cursor.close(); db.close()
        return jsonify({"error": "Current password is incorrect"}), 401

    hashed = bcrypt.generate_password_hash(new_pass).decode('utf-8')
    cursor.execute("UPDATE users SET password=%s WHERE id=%s", (hashed, user_id))
    db.commit()
    cursor.close(); db.close()

    return jsonify({"message": "Password changed"}), 200


@app.route('/api/me/avatar', methods=['POST'])
@jwt_required()
def upload_avatar():
    """Dedicated avatar upload — any logged-in user (not just admin) can
    upload their own profile picture, and it updates the DB in one step."""
    user_id = get_jwt_identity()

    if 'image' not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400
    if not allowed_file(file.filename):
        return jsonify({"error": "Invalid file type"}), 400

    ext = file.filename.rsplit('.', 1)[-1].lower()
    unique_name = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_name)
    file.save(filepath)

    avatar_url = f"/static/uploads/{unique_name}"

    db = get_db()
    cursor = db.cursor()
    cursor.execute("UPDATE users SET avatar_url=%s WHERE id=%s", (avatar_url, user_id))
    db.commit()
    cursor.close(); db.close()

    return jsonify({"avatar_url": avatar_url, "message": "Avatar updated"}), 200


# =================================================
# PRODUCT ROUTES (public)
# =================================================
@app.route('/api/products', methods=['GET'])
def get_products():
    import math
    category = request.args.get('category')
    search   = request.args.get('search')
    sort     = request.args.get('sort')
    page     = int(request.args.get('page', 1))
    limit    = int(request.args.get('limit', 8))
    offset   = (page - 1) * limit

    conditions = []
    params     = []

    if category:
        conditions.append('p.category_id = %s')
        params.append(category)
    if search:
        conditions.append('p.name LIKE %s')
        params.append(f"%{search}%")

    where = 'WHERE ' + ' AND '.join(conditions) if conditions else ''

    order_clause = 'ORDER BY p.created_at DESC'
    if sort == 'price_asc':
        order_clause = 'ORDER BY p.price ASC'
    elif sort == 'price_desc':
        order_clause = 'ORDER BY p.price DESC'
    elif sort == 'newest':
        order_clause = 'ORDER BY p.created_at DESC'

    base = f"""
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        {where}
    """

    count_sql = 'SELECT COUNT(*) AS total ' + base
    data_sql  = 'SELECT p.*, c.name AS category_name ' + base + ' ' + order_clause + ' LIMIT %s OFFSET %s'

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute(count_sql, params)
    total = cursor.fetchone()["total"]
    cursor.execute(data_sql, params + [limit, offset])
    products = cursor.fetchall()
    cursor.close(); db.close()

    return jsonify({
        "products":    products,
        "total":       total,
        "page":        page,
        "limit":       limit,
        "total_pages": math.ceil(total / limit) if total > 0 else 1
    }), 200


@app.route('/api/products/<int:pid>', methods=['GET'])
def get_product(pid):
    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("""
        SELECT p.*, c.name AS category_name
        FROM products p LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.id=%s
    """, (pid,))
    product = cursor.fetchone()
    cursor.close(); db.close()

    if not product:
        return jsonify({"error": "Product not found"}), 404
    return jsonify(product), 200


@app.route('/api/categories', methods=['GET'])
def get_categories():
    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM categories")
    cats = cursor.fetchall()
    cursor.close(); db.close()
    return jsonify(cats), 200


# =================================================
# PRODUCT ROUTES (admin only)
# =================================================
@app.route('/api/products', methods=['POST'])
@admin_required
def create_product():
    data = request.get_json()
    db = get_db()
    cursor = db.cursor()
    cursor.execute("""
        INSERT INTO products (name, description, price, stock, category_id, image_url)
        VALUES (%s,%s,%s,%s,%s,%s)
    """, (
        data['name'], data.get('description', ''), data['price'],
        data['stock'], data.get('category_id'), data.get('image_url', '')
    ))
    db.commit()
    new_id = cursor.lastrowid
    cursor.close(); db.close()
    return jsonify({"id": new_id, "message": "Product created"}), 201


@app.route('/api/products/<int:pid>', methods=['PUT'])
@admin_required
def update_product(pid):
    data = request.get_json()
    db = get_db()
    cursor = db.cursor()
    cursor.execute("""
        UPDATE products SET name=%s, description=%s, price=%s,
        stock=%s, category_id=%s, image_url=%s WHERE id=%s
    """, (
        data['name'], data.get('description', ''), data['price'],
        data['stock'], data.get('category_id'), data.get('image_url', ''), pid
    ))
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "Product updated"}), 200


@app.route('/api/products/<int:pid>', methods=['DELETE'])
@admin_required
def delete_product(pid):
    db = get_db()
    cursor = db.cursor()
    cursor.execute("DELETE FROM products WHERE id=%s", (pid,))
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "Product deleted"}), 200


# =================================================
# ORDER ROUTES (customer)
# =================================================
@app.route('/api/orders', methods=['POST'])
@jwt_required()
def create_order():
    user_id = get_jwt_identity()
    data = request.get_json()
    items = data.get('items', [])
    address = data.get('address')

    if not items or not address:
        return jsonify({"error": "Items and address are required"}), 400

    db = get_db()
    cursor = db.cursor(dictionary=True)

    # Step 1: validate stock for every item BEFORE making changes
    total_amount = 0
    validated_items = []
    for item in items:
        cursor.execute("SELECT * FROM products WHERE id=%s", (item['product_id'],))
        product = cursor.fetchone()
        if not product:
            cursor.close(); db.close()
            return jsonify({"error": f"Product {item['product_id']} not found"}), 400
        if product['stock'] < item['quantity']:
            cursor.close(); db.close()
            return jsonify({"error": f"Insufficient stock for {product['name']}"}), 400
        total_amount += float(product['price']) * item['quantity']
        validated_items.append((product, item['quantity']))

    # Step 2: create order
    cursor.execute(
        "INSERT INTO orders (user_id, total_amount, status, address) VALUES (%s,%s,%s,%s)",
        (user_id, total_amount, 'Pending', address)
    )
    db.commit()
    order_id = cursor.lastrowid

    # Step 3: create order_items and reduce stock (only after validation passed)
    for product, qty in validated_items:
        cursor.execute(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (%s,%s,%s,%s)",
            (order_id, product['id'], qty, product['price'])
        )
        cursor.execute(
            "UPDATE products SET stock = stock - %s WHERE id=%s",
            (qty, product['id'])
        )
    db.commit()

    # Step 4: fetch customer name for the notification message
    cursor.execute("SELECT name FROM users WHERE id=%s", (user_id,))
    customer_name = cursor.fetchone()['name']

    order_message = f"New order #{order_id} placed by {customer_name} — ₹{total_amount:.2f}"

    # Save one notification row per admin so it survives a page refresh
    cursor.execute(
        """INSERT INTO notifications (user_id, message, type)
           SELECT id, %s, 'order' FROM users WHERE role='admin'""",
        (order_message,)
    )
    db.commit()

    # Emit real-time event to every connected admin, instantly
    socketio.emit(
        'new_notification',
        {
            'message': order_message,
            'type': 'order',
            'order_id': order_id,
            'created_at': datetime.now(timezone.utc).isoformat()
        },
        room='admins'
    )

    # Bonus: low-stock alert — if any item dropped to 5 or below, alert admins too
    for product, qty in validated_items:
        remaining = product['stock'] - qty
        if remaining <= 5:
            alert_message = f"Low stock: {product['name']} — only {remaining} left"
            cursor.execute(
                """INSERT INTO notifications (user_id, message, type)
                   SELECT id, %s, 'alert' FROM users WHERE role='admin'""",
                (alert_message,)
            )
            db.commit()
            socketio.emit(
                'new_notification',
                {
                    'message': alert_message,
                    'type': 'alert',
                    'created_at': datetime.now(timezone.utc).isoformat()
                },
                room='admins'
            )
    cursor.close(); db.close()

    return jsonify({"order_id": order_id, "total_amount": total_amount, "message": "Order placed"}), 201


@app.route('/api/orders/my', methods=['GET'])
@jwt_required()
def my_orders():
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM orders WHERE user_id=%s ORDER BY ordered_at DESC", (user_id,))
    orders = cursor.fetchall()

    for order in orders:
        cursor.execute("""
            SELECT oi.*, p.name AS product_name
            FROM order_items oi JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id=%s
        """, (order['id'],))
        order['items'] = cursor.fetchall()

    cursor.close(); db.close()
    return jsonify(orders), 200


# =================================================
# ORDER ROUTES (admin)
# =================================================
@app.route('/api/orders', methods=['GET'])
@admin_required
def all_orders():
    import math
    page  = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 10))
    offset = (page - 1) * limit

    db = get_db()
    cursor = db.cursor(dictionary=True)

    cursor.execute('SELECT COUNT(*) AS total FROM orders')
    total = cursor.fetchone()["total"]

    cursor.execute("""
        SELECT o.*, u.name AS customer_name
        FROM orders o JOIN users u ON o.user_id = u.id
        ORDER BY o.ordered_at DESC
        LIMIT %s OFFSET %s
    """, (limit, offset))
    orders = cursor.fetchall()

    for order in orders:
        cursor.execute("""
            SELECT oi.*, p.name AS product_name
            FROM order_items oi JOIN products p ON oi.product_id = p.id
            WHERE oi.order_id=%s
        """, (order['id'],))
        order['items'] = cursor.fetchall()

    cursor.close(); db.close()
    return jsonify({
        "orders":      orders,
        "total":       total,
        "page":        page,
        "limit":       limit,
        "total_pages": math.ceil(total / limit) if total > 0 else 1
    }), 200


@app.route('/api/orders/<int:oid>/status', methods=['PUT'])
@admin_required
def update_order_status(oid):
    data = request.get_json()
    status = data.get('status')
    valid_statuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']
    if status not in valid_statuses:
        return jsonify({"error": "Invalid status"}), 400

    db = get_db()
    cursor = db.cursor()
    cursor.execute("UPDATE orders SET status=%s WHERE id=%s", (status, oid))
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "Status updated"}), 200


# =================================================
# NOTIFICATION ROUTES (Task 19)
# =================================================
@app.route('/api/notifications', methods=['GET'])
@jwt_required()
def get_notifications():
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute(
        "SELECT * FROM notifications WHERE user_id=%s ORDER BY created_at DESC LIMIT 10",
        (user_id,)
    )
    notifications = cursor.fetchall()
    cursor.close(); db.close()

    for n in notifications:
        n['is_read'] = bool(n['is_read'])
        if n.get('created_at'):
            n['created_at'] = n['created_at'].isoformat()

    return jsonify(notifications), 200


@app.route('/api/notifications/<int:nid>/read', methods=['PUT'])
@jwt_required()
def mark_notification_read(nid):
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        "UPDATE notifications SET is_read=TRUE WHERE id=%s AND user_id=%s",
        (nid, user_id)
    )
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "Marked as read"}), 200


@app.route('/api/notifications/read-all', methods=['PUT'])
@jwt_required()
def mark_all_notifications_read():
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        "UPDATE notifications SET is_read=TRUE WHERE user_id=%s",
        (user_id,)
    )
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "All marked as read"}), 200


@app.route('/api/notifications/<int:nid>', methods=['DELETE'])
@jwt_required()
def delete_notification(nid):
    user_id = get_jwt_identity()

    db = get_db()
    cursor = db.cursor()
    cursor.execute(
        "DELETE FROM notifications WHERE id=%s AND user_id=%s",
        (nid, user_id)
    )
    db.commit()
    cursor.close(); db.close()
    return jsonify({"message": "Notification deleted"}), 200


# =================================================
# IMAGE UPLOAD ROUTE (Task 14) — admin only
# =================================================
@app.route('/api/upload', methods=['POST'])
@admin_required
def upload_image():
    if 'image' not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files['image']

    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400

    if not allowed_file(file.filename):
        return jsonify({"error": "Invalid file type"}), 400

    ext = file.filename.rsplit('.', 1)[-1].lower()
    unique_name = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_name)
    file.save(filepath)

    image_url = f"/static/uploads/{unique_name}"
    return jsonify({"image_url": image_url}), 201


if __name__ == '__main__':
    socketio.run(app, debug=True, port=5000)
