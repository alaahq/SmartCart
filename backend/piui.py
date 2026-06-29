# ===============================
# Imports
# ===============================

import tkinter as tk
from tkinter import ttk, messagebox, simpledialog
from PIL import Image, ImageTk
from pathlib import Path
import requests
import urllib.request
import json
import uuid
DEVICE_ID = hex(uuid.getnode())[2:]

# ===============================
# Colors / Theme
# ===============================

PRIMARY   = "#2F5D53"
ACCENT    = "#BDD7D2"
LIGHT     = "#E8F2F0"
TEXT      = "#333333"
WHITE     = "#FFFFFF"
GREEN     = "#4CAF50"
RED       = "#FF4D4D"
HOVER_RED = "#D93636"
BTN_BG    = "#F8F8F8"
FONT_FAMILY = "Montserrat"
ACTIVE_BG = "#2F5D53"
ACTIVE_FG = "white"
INACTIVE_BG = "#BDD7D2"
INACTIVE_FG = "#2F5D53"

# ===============================
# ALLERGENS
# ===============================

ALLERGEN_NORMALIZE = {
    "milk": "milk",
    "eggs": "eggs",
    "fish": "fish",
    "shellfish": "shellfish",
    "tree nuts": "tree nuts",
    "peanuts": "peanuts",
    "wheat": "wheat",
    "soybeans": "soybeans",
    "sesame": "sesame",
    "mustard": "mustard"
}


# ===============================
# GLOBALS & CORE CONSTANTS
# ===============================

# Backend server address 
# BACKEND_BASE_URL = "http://172.16.182.213:5000"
BACKEND_BASE_URL = "http://192.168.8.102:5000"

# Where the Pi stores its device token (after pairing)
DEVICE_TOKEN_PATH = Path.home() / ".smartcart_device_token"

# Dictionary to store row metadata
row_meta = {}

# Dictionary to store overlay widgets
row_widgets = {}

# Cart total
cart_total = 0.0

# User budget
user_budget = 0.0

# User allergy list
user_allergies = []

# Shopping list items from app
shopping_list_items = []

# Scanned and Unscanned
current_filter = "all"

# ===============================
# Groceries Masterlist
# ===============================

# Path to grocery list
MASTERLIST_CSV = Path("./backend/groceries.csv")

# Dictionary barcode: {name, price, allergens}
PRODUCTS_BY_BARCODE = {}


# ===============================
# Grocery List loader
# ===============================

import csv

def load_masterlist():
    """
    Loads the grocery masterlist from a CSV file into PRODUCTS_BY_BARCODE.
    Expected columns:
    Barcode, Item, Price_per_each, Price_per_kg, Price_per_pack,
    Allergens,
    Milk, Eggs, Fish, Shellfish, Tree nuts, Peanuts, Wheat, Soybeans, Sesame, Mustard
    """
    global PRODUCTS_BY_BARCODE
    PRODUCTS_BY_BARCODE = {}

    if not MASTERLIST_CSV.exists():
        print(f"⚠️ Masterlist not found: {MASTERLIST_CSV}")
        return

    print(f"📖 Loading masterlist from: {MASTERLIST_CSV}")


    with MASTERLIST_CSV.open(newline='', encoding='utf-8') as csvfile:
        reader = csv.DictReader(csvfile)
        for row in reader:
            barcode = (row.get("Barcode") or "").strip()
            if not barcode:
                continue

            # --- NAME ---
            name = (
                row.get("Item") or row.get("\ufeffItem")
                or "").strip() or f"Item {barcode}"

            # --- PRICE ---
            def to_float(x):
                try:
                    return float(x)
                except:
                    return 0.0

            price_each = to_float(row.get("Price_per_each"))
            price_pack = to_float(row.get("Price_per_pack"))
            price_kg   = to_float(row.get("Price_per_kg"))

            # Priority: each → pack → kg
            price = price_each or price_pack or price_kg or 0.0

            # --- ALLERGENS ---
            allergens_list = []

            # Column “Allergens” (comma-separated)
            allergen_str = (row.get("Allergens") or "").strip()
            if allergen_str and allergen_str.upper() != "NONE":
                allergens_list.extend([
                    a.strip()
                    for a in allergen_str.split(",")
                    if a.strip()
                ])

            # TRUE/FALSE allergen flags
            allergen_flag_columns = [
                "Milk", "Eggs", "Fish", "Shellfish",
                "Tree nuts", "Peanuts", "Wheat",
                "Soybeans", "Sesame", "Mustard"
            ]

            for col in allergen_flag_columns:
                val = (row.get(col) or "").strip().upper()
                if val == "TRUE" and col not in allergens_list:
                    allergens_list.append(col)

            # Store product
            PRODUCTS_BY_BARCODE[barcode] = {
                "name": name,
                "price": price,
                "allergens": allergens_list
            }
    print("Loaded barcodes:", list(PRODUCTS_BY_BARCODE.keys())[:10])
    print("Total loaded:", len(PRODUCTS_BY_BARCODE))

    print(f"✅ Masterlist loaded. {len(PRODUCTS_BY_BARCODE)} items available.\n")

def lookup_local_product(barcode: str):
    """Return product dict from masterlist or None."""
    print("Looking up barcode:", repr(barcode))
    barcode = (barcode or "").strip()
    if not barcode:
        return None
    product = PRODUCTS_BY_BARCODE.get(barcode)
    print("Lookup result:", product)
    return product

# ===============================
# BACKEND COMMUNICATION HELPERS
# ===============================

# ---------- Device Token Handling ----------

def save_device_token(token: str):
    """Save device token to file."""
    try:
        DEVICE_TOKEN_PATH.write_text(token.strip())
        print("💾 Device token saved.")
    except Exception as e:
        print("Error saving device token:", e)

def load_device_token() -> str:
    """Load device token from file, or return empty string."""
    try:
        if DEVICE_TOKEN_PATH.exists():
            return DEVICE_TOKEN_PATH.read_text().strip()
    except:
        pass
    return ""

def device_headers():
    """Headers for authenticated device requests."""
    token = load_device_token()
    return {"X-Device-Token": token} if token else {}

# ---------- Test Connection ----------

def test_connection():
    """Test if backend is online."""
    try:
        r = requests.get(f"{BACKEND_BASE_URL}/", timeout=4)
        if r.status_code == 200:
            messagebox.showinfo("Connection", "Backend is ONLINE.")
        else:
            messagebox.showerror("Connection", "Backend responded but not OK.")
    except Exception as e:
        messagebox.showerror("Connection", f"Error: {e}")

# ---------- Shopping List Display ----------

def update_shopping_list_display(items):
    """
    items: list of product names from backend shopping list.
    We store them in shopping_list_items, and keep the label
    for the scanned/unscanned summary.
    """
    global shopping_list_items

    if not items:
        shopping_list_items = []
    else:
        shopping_list_items = [i.strip().lower() for i in items if i.strip()]

    update_cart_summary()

from difflib import get_close_matches

def load_shopping_list_into_table():
    """
    Load each shopping list item as an unscanned row.
    Uses fuzzy matching to find allergens from masterlist.
    """
    for title in shopping_list_items:
        name = title.strip().lower()
        if not name:
            continue

        existing = find_row_by_name(name)
        if existing:
            continue

        product = lookup_local_product(name)

        if not product:
            names = [p["name"].lower() for p in PRODUCTS_BY_BARCODE.values()]
            match = get_close_matches(name, names, n=1, cutoff=0.6)

            if match:
                for bc, pdata in PRODUCTS_BY_BARCODE.items():
                    if pdata["name"].lower() == match[0]:
                        product = pdata
                        break

        allergens = product.get("allergens", []) if product else []

        hits = []
        normalized_user = [u.lower() for u in user_allergies]

        for a in allergens:
            if a.lower() in normalized_user:
                hits.append(a)

        insert_row(
            name=name,
            price=0.0,
            qty=1,
            allergens=allergens,
            hits=hits,
            scanned=False
        )

# ---------- Pairing ----------

def pair_with_user():
    root.update_idletasks()

    win = tk.Toplevel(root)
    win.title("Pair Cart")
    win.geometry("350x350")
    win.config(bg=WHITE)

    win.transient(root)
    win.lift()

    for iid, w in row_widgets.items():
        try:
            w["qty_frame"].place_forget()
            w["remove_btn"].place_forget()
        except:
            pass

    tk.Label(
        win,
        text="Enter Pairing Code",
        font=(FONT_FAMILY, 14, "bold"),
        bg=WHITE
    ).pack(pady=15)

    code_entry = tk.Entry(
        win,
        font=(FONT_FAMILY, 15, "bold"),
        justify="center"
    )
    code_entry.pack(pady=10)

    # ---------------- NUMERIC KEYPAD ----------------
    keypad = tk.Frame(win, bg=WHITE)
    keypad.pack(pady=5)

    def press(n):
        current = code_entry.get()
        if len(current) < 6:
            code_entry.insert(tk.END, str(n))

    def back():
        current = code_entry.get()
        code_entry.delete(0, tk.END)
        code_entry.insert(0, current[:-1])

    btn_cfg = {
        "width": 2,
        "height": 1,
        "font": (FONT_FAMILY, 16, "bold"),
        "bg": ACCENT,
        "fg": PRIMARY,
        "relief": "flat",
        "cursor": "hand2"
    }

    nums = [
        (1,0,0), (2,0,1), (3,0,2),
        (4,1,0), (5,1,1), (6,1,2),
        (7,2,0), (8,2,1), (9,2,2),
    ]
    for num, r, c in nums:
        btn = tk.Button(keypad, text=str(num), **btn_cfg)
        btn.grid(row=r, column=c, padx=1, pady=1)
        btn.bind("<Button-1>", lambda e, n=num: (press(n), e.widget.focus_set()))

    back_btn = tk.Button(keypad, text="⌫", **btn_cfg)
    back_btn.grid(row=3, column=0, padx=1, pady=1)
    back_btn.bind("<Button-1>", lambda e: (back(), e.widget.focus_set()))

    zero_btn = tk.Button(keypad, text="0", **btn_cfg)
    zero_btn.grid(row=3, column=1, padx=1, pady=1)
    zero_btn.bind("<Button-1>", lambda e: (press(0), e.widget.focus_set()))

    # ---------------- SUBMIT PAIRING CODE ----------------
    def submit_code():
        print("DEBUG: Submit button pressed")
        code = code_entry.get().strip()
        if len(code) != 6:
            messagebox.showerror("Error", "Pairing code must be 6 digits.")
            return

        try:
            DEVICE_ID = str(uuid.uuid4())

            r = requests.post(
                f"{BACKEND_BASE_URL}/device/pair",
                json={"device_id": DEVICE_ID, "code": code},
                timeout=6,
            )
            print("PAIR RESPONSE:", r.status_code, r.text)

            if r.status_code in (200, 201):
                data = r.json()
                save_device_token(data.get("device_token"))

            # -------- fetch profile --------
            profile = fetch_user_profile()
            if profile:

                print("DEBUG: Clearing cart for new user")
                global cart_total
                cart_total = 0.0

                # Explicitly hide widgets
                for w in row_widgets.values():
                    try:
                        w["qty_frame"].place_forget()
                        w["remove_btn"].place_forget()
                    except:
                        pass

                row_meta.clear()
                row_widgets.clear()
                table.delete(*table.get_children())
                placeholder_label.place(relx=0.5, rely=0.5, anchor="center")

                refresh_totals()
                update_cart_summary()
                root.update_idletasks()

                print("DEBUG: Cart cleared, loading new data")

                update_shopping_list_display(profile.get("shopping_list", []))
                load_shopping_list_into_table()

                messagebox.showinfo("Success", "Cart paired successfully!")
                win.destroy()
            else:
                messagebox.showerror("Error", r.text)

        except Exception as e:
            messagebox.showerror("Error", str(e))

    submit_btn = tk.Button(
        win,
        text="PAIR",
        bg=ACCENT,
        fg=PRIMARY,
        font=(FONT_FAMILY, 12, "bold"),
        command=submit_code,
        cursor="hand2",
        relief="flat"
    )
    submit_btn.pack(pady=10)
    win.focus_set()

# ---------- Send Scan to Backend ----------

def send_scan_to_backend(barcode: str, qty: int = 1):
    """
    Sends scanned or manually added items to the backend.
    The backend will:
    - Add to cart_items
    - Check allergens
    - Check budget
    """
    if not load_device_token():
        print("⚠️ Cannot send scan: device not paired.")
        return None

    try:
        payload = {"barcode": barcode, "quantity": qty}
        r = requests.post(
            f"{BACKEND_BASE_URL}/device/scan",
            headers=device_headers(),
            json=payload,
            timeout=6
        )
        print("DEBUG /device/scan:", r.status_code, r.text)
        if r.status_code in (200, 201):
            return r.json()
        return None
    except Exception as e:
        print("Scan error:", e)
        return None

# ---------- Fetch Device Cart State (if needed) ----------

def get_cart_state():
    """
    Returns cart session + items from backend.
    Used rarely (mainly after reloading UI).
    """
    try:
        r = requests.get(
            f"{BACKEND_BASE_URL}/device/cart",
            headers=device_headers(),
            timeout=5
        )
        if r.status_code == 200:
            return r.json()
    except Exception as e:
        print("Error fetching cart:", e)
    return None

# ---------- Checkout ----------

def finish_checkout_backend():
    """
    Calls /device/cart/finish and returns:
      - purchase_id
      - total
    """
    if not load_device_token():
        messagebox.showerror("Checkout", "Device not paired.")
        return None

    try:
        r = requests.post(
            f"{BACKEND_BASE_URL}/device/cart/finish",
            headers=device_headers(),
            timeout=10
        )
        print("DEBUG /device/cart/finish:", r.status_code, r.text)

        if r.status_code == 200:
            return r.json()

        messagebox.showerror("Checkout", f"Checkout failed.\n{r.text}")
        return None

    except Exception as e:
        messagebox.showerror("Checkout", f"Error: {e}")
        return None

# ===============================
# ITEM / TABLE CORE LOGIC
# ===============================

def base_label(name: str, scanned: bool):
    """
    Adds a colored circle before the name:
    🟢 for scanned (backend), ⚪ for local.
    """
    circle = "\u26AB" if scanned else "\u26AA"
    return f"{circle} {name}"

#==============================================================

def find_row_by_name(name: str):
    """Find row by the item’s base (un-decorated) name."""
    for iid, meta in row_meta.items():
        if meta["base_name"].lower() == name.lower():
            return iid
    return None

#==============================================================

def insert_row(name: str, price: float, qty: int = 1,
               allergens=None, hits=None, scanned=False):

    global cart_total
    name = name.strip().lower()


    if allergens is None:
        allergens = []
    if hits is None:
        hits = []

    if not table.get_children():
        placeholder_label.place_forget()

    label = base_label(name, scanned)

    allergy_text = ""
    if hits:
        allergy_text = f"⚠ {', '.join(hits)}"

    iid = table.insert(
        "", "end",
        values=(label, qty, f"{price:.2f}", allergy_text)
    )

    if hits:
        table.tag_configure("allergen", foreground="red")
        table.item(iid, tags=("allergen",))

    in_shopping_list = False
    for sl_name in shopping_list_items:
        if name.lower() == sl_name.lower():
            in_shopping_list = True
            break


    if in_shopping_list:
        table.tag_configure("shoplist", background="#F0FFF0")
        table.item(iid, tags=("shoplist",))

    row_meta[iid] = {
        "base_name": name,
        "price": float(price),
        "quantity": int(qty),
        "allergens": allergens,
        "hits": hits,
        "scanned": scanned,
        "detached": False
    }

    cart_total += price * qty
    refresh_totals()
    add_row_controls(iid)
    layout_row_controls()
    update_cart_summary()
    return iid

#==============================================================

def add_row_controls(iid):
    """
    Create the quantity +/- frame and the delete button for a row.
    These are overlaid on top of the Treeview using .place(), not embedded.
    """
    if iid in row_widgets:
        return

    fw = {}

    # Quantity frame with - [qty] +
    qty_frame = tk.Frame(table, bg=WHITE)

    minus_btn = tk.Button(
        qty_frame, text="-",
        bg=BTN_BG, fg=PRIMARY,
        font=(FONT_FAMILY, 10, "bold"),
        width=2, relief="flat",
        command=lambda i=iid: update_quantity(i, -1)
    )
    qty_lbl = tk.Label(
        qty_frame,
        text=str(row_meta[iid]["quantity"]),
        bg=WHITE,
        fg=PRIMARY,
        width=3,
        font=(FONT_FAMILY, 12, "bold")
    )
    plus_btn = tk.Button(
        qty_frame, text="+",
        bg=ACCENT, fg=PRIMARY,
        font=(FONT_FAMILY, 10, "bold"),
        width=2, relief="flat",
        command=lambda i=iid: update_quantity(i, +1)
    )

    minus_btn.pack(side="left", padx=2)
    qty_lbl.pack(side="left")
    plus_btn.pack(side="left", padx=2)

    remove_btn = tk.Button(
        table,
        text="X",
        bg=RED,
        fg="white",
        font=(FONT_FAMILY, 9, "bold"),
        width=2,
        relief="flat",
        cursor="hand2",
        command=lambda i=iid: remove_item(i)
    )

    fw["qty_frame"] = qty_frame
    fw["qty_lbl"] = qty_lbl
    fw["minus_btn"] = minus_btn
    fw["plus_btn"] = plus_btn
    fw["remove_btn"] = remove_btn

    row_widgets[iid] = fw

#==============================================================
    
def layout_row_controls():
    col_qty = "#2"      # Quantity column
    col_allergy = "#4"  # Allergy column

    for iid, meta in row_meta.items():
        w = row_widgets.get(iid)
        if not w:
            continue
        if not table.exists(iid):
            w["qty_frame"].place(x=-2000, y=-2000)
            w["remove_btn"].place(x=-2000, y=-2000)
            continue

        bbox_qty = table.bbox(iid, col_qty)
        bbox_allergy = table.bbox(iid, col_allergy)

        if not bbox_qty or not bbox_allergy:
            w["qty_frame"].place(x=-2000, y=-2000)
            w["remove_btn"].place(x=-2000, y=-2000)
            continue

        xq, yq, wq, hq = bbox_qty
        xa, ya, wa, ha = bbox_allergy

        composite_w = 80
        qx = xq + (wq - composite_w) // 2
        qy = yq + (hq - 24) // 2
        w["qty_frame"].place(x=qx, y=qy)
        
        rx = xa + wa - 24
        ry = ya + (ha - 20) // 2
        w["remove_btn"].place(x=rx, y=ry)
        w["remove_btn"].lift()


#==============================================================

def update_quantity(iid, delta: int):
    """Increase or decrease quantity and refresh overlays."""
    global cart_total

    if iid not in row_meta:
        return

    meta = row_meta[iid]
    new_qty = meta["quantity"] + delta

    if new_qty < 1:
        remove_item(iid)
        return

    cart_total -= meta["price"] * meta["quantity"]
    meta["quantity"] = new_qty
    cart_total += meta["price"] * new_qty

    vals = list(table.item(iid, "values"))
    vals[1] = new_qty
    table.item(iid, values=vals)

    if iid in row_widgets:
        row_widgets[iid]["qty_lbl"].config(text=str(new_qty))

    refresh_totals()
    layout_row_controls()
    update_cart_summary()

#==============================================================

def update_cart_summary():
    """
    Updates the top label to show:
    Items in cart → Scanned: X | Unscanned: Y
    where X/Y come from row_meta quantities.
    """
    scanned_qty = 0
    unscanned_qty = 0

    for iid, meta in row_meta.items():
        qty = meta.get("quantity", 0)
        if meta.get("scanned", False):
            scanned_qty += qty
        else:
            unscanned_qty += qty

    shopping_list_label.config(
        text=f"Items in cart → Scanned: {scanned_qty}   |   Unscanned: {unscanned_qty}"
    )

#==============================================================

def remove_item(iid):
    """Remove a row from the table + metadata + overlay widgets."""
    global cart_total

    if iid not in row_meta:
        return

    meta = row_meta.pop(iid)
    cart_total -= meta["price"] * meta["quantity"]

    w = row_widgets.pop(iid, None)
    if w:
        try:
            w["qty_frame"].place_forget()
            w["remove_btn"].place_forget()
        except:
            pass

    table.delete(iid)
    refresh_totals()

    if not table.get_children():
        placeholder_label.place(relx=0.5, rely=0.5, anchor="center")

    layout_row_controls()
    update_cart_summary()

#==============================================================

def apply_filter(mode: str):
    """
    mode: 'all', 'scanned', 'unscanned'
    """
    for iid, meta in row_meta.items():
        scanned = meta["scanned"]

        show = (
            mode == "all" or
            (mode == "scanned" and scanned) or
            (mode == "unscanned" and not scanned)
        )

        if show:
            table.move(iid, "", "end")
        else:
            table.detach(iid)

    layout_row_controls()

#==============================================================

def refresh_totals():
    global cart_total, user_budget

    # prevent -0.00 due to floating point math
    if abs(cart_total) < 0.005:
        cart_total = 0.0

    # Update labels
    budget_label.config(text=f"Budget: {user_budget:.2f} SAR")

    if user_budget > 0 and cart_total > user_budget:
        diff = cart_total - user_budget
        total_label.config(
            text=f"Total: {cart_total:.2f} SAR (+{diff:.2f})",
            fg="red"
        )
    else:
        total_label.config(
            text=f"Total: {cart_total:.2f} SAR",
            fg=PRIMARY
        )

#==============================================================

def fetch_product(barcode: str):
    """Fetch ONLY from local masterlist."""
    if not barcode:
        return None
    return lookup_local_product(barcode)

#==============================================================

def add_product_by_barcode(barcode: str):
    global cart_total
    """
    Main entry point when the user types a barcode and presses Fetch.
    """
    product = fetch_product(barcode)

    print("\n=== DEBUG BARCODE ===")
    print("Raw input:", repr(barcode))
    print("Length:", len(barcode))
    print("=====================\n")
    
    if not product:
        messagebox.showwarning("Not Found",
                               f"No product found for barcode:\n{barcode}")
        return

    name = product.get("name", "Unknown").lower().strip()
    price = float(product.get("price", 0.0))
    allergens = product.get("allergens", [])

    hits = []
    normalized_user = [u.lower().strip() for u in user_allergies]

    for a in allergens:
        key = a.lower().strip()
        key = ALLERGEN_NORMALIZE.get(key, key)  # Normalize CSV allergen

        if key in normalized_user:
            hits.append(a)

    existing = find_row_by_name(name)

    if existing:
        meta = row_meta.get(existing)

        # --- CASE 1: shopping list item (unscanned) → mark scanned + update price ---
        if not meta["scanned"]:
            send_scan_to_backend(barcode)
            cart_total -= meta["price"] * meta["quantity"]

            meta["scanned"] = True
            meta["price"] = price

            cart_total += meta["price"] * meta["quantity"]

            # update table UI
            vals = list(table.item(existing, "values"))
            vals[0] = base_label(name, True)  # scanned icon
            vals[2] = f"{price:.2f}"
            table.item(existing, values=vals)

            refresh_totals()
            update_cart_summary()
            return

        # --- CASE 2: scanned before → normal duplicate behavior ---
        answer = messagebox.askyesno(
            "Duplicate Item",
            f'"{name}" is already in your cart.\n\nAdd another one?'
        )
        if answer:
            update_quantity(existing, +1)
        return

    send_scan_to_backend(barcode) 
    insert_row(
        name=name,
        price=price,
        qty=1,
        allergens=allergens,
        hits=hits,
        scanned=True
    )

#==============================================================

def on_checkout():
    result = finish_checkout_backend()
    if not result:
        return

    pid  = result.get("purchase_id")
    raw_total = result.get("total")

    total = float(raw_total) if raw_total is not None else 0.0

    messagebox.showinfo("Checkout Complete",
                        f"Purchase Completed!\n\n"
                        f"Purchase ID: {pid}\n"
                        f"Total Paid: {total:.2f} SAR")

    global cart_total, user_budget
    cart_total = 0.0
    user_budget = 0.0

    budget_label.config(text="Budget: —")
    total_label.config(text="Total: 0.00 SAR", fg=PRIMARY)
    over_label.config(text="")
    
    for w in row_widgets.values():
        try:
            w["qty_frame"].place_forget()
            w["remove_btn"].place_forget()
        except:
            pass
    
    row_meta.clear()
    row_widgets.clear() 
    table.delete(*table.get_children())
    placeholder_label.place(relx=0.5, rely=0.5, anchor="center")

    refresh_totals()
    update_cart_summary()


# ===============================
# USER PROFILE SYNC (budget, allergies, shopping list)
# ===============================

def fetch_user_profile():
    """
    Downloads the user's:
      - budget
      - allergies
      - shopping list titles
    Called after pairing.
    """
    global user_budget, user_allergies

    if not load_device_token():
        print("Cannot sync profile: device not paired.")
        return None

    try:
        r = requests.get(
            f"{BACKEND_BASE_URL}/device/profile",
            headers=device_headers(),
            timeout=6
        )
        if r.status_code != 200:
            print("Profile sync failed:", r.text)
            return None

        data = r.json()

        # ---- Budget ----
        user_budget = float(data.get("budget", 0.0))

        # ---- Allergies ----
        allergies = data.get("allergies", [])
        user_allergies = [a.lower() for a in allergies]

        print("Profile synced:")
        print("  Budget:", user_budget)
        print("  Allergies:", user_allergies)

        refresh_totals()
        return data

    except Exception as e:
        print("Profile sync error:", e)
        return None
    
# ===============================
# Window Setup
# ===============================

root = tk.Tk()
root.title("SmartCart")
root.geometry("800x480")
root.config(bg="#F6FAF9")
root.resizable(False, False)

load_masterlist()

# ===============================
# Header
# ===============================

header = tk.Frame(root, height=90, bg=PRIMARY)
header.pack(fill="x", side="top")

canvas = tk.Canvas(header, height=90, bg=PRIMARY, highlightthickness=0)
canvas.pack(fill="x", side="left", expand=True)

if Path("./backend/cartnobg.png").exists():
    canvas.create_oval(25, 15, 85, 75, fill=ACCENT, outline=ACCENT)
    logo = Image.open("./backend/cartnobg.png").resize((60, 60))
    logo_img = ImageTk.PhotoImage(logo)
    canvas.create_image(55, 45, image=logo_img)

canvas.create_text(100, 40, text="SmartCart", fill="#ffb530",
                   font=(FONT_FAMILY, 26, "bold"), anchor="w")
canvas.create_text(100, 70, text="Shop Smarter Not Harder",
                   fill="#E0E0E0", font=(FONT_FAMILY, 11, "italic"), anchor="w")

buttons_frame = tk.Frame(header, bg=PRIMARY)
buttons_frame.pack(side="right", padx=20, pady=25)

pair_btn = tk.Button(
    buttons_frame,
    text="PAIR CART",
    font=(FONT_FAMILY, 11, "bold"),
    bg=ACCENT,
    fg=PRIMARY,
    activebackground="#9CBEB8",
    relief="flat",
    cursor="hand2",
    command=pair_with_user
)
pair_btn.pack(side="right", padx=16)
'''
test_btn = tk.Button(
    buttons_frame,
    text="TEST CONNECTION",
    font=(FONT_FAMILY, 11, "bold"),
    bg=BTN_BG,
    fg=PRIMARY,
    activebackground=ACCENT,
    relief="flat",
    cursor="hand2",
    command=test_connection
)
test_btn.pack(side="right", padx=8)
'''
# ===============================
# Pinned Controls Row + Filters
# ===============================

controls_row = tk.Frame(root, bg="#F6FAF9")
controls_row.pack(fill="x", pady=(6, 6), padx=25)

filters_frame = tk.Frame(controls_row, bg="#F6FAF9")
filters_frame.pack(side="left")

filter_state = tk.StringVar(value="all")

def style_filter(btn, active=False):
    if active:
        btn.config(bg=ACCENT, fg=PRIMARY,
                   relief="flat", bd=0,
                   highlightthickness=0)
    else:
        btn.config(bg=BTN_BG,
                   fg=PRIMARY, relief="flat",
                   bd=0, highlightthickness=1)
#==============================================================
def set_filter(mode):
    filter_state.set(mode)

    style_filter(filter_all_btn,     mode == "all")
    style_filter(filter_scanned_btn, mode == "scanned")
    style_filter(filter_unscanned_btn, mode == "unscanned")

    apply_filter(mode)

filter_all_btn = tk.Button(
    filters_frame,
    text="All",
    font=(FONT_FAMILY, 11, "bold"),
    width=8,
    cursor="hand2",
    command=lambda: set_filter("all")
)

filter_scanned_btn = tk.Button(
    filters_frame,
    text="Scanned",
    font=(FONT_FAMILY, 11, "bold"),
    width=10,
    cursor="hand2",
    command=lambda: set_filter("scanned")
)

filter_unscanned_btn = tk.Button(
    filters_frame,
    text="Unscanned",
    font=(FONT_FAMILY, 11, "bold"),
    width=12,
    cursor="hand2",
    command=lambda: set_filter("unscanned")
)

style_filter(filter_all_btn, True)
style_filter(filter_scanned_btn, False)
style_filter(filter_unscanned_btn, False)

filter_all_btn.pack(side="left", padx=4)
filter_scanned_btn.pack(side="left", padx=4)
filter_unscanned_btn.pack(side="left", padx=4)

actions_frame = tk.Frame(controls_row, bg="#F6FAF9")
actions_frame.pack(side="right")

# ===============================
# BARCODE ENTRY + FETCH BUTTON
# ===============================

def manual_barcode_popup():
    win = tk.Toplevel(root)
    win.title("Enter Barcode")
    win.geometry("350x350")
    win.config(bg=WHITE)
    win.transient(root)
    win.lift()

    tk.Label(
        win,
        text="Enter Barcode",
        font=(FONT_FAMILY, 14, "bold"),
        bg=WHITE
    ).pack(pady=15)

    barcode_entry = tk.Entry(
        win,
        font=(FONT_FAMILY, 15, "bold"),
        justify="center"
    )
    barcode_entry.pack(pady=10)

    # ---------- NUMERIC KEYPAD (COPIED EXACTLY FROM PAIR USER) ----------
    keypad = tk.Frame(win, bg=WHITE)
    keypad.pack(pady=5)

    def press(n):
        current = barcode_entry.get()
        if len(current) < 20:     # allow long barcodes
            barcode_entry.insert(tk.END, str(n))

    def back():
        current = barcode_entry.get()
        barcode_entry.delete(0, tk.END)
        barcode_entry.insert(0, current[:-1])

    btn_cfg = {
        "width": 2,
        "height": 1,
        "font": (FONT_FAMILY, 16, "bold"),
        "bg": ACCENT,
        "fg": PRIMARY,
        "relief": "flat",
        "cursor": "hand2"
    }

    nums = [
        (1,0,0), (2,0,1), (3,0,2),
        (4,1,0), (5,1,1), (6,1,2),
        (7,2,0), (8,2,1), (9,2,2),
    ]
    for num, r, c in nums:
        btn = tk.Button(keypad, text=str(num), **btn_cfg)
        btn.grid(row=r, column=c, padx=1, pady=1)
        btn.bind("<Button-1>", lambda e, n=num: press(n))

    back_btn = tk.Button(keypad, text="⌫", **btn_cfg)
    back_btn.grid(row=3, column=0, padx=1, pady=1)
    back_btn.bind("<Button-1>", lambda e: back())

    zero_btn = tk.Button(keypad, text="0", **btn_cfg)
    zero_btn.grid(row=3, column=1, padx=1, pady=1)
    zero_btn.bind("<Button-1>", lambda e: press(0))

    # ---------- SUBMIT ----------
    def submit_barcode():
        code = barcode_entry.get().strip()
        if not code:
            return
        add_product_by_barcode(code)
        win.destroy()

    submit_btn = tk.Button(
        win,
        text="ADD",
        bg=ACCENT,
        fg=PRIMARY,
        font=(FONT_FAMILY, 12, "bold"),
        command=submit_barcode,
        cursor="hand2",
        relief="flat"
    )
    submit_btn.pack(pady=10)

    win.focus_set()


barcode_frame = tk.Frame(controls_row, bg="#F6FAF9")
barcode_frame.pack(side="right")

fetch_btn = tk.Button(barcode_frame, text="Enter Barcode Manually",
                      font=(FONT_FAMILY, 11, "bold"),
                      bg=ACCENT, fg=PRIMARY,
                      activebackground="#9CBEB8",
                      relief="flat", cursor="hand2",
                      command=manual_barcode_popup)
fetch_btn.pack(side="left", padx=10)

scanner_entry = tk.Entry(root)
scanner_entry.place(x=-9999, y=-9999)  # Hidden off-screen

def scanner_submit(event):
    code = scanner_entry.get().strip()
    scanner_entry.delete(0, tk.END)
    add_product_by_barcode(code)

scanner_entry.bind("<Return>", scanner_submit)
scanner_entry.focus_set()


# barcode_entry.bind("<Return>", lambda e: on_fetch_click())

# ===============================
# CART SUMMARY (Scanned / Unscanned)
# ===============================
summary_frame = tk.Frame(root, bg="#F6FAF9")
summary_frame.pack(fill="x", padx=25, pady=(0, 5))

shopping_list_label = tk.Label(
    summary_frame,
    text="Items in cart → Scanned: 0   |   Unscanned: 0",
    font=(FONT_FAMILY, 12, "bold"),
    bg="#F6FAF9",
    fg=PRIMARY
)
shopping_list_label.pack(side="left")


# ===============================
# Table
# ===============================

list_frame = tk.Frame(root, bg=WHITE)
list_frame.pack(fill="both", padx=25, pady=(0, 10))

scrollbar = tk.Scrollbar(list_frame)
scrollbar.pack(side="right", fill="y")

columns = ("Item", "Quantity", "Price", "Allergy")
table = ttk.Treeview(list_frame, columns=columns,
                     show="headings", yscrollcommand=scrollbar.set, height=4)
scrollbar.config(command=table.yview)

style = ttk.Style()
style.theme_use("clam")
style.map("Treeview", background=[("selected", WHITE)], foreground=[("selected", TEXT)])
style.configure("Treeview",
                background=WHITE,
                fieldbackground=WHITE,
                rowheight=46,
                font=(FONT_FAMILY, 12))
style.configure("Treeview.Heading",
                font=(FONT_FAMILY, 13, "bold"),
                background=ACCENT,
                foreground=TEXT)

table.heading("Item", text="Item")
table.heading("Quantity", text="Quantity")
table.heading("Price", text="Price")
table.heading("Allergy", text="Allergy")

table.column("Item", anchor="w", width=300)
table.column("Quantity", anchor="center", width=100)
table.column("Price", anchor="center", width=100)
table.column("Allergy", anchor="w", width=180)

table.pack(fill="x", expand=False, padx=10, pady=8)

placeholder_label = tk.Label(list_frame, text="Your items will show here...",
                             font=(FONT_FAMILY, 13, "italic"), fg="#888", bg=WHITE)
placeholder_label.place(relx=0.5, rely=0.5, anchor="center")

def on_table_configure(event):
    layout_row_controls()

table.bind("<Configure>", on_table_configure)
table.bind("<<TreeviewSelect>>", lambda e: layout_row_controls())
table.bind("<MouseWheel>", lambda e: layout_row_controls())
table.bind("<Button-4>", lambda e: layout_row_controls())
table.bind("<Button-5>", lambda e: layout_row_controls())

def on_table_click(event):
    iid = table.identify_row(event.y)
    col = table.identify_column(event.x)

    if not iid:
        return

    if col == "#1":
        meta = row_meta.get(iid)
        if not meta:
            return

        meta["scanned"] = not meta["scanned"]
        new_label = base_label(meta["base_name"], meta["scanned"])

        vals = list(table.item(iid, "values"))
        vals[0] = new_label
        table.item(iid, values=vals)

        layout_row_controls()
        update_cart_summary()
        
table.bind("<Button-1>", on_table_click)

# ===============================
# Footer
# ===============================

footer = tk.Frame(root, bg=LIGHT, height=80)
footer.pack(fill="x", side="bottom")

# Left side expands, right side (checkout) stays fixed
footer.grid_columnconfigure(0, weight=1)
footer.grid_columnconfigure(1, weight=0)

# ---------- LEFT: Budget, Total, Difference ----------
left_footer = tk.Frame(footer, bg=LIGHT)
left_footer.grid(row=0, column=0, sticky="w", padx=40, pady=20)

budget_label = tk.Label(
    left_footer,
    text="Budget: 0.00 SAR",
    bg=LIGHT,
    fg=PRIMARY,
    font=(FONT_FAMILY, 15, "bold")
)
budget_label.pack(side="left", padx=10)

total_label = tk.Label(
    left_footer,
    text="Total: 0.00 SAR",
    bg=LIGHT,
    fg=PRIMARY,
    font=(FONT_FAMILY, 15, "bold")
)
total_label.pack(side="left", padx=10)

over_label = tk.Label(
    left_footer,
    text="",              # will show (+X.XX) when over budget
    bg=LIGHT,
    fg="red",
    font=(FONT_FAMILY, 12, "bold")
)
over_label.pack(side="left", padx=5)

# ---------- RIGHT: Checkout button (stuck to the right) ----------
checkout_btn = tk.Button(
    footer,
    text="CHECKOUT",
    font=(FONT_FAMILY, 13, "bold"),
    bg=ACCENT,
    fg=PRIMARY,
    activebackground="#9CBEB8",
    relief="flat",
    width=14,
    cursor="hand2",
    command=on_checkout
)
checkout_btn.grid(row=0, column=1, sticky="e", padx=40, pady=20)


# ===============================
# Main Loop
# ===============================
root = tk.Tk()
root.title("SmartCart")

# → MAKE FULLSCREEN
root.attributes("-fullscreen", True)
# root.config(cursor="none")   # enable only if you want no cursor

root.geometry("800x480")
root.config(bg="#F6FAF9")
root.resizable(False, False)
root.bind("<Escape>", lambda e: root.attributes("-fullscreen", False))
root.mainloop()
