import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8000/api/v1"

def api_call(endpoint, method="GET", payload=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req) as resp:
            resp_body = resp.read().decode("utf-8")
            return resp.status, json.loads(resp_body) if resp_body else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            parsed = json.loads(err_body)
        except Exception:
            parsed = {"error": err_body}
        return e.code, parsed

def login(username, password):
    status, data = api_call("/auth/login", method="POST", payload={"username": username, "password": password})
    if status != 200:
        raise Exception(f"Login failed for {username}: status {status}, response: {data}")
    return data.get("access_token"), data.get("user", {})

def test_pharmacist_dispensing():
    print("=====================================================================")
    print("PHARMACIST DISPENSING: SELL WITHOUT DETAILS + MANDATORY MEDICINE ADD")
    print("=====================================================================")

    # 1. Pharmacist Login
    print("\n[TEST 1] Pharmacist Login (Suresh Verma)...")
    token, user = login("pharma.suresh@clinic.com", "Pharm@123")
    print(f"✓ Logged in as Pharmacist: {user.get('full_name', user.get('name'))} ({user.get('role')})")

    # Fetch available medicines
    status, medicines = api_call("/pharmacy/medicines", method="GET", token=token)
    assert status == 200, f"Failed to fetch medicines: {status}"
    available_meds = [m for m in medicines if (m.get("stock_qty") or 0) > 5 and m.get("status") != "Expired"]
    assert len(available_meds) >= 2, "Need at least 2 in-stock medicines for testing"

    med1 = available_meds[0]
    med2 = available_meds[1]
    print(f"✓ Found in-stock medicine 1: {med1['name']} (ID: {med1['id']}, Stock: {med1.get('stock_qty')})")
    print(f"✓ Found in-stock medicine 2: {med2['name']} (ID: {med2['id']}, Stock: {med2.get('stock_qty')})")

    stock1_before = med1.get("stock_qty") or 0
    stock2_before = med2.get("stock_qty") or 0

    # 2. Sell to other people WITHOUT patient details (single medicine)
    print("\n[TEST 2] Dispense / Sell to Other People WITHOUT Any Details...")
    dispense_payload_1 = {
        "items": [
            {
                "medicine_id": med1["id"],
                "quantity": 2,
                "unit_price": float(med1.get("unit_price") or 15.0),
            }
        ],
        "discount_amount": 0.0,
        "payment_mode": "Cash",
        "notes": "Counter sale to walk-in customer without details",
    }
    status, res1 = api_call("/pharmacy/dispense", method="POST", payload=dispense_payload_1, token=token)
    assert status == 200, f"Dispense failed: status {status}, response: {res1}"
    print(f"✓ Dispense transaction created: {res1.get('id')}")
    assert res1.get("patient_name") == "Walk-in Customer", f"Expected 'Walk-in Customer', got {res1.get('patient_name')}"
    assert res1.get("patient_id") == "WALK-IN", f"Expected 'WALK-IN', got {res1.get('patient_id')}"
    print(f"  Patient Name: '{res1.get('patient_name')}' (Auto-defaulted without requiring personal details)")
    print(f"  Net Paid: ₹{res1.get('net_paid')}")

    # Verify stock 1 was reduced by exactly 2
    status, updated_med1 = api_call(f"/pharmacy/medicines/{med1['id']}", method="GET", token=token)
    stock1_after = updated_med1.get("stock_qty") or 0
    assert stock1_after == stock1_before - 2, f"Expected stock {stock1_before - 2}, got {stock1_after}"
    print(f"✓ Stock deducted correctly in database: {stock1_before} -> {stock1_after}")

    # 3. Multi-medicine sale to another person without details
    print("\n[TEST 3] Sell MULTIPLE Medicines to Other People in One Transaction Without Details...")
    dispense_payload_2 = {
        "patient_name": "",  # Empty string submitted
        "patient_id": "",
        "items": [
            {
                "medicine_id": med1["id"],
                "quantity": 1,
                "unit_price": float(med1.get("unit_price") or 15.0),
            },
            {
                "medicine_id": med2["id"],
                "quantity": 3,
                "unit_price": float(med2.get("unit_price") or 25.0),
            }
        ],
        "discount_amount": 5.0,
        "payment_mode": "UPI / QR",
        "notes": "Over-the-counter multi-item sale",
    }
    status, res2 = api_call("/pharmacy/dispense", method="POST", payload=dispense_payload_2, token=token)
    assert status == 200, f"Multi-item dispense failed: status {status}, response: {res2}"
    print(f"✓ Multi-item transaction created: {res2.get('id')}")
    assert res2.get("patient_name") == "Walk-in Customer"
    assert len(res2.get("items", [])) == 2
    print(f"  Items dispensed: {len(res2.get('items', []))} distinct medicines")
    print(f"  Total amount: ₹{res2.get('total_amount')} - Discount: ₹{res2.get('discount_amount')} = Net Paid: ₹{res2.get('net_paid')}")

    # Verify med2 stock was reduced by 3
    status, updated_med2 = api_call(f"/pharmacy/medicines/{med2['id']}", method="GET", token=token)
    stock2_after = updated_med2.get("stock_qty") or 0
    assert stock2_after == stock2_before - 3, f"Expected stock {stock2_before - 3}, got {stock2_after}"
    print(f"✓ Medicine 2 stock deducted correctly: {stock2_before} -> {stock2_after}")

    # 4. Mandatory Medicine Check ("have to add the medicine he have sell")
    print("\n[TEST 4] Enforcement: Pharmacist MUST add the medicine(s) they have sold...")
    empty_items_payload = {
        "patient_name": "Any Person",
        "items": [],  # Empty items list!
        "payment_mode": "Cash"
    }
    status, res_err = api_call("/pharmacy/dispense", method="POST", payload=empty_items_payload, token=token)
    print(f"  Attempted dispensing with empty items [] -> Response status: {status}")
    assert status in (400, 422), f"Expected 400/422 error, got {status}: {res_err}"
    print("✓ Strict Rule Enforced: Dispensing cannot be submitted without adding medicine(s)!")

    # Attempt dispensing quantity <= 0
    zero_qty_payload = {
        "items": [{"medicine_id": med1["id"], "quantity": 0}],
        "payment_mode": "Cash"
    }
    status, res_zero = api_call("/pharmacy/dispense", method="POST", payload=zero_qty_payload, token=token)
    print(f"  Attempted dispensing with quantity 0 -> Response status: {status}")
    assert status in (400, 422), f"Expected 400/422 error, got {status}"
    print("✓ Strict Rule Enforced: Medicine quantity must be greater than 0!")

    # Attempt dispensing more than available stock
    excess_qty_payload = {
        "items": [{"medicine_id": med1["id"], "quantity": stock1_after + 9999}],
        "payment_mode": "Cash"
    }
    status, res_excess = api_call("/pharmacy/dispense", method="POST", payload=excess_qty_payload, token=token)
    print(f"  Attempted dispensing excess quantity ({stock1_after + 9999}) -> Response status: {status}")
    assert status == 400, f"Expected 400 Bad Request, got {status}: {res_excess}"
    print(f"✓ Stock Safety Enforced: Cannot dispense more than available stock ({stock1_after})!")

    # 5. Check Dispensing History & Invoice Generation
    print("\n[TEST 5] Verify Dispensing History & Audit Record...")
    status, history = api_call("/pharmacy/dispensing", method="GET", token=token)
    assert status == 200
    latest = history[0]
    assert latest["patient_name"] == "Walk-in Customer"
    print(f"✓ Dispensing history shows transaction {latest['id']} for '{latest['patient_name']}' with {len(latest['items'])} items")

    print("\n=====================================================================")
    print("ALL TESTS PASSED: PHARMACIST DISPENSING WORKFLOW FULLY VERIFIED 100%!")
    print("=====================================================================")

if __name__ == "__main__":
    test_pharmacist_dispensing()

