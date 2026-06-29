# =========================
# about: imports & globals
# =========================
import traceback
import mysql.connector
from config import settings
import os
import secrets
from datetime import timedelta, datetime

from flask import Flask, jsonify, request
import mysql.connector

from passlib.hash import bcrypt
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
from flask_talisman import Talisman
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from flask import request, jsonify



from config import settings
DB_CONFIG = settings.db


# =========================
# about: app, security, CORS/HTTPS, JWT
# =========================
app = Flask(__name__)
app.config["PROPAGATE_EXCEPTIONS"] = True
app.config["DEBUG"] = True

# CORS for development (allow all). In production, restrict origins:
# CORS(app, resources={r"/*": {"origins": "https://your-frontend.example"}})
CORS(app)

IS_PROD = os.getenv("SMARTCART_ENV") == "prod"
Talisman(app, force_https=IS_PROD, content_security_policy=None)

# JWT config
app.config["JWT_SECRET_KEY"] = "change-this-to-a-long-random-string"    # <-- change in prod
app.config["JWT_ACCESS_TOKEN_EXPIRES"]  = timedelta(hours=8)             # 8h access token
app.config["JWT_REFRESH_TOKEN_EXPIRES"] = timedelta(days=30)             # 30d refresh token
jwt = JWTManager(app)



def get_db_connection():
    """Create and return a MySQL connection using config.py credentials."""
    cfg = settings.db
    connection = mysql.connector.connect(
        host=cfg["host"],
        user=cfg["user"],
        password=cfg["password"],
        database=cfg["database"],
        port=cfg["port"]
    )
    return connection

# =========================
# about: password helpers
# =========================
def hash_password(p: str) -> str:
    return bcrypt.hash(p)

def verify_password(p, h):
    return bcrypt.verify(p, h)

def _gen_pair_code() -> str:
    # 6 digits, zero-padded
    return f"{secrets.randbelow(1_000_000):06d}"

def _device_auth(conn):
    """Auth for cart/Pi requests via X-Device-Token header."""
    token = request.headers.get("X-Device-Token", "").strip()
    if not token:
        return None, ({"message": "missing X-Device-Token"}, 401)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT id, device_id, user_id, session_id FROM devices WHERE device_token=%s", (token,))
    row = cur.fetchone()
    cur.close()
    if not row or not row["user_id"] or not row["session_id"]:
        return None, ({"message": "invalid or unpaired device"}, 401)
    # heartbeat
    cur = conn.cursor()
    cur.execute("UPDATE devices SET last_seen=NOW() WHERE id=%s", (row["id"],))
    conn.commit(); cur.close()
    return row, None

# =========================
# about: health checks
# =========================
@app.get("/")
def home():
    return "SmartCart backend is running!"

@app.route("/test-db")
def test_db():
    try:
        connection = get_db_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT DATABASE();")
        db_name = cursor.fetchone()[0]
        connection.close()
        return jsonify({"connected_to": db_name})
    except Exception as e:
        import traceback
        traceback.print_exc() 
        return jsonify({"error": str(e)}), 500



# =========================
# about: authentication (register, login, me, refresh)
# =========================
@app.post("/auth/register")
@app.route("/auth/register", methods=["POST"])
def register():
    try:
        print("🚀 /auth/register route hit")
        data = request.get_json(silent=True) or {}
        name = (data.get("name") or "").strip()
        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""

        print("📩 Register request:", data)

        if not name or not email or not password:
            return jsonify({"message": "Missing fields"}), 400

        conn = mysql.connector.connect(**DB_CONFIG)
        cur = conn.cursor(dictionary=True)
        print("✅ Connected to DB")

        cur.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cur.fetchone():
            cur.close(); conn.close()
            print("⚠️ Email already exists")
            return jsonify({"message": "Email already exists"}), 409

        hashed_pw = bcrypt.hash(password)
        cur.execute(
            "INSERT INTO users (name, email, password_hash) VALUES (%s, %s, %s)",
            (name, email, hashed_pw)
        )
        print("🧱 Insert executed, committing…")
        conn.commit()
        print("💾 Commit done")

        cur.close(); conn.close()

        print("✅ User inserted successfully:", email)
        return jsonify({"message": "Account created successfully!"}), 201

    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"message": str(e)}), 500

@app.post("/auth/login")
@app.route("/auth/login", methods=["POST"])
def login():
    try:
        data = request.get_json(silent=True) or {}
        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""

        # Try DB connection
        print("Connecting to DB...")
        conn = mysql.connector.connect(**DB_CONFIG)
        print("Connected successfully")
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT id, password_hash, name, email, budget FROM users WHERE email=%s", (email,))
        row = cur.fetchone()
        cur.close()
        conn.close()

        print("DEBUG: login attempt for", email)
        print("DEBUG: row =", row)
        print("DEBUG: password entered =", password)

        if not row or not verify_password(password, row["password_hash"]):
            return {"message": "invalid credentials"}, 401

        access = create_access_token(identity=str(row["id"]))
        refresh = create_refresh_token(identity=str(row["id"]))
        return {
            "access_token": access,
            "refresh_token": refresh,
            "user": {
                "id": row["id"],
                "name": row["name"],
                "email": row["email"],
                "budget": float(row["budget"]) if row["budget"] is not None else 0.0
            },
        }

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"message": str(e)}, 500


@app.get("/me")
@jwt_required()
def me():
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT id, name, email, budget FROM users WHERE id=%s", (uid,))
    row = cur.fetchone()
    cur.close(); conn.close()
    if not row:
        return {}, 404
    row["budget"] = float(row["budget"]) if row["budget"] is not None else 0.0
    return row

# Refresh using the REFRESH token (works even if access token expired)
@app.post("/auth/refresh")
@jwt_required(refresh=True)
def refresh():
    uid = get_jwt_identity()
    return {"access_token": create_access_token(identity=str(uid))}


# =========================
# about: budget (user profile)
# =========================
@app.put("/me/budget")
@jwt_required()
def update_budget():
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    try:
        budget = float(data.get("budget"))
        assert budget >= 0
    except Exception:
        return {"message": "budget must be a non-negative number"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("UPDATE users SET budget=%s WHERE id=%s", (budget, uid))
    conn.commit()
    cur.close(); conn.close()
    return {"message": "budget updated", "budget": budget}


# =========================
# about: allergies (CRUD)
# =========================
@app.get("/allergies")
@jwt_required()
def list_allergies():
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT id, name FROM allergies WHERE user_id=%s ORDER BY id DESC", (uid,))
    rows = cur.fetchall()
    cur.close(); conn.close()
    return jsonify(rows)

@app.post("/allergies")
@jwt_required()
def add_allergy():
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return {"message": "name is required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("SELECT id FROM allergies WHERE user_id=%s AND LOWER(name)=LOWER(%s)", (uid, name))
    if cur.fetchone():
        cur.close(); conn.close()
        return {"message": "already exists"}, 409

    cur.execute("INSERT INTO allergies (user_id, name) VALUES (%s, %s)", (uid, name))
    conn.commit()
    new_id = cur.lastrowid
    cur.close(); conn.close()
    return {"id": new_id, "message": "created"}, 201

# Improved rename: allows "rename to same" and ignores same-record collisions
@app.put("/allergies/<int:allergy_id>")
@jwt_required()
def rename_allergy(allergy_id):
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return {"message": "name is required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()

    # verify row belongs to user
    cur.execute("SELECT name FROM allergies WHERE id=%s AND user_id=%s", (allergy_id, uid))
    row = cur.fetchone()
    if not row:
        cur.close(); conn.close()
        return {"message": "not found"}, 404

    current_name = row[0] or ""
    if current_name.lower() == name.lower():
        cur.close(); conn.close()
        return {"message": "no change"}, 200

    # uniqueness except same record
    cur.execute(
        "SELECT id FROM allergies WHERE user_id=%s AND LOWER(name)=LOWER(%s) AND id<>%s",
        (uid, name, allergy_id)
    )
    if cur.fetchone():
        cur.close(); conn.close()
        return {"message": "already exists"}, 409

    cur.execute("UPDATE allergies SET name=%s WHERE id=%s AND user_id=%s", (name, allergy_id, uid))
    conn.commit()
    cur.close(); conn.close()
    return {"message": "updated"}, 200

@app.delete("/allergies/<int:allergy_id>")
@jwt_required()
def delete_allergy(allergy_id):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("DELETE FROM allergies WHERE id=%s AND user_id=%s", (allergy_id, uid))
    conn.commit()
    deleted = cur.rowcount
    cur.close(); conn.close()
    return ({"message": "deleted"} if deleted else ({"message": "not found"}, 404))


# =========================
# about: products (barcode lookup)
# =========================
@app.get("/products/<barcode>")
def get_product(barcode):
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT barcode, name, price, allergens FROM products WHERE barcode=%s", (barcode,))
    row = cur.fetchone()
    cur.close(); conn.close()
    if not row:
        return {"message": "not found"}, 404
    allergens = [a.strip() for a in (row["allergens"] or "").split(",") if a.strip()]
    return {
        "barcode": row["barcode"],
        "name": row["name"],
        "price": float(row["price"]),
        "allergens": allergens
    }


# =========================
# about: shopping list (JWT)
# =========================
@app.get("/shopping-list")
@jwt_required()
def list_shopping_items():
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT id, item_name, quantity, is_checked
        FROM shopping_list_items
        WHERE user_id=%s
        ORDER BY created_at DESC
    """, (uid,))
    rows = cur.fetchall()
    cur.close(); conn.close()
    return jsonify(rows)

@app.post("/shopping-list")
@jwt_required()
def add_shopping_item():
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    item_name = (data.get("item_name") or "").strip()
    quantity = int(data.get("quantity") or 1)
    if not item_name or quantity <= 0:
        return {"message": "item_name and positive quantity required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO shopping_list_items (user_id, item_name, quantity)
        VALUES (%s, %s, %s)
    """, (uid, item_name, quantity))
    conn.commit()
    new_id = cur.lastrowid
    cur.close(); conn.close()
    return {"id": new_id, "message": "created"}, 201

@app.put("/shopping-list/<int:item_id>")
@jwt_required()
def update_shopping_item(item_id):
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    fields, values = [], []

    if "item_name" in data:
        name = str(data["item_name"]).strip()
        if not name:
            return {"message": "item_name cannot be empty"}, 400
        fields.append("item_name=%s"); values.append(name)

    if "quantity" in data:
        try:
            q = int(data["quantity"]); assert q > 0
            fields.append("quantity=%s"); values.append(q)
        except Exception:
            return {"message": "quantity must be positive int"}, 400

    if "is_checked" in data:
        fields.append("is_checked=%s"); values.append(bool(data["is_checked"]))

    if not fields:
        return {"message": "no fields to update"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    sql = f"UPDATE shopping_list_items SET {', '.join(fields)} WHERE id=%s AND user_id=%s"
    values.extend([item_id, uid])
    cur.execute(sql, tuple(values))
    conn.commit()
    changed = cur.rowcount
    cur.close(); conn.close()
    return ({"message": "updated"} if changed else ({"message": "item not found"}, 404))

@app.delete("/shopping-list/<int:item_id>")
@jwt_required()
def delete_shopping_item(item_id):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("DELETE FROM shopping_list_items WHERE id=%s AND user_id=%s", (item_id, uid))
    conn.commit()
    deleted = cur.rowcount
    cur.close(); conn.close()
    return ({"message": "deleted"} if deleted else ({"message": "not found"}, 404))


# =========================
# about: cart sessions & checkout (JWT)
# =========================
def _ensure_user_session(conn, uid):
    cur = conn.cursor()
    cur.execute("SELECT id FROM cart_sessions WHERE user_id=%s AND status='active' ORDER BY started_at DESC LIMIT 1", (uid,))
    row = cur.fetchone()
    if row:
        cur.close()
        return row[0], True
    cur.execute("INSERT INTO cart_sessions (user_id, status) VALUES (%s, 'active')", (uid,))
    conn.commit()
    sid = cur.lastrowid
    cur.close()
    return sid, False

@app.post("/cart/sessions")
@jwt_required()
def create_or_get_session():
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    sid, reused = _ensure_user_session(conn, uid)
    conn.close()
    return {"id": sid, "status": "active", "reused": reused}, (200 if reused else 201)

@app.get("/cart/sessions/<int:sid>")
@jwt_required()
def get_session_detail(sid):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)

    # verify session belongs to user
    cur.execute("SELECT id, user_id, status, started_at, ended_at FROM cart_sessions WHERE id=%s", (sid,))
    sess = cur.fetchone()
    if not sess or sess["user_id"] != uid:
        cur.close(); conn.close()
        return {"message": "not found"}, 404

    # items + product info
    cur.execute("""
        SELECT ci.id, ci.product_barcode AS barcode, p.name, ci.quantity, ci.price_each,
               (ci.quantity * ci.price_each) AS line_total, p.allergens
        FROM cart_items ci
        JOIN products p ON p.barcode = ci.product_barcode
        WHERE ci.session_id=%s
        ORDER BY ci.id DESC
    """, (sid,))
    items = cur.fetchall()

    # totals
    sub_total = sum(float(r["line_total"]) for r in items) if items else 0.0

    # user allergies -> warnings
    cur.execute("SELECT LOWER(name) AS name FROM allergies WHERE user_id=%s", (uid,))
    user_all = {r["name"] for r in cur.fetchall()}
    warnings = []
    for r in items:
        prod_all = {a.strip().lower() for a in (r["allergens"] or "").split(",") if a.strip()}
        hit = sorted(list(user_all & prod_all))
        if hit:
            warnings.append({"item_id": r["id"], "barcode": r["barcode"], "conflicts": hit})

    # budget & over_budget
    cur.execute("SELECT budget FROM users WHERE id=%s", (uid,))
    budget_row = cur.fetchone()
    budget = float(budget_row["budget"]) if (budget_row and budget_row["budget"] is not None) else 0.0
    over_budget = (sub_total > budget) if budget else False

    cur.close(); conn.close()
    return {
        "session": {"id": sess["id"], "status": sess["status"], "started_at": str(sess["started_at"]), "ended_at": str(sess["ended_at"]) if sess["ended_at"] else None},
        "items": [
            {
                "id": r["id"], "barcode": r["barcode"], "name": r["name"],
                "quantity": int(r["quantity"]),
                "price_each": float(r["price_each"]),
                "line_total": float(r["line_total"])
            } for r in items
        ],
        "sub_total": float(sub_total),
        "budget": float(budget),
        "over_budget": bool(over_budget),
        "warnings": warnings
    }

@app.post("/cart/sessions/<int:sid>/items")
@jwt_required()
def add_item_to_session(sid):
    uid = int(get_jwt_identity())
    data = request.get_json(silent=True) or {}
    barcode = (data.get("barcode") or "").strip()
    quantity = int(data.get("quantity") or 1)
    if not barcode or quantity <= 0:
        return {"message": "barcode and positive quantity required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)

    # verify session
    cur.execute("SELECT id, user_id, status FROM cart_sessions WHERE id=%s", (sid,))
    sess = cur.fetchone()
    if not sess or sess["user_id"] != uid:
        cur.close(); conn.close()
        return {"message": "session not found"}, 404
    if sess["status"] != "active":
        cur.close(); conn.close()
        return {"message": "session is not active"}, 409

    # product
    cur.execute("SELECT barcode, name, price, allergens FROM products WHERE barcode=%s", (barcode,))
    prod = cur.fetchone()
    if not prod:
        cur.close(); conn.close()
        return {"message": "product not found"}, 404

    # upsert item
    cur2 = conn.cursor()
    cur2.execute("SELECT id, quantity FROM cart_items WHERE session_id=%s AND product_barcode=%s", (sid, barcode))
    row = cur2.fetchone()
    if row:
        new_q = int(row[1]) + quantity
        cur2.execute("UPDATE cart_items SET quantity=%s, price_each=%s WHERE id=%s", (new_q, prod["price"], row[0]))
        item_id = row[0]
    else:
        cur2.execute(
            "INSERT INTO cart_items (session_id, product_barcode, quantity, price_each) VALUES (%s,%s,%s,%s)",
            (sid, barcode, quantity, prod["price"])
        )
        item_id = cur2.lastrowid
    conn.commit()
    cur2.close()

    # allergen hits
    cur.execute("SELECT LOWER(name) AS name FROM allergies WHERE user_id=%s", (uid,))
    user_all = {r["name"] for r in cur.fetchall()}
    prod_all = {a.strip().lower() for a in (prod["allergens"] or "").split(",") if a.strip()}
    hit = sorted(list(user_all & prod_all))

    # budget snapshot after add
    cur3 = conn.cursor()
    cur3.execute("SELECT SUM(quantity * price_each) FROM cart_items WHERE session_id=%s", (sid,))
    sub_total = float(cur3.fetchone()[0] or 0.0)
    cur3.close()

    cur.execute("SELECT budget FROM users WHERE id=%s", (uid,))
    budget_row = cur.fetchone()
    budget = float(budget_row["budget"]) if (budget_row and budget_row["budget"] is not None) else 0.0
    over_budget = (sub_total > budget) if budget else False

    cur.close(); conn.close()
    return {
        "message": "added",
        "item_id": item_id,
        "product": {"barcode": prod["barcode"], "name": prod["name"], "price_each": float(prod["price"])},
        "quantity_added": quantity,
        "allergen_hits": hit,
        "cart_sub_total": float(sub_total),
        "budget": float(budget),
        "over_budget": bool(over_budget)
    }, 201

@app.delete("/cart/sessions/<int:sid>/items/<int:item_id>")
@jwt_required()
def remove_cart_item(sid, item_id):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("SELECT user_id FROM cart_sessions WHERE id=%s", (sid,))
    row = cur.fetchone()
    if not row or int(row[0]) != uid:
        cur.close(); conn.close()
        return {"message": "session not found"}, 404

    cur.execute("DELETE FROM cart_items WHERE id=%s AND session_id=%s", (item_id, sid))
    conn.commit()
    deleted = cur.rowcount
    cur.close(); conn.close()
    return ({"message": "deleted"} if deleted else ({"message": "not found"}, 404))

@app.post("/cart/sessions/<int:sid>/finish")
@jwt_required()
def finish_session(sid):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    conn.start_transaction()
    cur = conn.cursor()

    cur.execute("SELECT user_id, status FROM cart_sessions WHERE id=%s FOR UPDATE", (sid,))
    row = cur.fetchone()
    if not row or int(row[0]) != uid:
        conn.rollback(); cur.close(); conn.close()
        return {"message": "session not found"}, 404
    if row[1] != "active":
        conn.rollback(); cur.close(); conn.close()
        return {"message": "session not active"}, 409

    cur.execute("SELECT SUM(quantity * price_each) FROM cart_items WHERE session_id=%s", (sid,))
    total = cur.fetchone()[0] or 0

    cur.execute("INSERT INTO purchases (user_id, total_price) VALUES (%s, %s)", (uid, total))
    purchase_id = cur.lastrowid

    cur.execute("SELECT product_barcode, quantity, price_each FROM cart_items WHERE session_id=%s", (sid,))
    for (barcode, qty, price_each) in cur.fetchall():
        cur.execute(
            "INSERT INTO purchase_items (purchase_id, product_barcode, quantity, price_each) VALUES (%s,%s,%s,%s)",
            (purchase_id, barcode, qty, price_each)
        )

    cur.execute("UPDATE cart_sessions SET status='finished', ended_at=NOW() WHERE id=%s", (sid,))
    conn.commit()
    cur.close(); conn.close()
    return {"message": "finished", "purchase_id": purchase_id, "total": float(total)}


# =========================
# about: purchases (history + detail)
# =========================
@app.get("/purchases")
@jwt_required()
def list_purchases():
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT id, total_price, purchased_at
        FROM purchases
        WHERE user_id=%s
        ORDER BY purchased_at DESC
    """, (uid,))
    rows = cur.fetchall()
    cur.close(); conn.close()
    return [
        {"id": r["id"], "total_price": float(r["total_price"]) if r["total_price"] is not None else 0.0,
         "purchased_at": str(r["purchased_at"])} for r in rows
    ]

@app.get("/purchases/<int:pid>")
@jwt_required()
def purchase_detail(pid):
    uid = int(get_jwt_identity())
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT id, user_id, total_price, purchased_at FROM purchases WHERE id=%s", (pid,))
    head = cur.fetchone()
    if not head or head["user_id"] != uid:
        cur.close(); conn.close()
        return {"message": "not found"}, 404

    cur.execute("""
        SELECT pi.id, pi.product_barcode AS barcode, p.name, pi.quantity, pi.price_each,
               (pi.quantity * pi.price_each) AS line_total
        FROM purchase_items pi
        LEFT JOIN products p ON p.barcode = pi.product_barcode
        WHERE pi.purchase_id=%s
        ORDER BY pi.id
    """, (pid,))
    items = cur.fetchall()
    cur.close(); conn.close()

    return {
        "id": head["id"],
        "total_price": float(head["total_price"]) if head["total_price"] is not None else 0.0,
        "purchased_at": str(head["purchased_at"]),
        "items": [
            {
                "id": r["id"], "barcode": r["barcode"], "name": r["name"],
                "quantity": int(r["quantity"]),
                "price_each": float(r["price_each"]),
                "line_total": float(r["line_total"])
            } for r in items
        ]
    }


# =========================
# about: error handlers (JSON responses)
# =========================
@app.errorhandler(HTTPException)
def handle_http(e):
    return {"message": e.description or e.name}, e.code

@app.errorhandler(Exception)
def handle_any(e):
    # keep it generic to avoid leaking internals (change for debugging if needed)
    return {"message": "internal server error"}, 500

# --- USER makes a short pairing code (JWT) ---
@app.post("/device/pair/code")
@jwt_required()
def make_pair_code():
    uid = int(get_jwt_identity())
    code = _gen_pair_code()
    expires = datetime.utcnow() + timedelta(minutes=5)
    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor()
    cur.execute("INSERT INTO pairing_codes (user_id, code, expires_at) VALUES (%s,%s,%s)",
                (uid, code, expires))
    conn.commit()
    cur.close(); conn.close()
    return {"code": code, "expires_at_utc": expires.isoformat() + "Z"}, 201

# --- DEVICE claims the code, gets device_token + session (PUBLIC) ---
@app.post("/device/pair")
def device_pair():
    data = request.get_json(silent=True) or {}
    device_id = (data.get("device_id") or "").strip()
    code = (data.get("code") or "").strip()
    if not device_id or not code:
        return {"message": "device_id and code required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT id, user_id, expires_at, is_used FROM pairing_codes WHERE code=%s", (code,))
    row = cur.fetchone()
    if (not row) or row["is_used"] or (row["expires_at"] < datetime.utcnow()):
        cur.close(); conn.close()
        return {"message": "invalid or expired code"}, 400

    uid = int(row["user_id"])
    sid, _ = _ensure_user_session(conn, uid)   # reuse/create active session

    device_token = secrets.token_hex(16)
    cur2 = conn.cursor()
    cur2.execute("SELECT id FROM devices WHERE device_id=%s", (device_id,))
    exist = cur2.fetchone()
    if exist:
        cur2.execute("""UPDATE devices
                        SET device_token=%s, user_id=%s, session_id=%s, last_seen=NOW()
                        WHERE device_id=%s""",
                     (device_token, uid, sid, device_id))
    else:
        cur2.execute("""INSERT INTO devices (device_id, device_token, user_id, session_id)
                        VALUES (%s,%s,%s,%s)""",
                     (device_id, device_token, uid, sid))
    conn.commit(); cur2.close()

    # burn the code
    cur3 = conn.cursor()
    cur3.execute("UPDATE pairing_codes SET is_used=1 WHERE id=%s", (row["id"],))
    conn.commit()
    cur.close(); cur3.close(); conn.close()

    return {"device_token": device_token, "session_id": sid, "user_id": uid}, 201


@app.get("/device/shopping-list")
def device_shopping_list():
    """Allow Raspberry Pi to fetch the paired user's shopping list via device token."""
    device_token = request.headers.get("X-Device-Token")
    if not device_token:
        return jsonify({"message": "Missing device token"}), 401

    conn = mysql.connector.connect(**DB_CONFIG)
    cur = conn.cursor(dictionary=True)

    # verify device exists and paired
    cur.execute("SELECT user_id FROM devices WHERE device_token=%s", (device_token,))
    dev = cur.fetchone()
    if not dev or not dev["user_id"]:
        cur.close(); conn.close()
        return jsonify({"message": "Invalid or unpaired device"}), 401

    uid = int(dev["user_id"])

    # fetch user's shopping list items
    cur.execute("""
        SELECT item_name, quantity, COALESCE(price_each, 0.0) AS price_each
        FROM shopping_list_items
        WHERE user_id=%s
        ORDER BY created_at DESC
    """, (uid,))
    rows = cur.fetchall()
    cur.close(); conn.close()

    return jsonify([
        {
            "name": r["item_name"],
            "quantity": int(r["quantity"]),
            "price_each": float(r["price_each"])
        }
        for r in rows
    ])


# --- DEVICE scans a barcode (uses X-Device-Token) ---
@app.post("/device/scan")
def device_scan():
    data = request.get_json(silent=True) or {}
    barcode = (data.get("barcode") or "").strip()
    quantity = int(data.get("quantity") or 1)
    if not barcode or quantity <= 0:
        return {"message": "barcode and positive quantity required"}, 400

    conn = mysql.connector.connect(**DB_CONFIG)
    dev, err = _device_auth(conn)
    if err:
        conn.close()
        return err
    uid = int(dev["user_id"]); sid = int(dev["session_id"])

    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT barcode, name, price, allergens FROM products WHERE barcode=%s", (barcode,))
    prod = cur.fetchone()
    if not prod:
        cur.close(); conn.close()
        return {"message": "product not found"}, 404

    # upsert cart line
    cur2 = conn.cursor()
    cur2.execute("SELECT id, quantity FROM cart_items WHERE session_id=%s AND product_barcode=%s", (sid, barcode))
    row = cur2.fetchone()
    if row:
        new_q = int(row[1]) + quantity
        cur2.execute("UPDATE cart_items SET quantity=%s, price_each=%s WHERE id=%s",
                     (new_q, prod["price"], row[0]))
        item_id = row[0]
    else:
        cur2.execute("""INSERT INTO cart_items (session_id, product_barcode, quantity, price_each)
                        VALUES (%s,%s,%s,%s)""",
                     (sid, barcode, quantity, prod["price"]))
        item_id = cur2.lastrowid
    conn.commit(); cur2.close()

    # allergy + budget snapshot
    cur.execute("SELECT LOWER(name) AS name FROM allergies WHERE user_id=%s", (uid,))
    user_all = {r["name"] for r in cur.fetchall()}
    prod_all = {a.strip().lower() for a in (prod["allergens"] or "").split(",") if a.strip()}
    hit = sorted(list(user_all & prod_all))

    cur3 = conn.cursor()
    cur3.execute("SELECT SUM(quantity * price_each) FROM cart_items WHERE session_id=%s", (sid,))
    sub_total = float(cur3.fetchone()[0] or 0.0)
    cur3.close()

    cur.execute("SELECT budget FROM users WHERE id=%s", (uid,))
    b = cur.fetchone()
    budget = float(b["budget"]) if (b and b["budget"] is not None) else 0.0
    over_budget = (sub_total > budget) if budget else False

    cur.close(); conn.close()
    return {
        "message": "added",
        "session_id": sid,
        "item_id": item_id,
        "product": {"barcode": prod["barcode"], "name": prod["name"], "price_each": float(prod["price"])},
        "quantity_added": quantity,
        "allergen_hits": hit,
        "cart_sub_total": float(sub_total),
        "budget": float(budget),
        "over_budget": bool(over_budget)
    }, 201

# --- DEVICE cart snapshot (uses X-Device-Token) ---
@app.get("/device/cart")
def device_cart():
    conn = mysql.connector.connect(**DB_CONFIG)
    dev, err = _device_auth(conn)
    if err:
        conn.close()
        return err
    uid = int(dev["user_id"]); sid = int(dev["session_id"])
    cur = conn.cursor(dictionary=True)

    cur.execute("SELECT id, user_id, status FROM cart_sessions WHERE id=%s", (sid,))
    sess = cur.fetchone()
    if not sess or sess["user_id"] != uid:
        cur.close(); conn.close()
        return {"message": "not found"}, 404

    cur.execute("""
        SELECT ci.id, ci.product_barcode AS barcode, p.name, ci.quantity, ci.price_each,
               (ci.quantity * ci.price_each) AS line_total, p.allergens
        FROM cart_items ci
        JOIN products p ON p.barcode = ci.product_barcode
        WHERE ci.session_id=%s
        ORDER BY ci.id DESC
    """, (sid,))
    items = cur.fetchall()
    sub_total = sum(float(r["line_total"]) for r in items) if items else 0.0

    cur.execute("SELECT LOWER(name) AS name FROM allergies WHERE user_id=%s", (uid,))
    user_all = {r["name"] for r in cur.fetchall()}
    warnings = []
    for r in items:
        prod_all = {a.strip().lower() for a in (r["allergens"] or "").split(",") if a.strip()}
        hit = sorted(list(user_all & prod_all))
        if hit:
            warnings.append({"item_id": r["id"], "barcode": r["barcode"], "conflicts": hit})

    cur.execute("SELECT budget FROM users WHERE id=%s", (uid,))
    b = cur.fetchone()
    budget = float(b["budget"]) if (b and b["budget"] is not None) else 0.0
    over_budget = (sub_total > budget) if budget else False

    cur.close(); conn.close()
    return {
        "session": {"id": sess["id"], "status": sess["status"]},
        "items": [
            {"id": r["id"], "barcode": r["barcode"], "name": r["name"],
             "quantity": int(r["quantity"]), "price_each": float(r["price_each"]),
             "line_total": float(r["line_total"])} for r in items
        ],
        "sub_total": float(sub_total),
        "budget": float(budget),
        "over_budget": bool(over_budget),
        "warnings": warnings
    }

@app.post("/device/cart/finish")
def device_finish_checkout():
    conn = mysql.connector.connect(**DB_CONFIG)
    dev, err = _device_auth(conn)
    if err:
        conn.close()
        return err

    uid = int(dev["user_id"])
    sid = int(dev["session_id"])

    cur = conn.cursor()

    cur.execute("SELECT user_id, status FROM cart_sessions WHERE id=%s FOR UPDATE", (sid,))
    row = cur.fetchone()
    if not row or int(row[0]) != uid:
        conn.rollback(); cur.close(); conn.close()
        return {"message": "session not found"}, 404
    if row[1] != "active":
        conn.rollback(); cur.close(); conn.close()
        return {"message": "session not active"}, 409

    cur.execute("SELECT SUM(quantity * price_each) FROM cart_items WHERE session_id=%s", (sid,))
    total = float(cur.fetchone()[0] or 0.0)

    cur.execute("INSERT INTO purchases (user_id, total_price) VALUES (%s, %s)", (uid, total))
    purchase_id = cur.lastrowid

    cur.execute("SELECT product_barcode, quantity, price_each FROM cart_items WHERE session_id=%s", (sid,))
    for (barcode, qty, price_each) in cur.fetchall():
        cur.execute(
            "INSERT INTO purchase_items (purchase_id, product_barcode, quantity, price_each) VALUES (%s,%s,%s,%s)",
            (purchase_id, barcode, qty, price_each)
        )

    cur.execute("UPDATE cart_sessions SET status='finished', ended_at=NOW() WHERE id=%s", (sid,))

    conn.commit()
    cur.close()
    conn.close()

    return {"message": "finished", "purchase_id": purchase_id, "total": total}, 200

@app.get("/device/profile")
def device_profile():
    """Return budget, allergies, and shopping list for the paired device."""
    conn = mysql.connector.connect(**DB_CONFIG)
    dev, err = _device_auth(conn)
    if err:
        conn.close()
        return err

    uid = int(dev["user_id"])
    cur = conn.cursor(dictionary=True)

    cur.execute("SELECT budget FROM users WHERE id=%s", (uid,))
    row = cur.fetchone()
    budget = float(row["budget"]) if row and row["budget"] is not None else 0.0

    cur.execute("SELECT name FROM allergies WHERE user_id=%s", (uid,))
    allergies = [a["name"] for a in cur.fetchall()]

    cur.execute("""
        SELECT item_name
        FROM shopping_list_items
        WHERE user_id=%s
        ORDER BY created_at DESC
    """, (uid,))
    shopping = [row["item_name"] for row in cur.fetchall()]

    cur.close()
    conn.close()

    return {
        "budget": budget,
        "allergies": allergies,
        "shopping_list": shopping
    }

# =========================
# about: run last
# =========================
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)



