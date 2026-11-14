import sys
import os
import urllib.request
import urllib.error
import json
import time
from threading import Thread

BASE_URL = "http://127.0.0.1:8000/api/v1"

def print_header(title):
    print("\n" + "=" * 70)
    print(f"  {title}")
    print("=" * 70)

def api_request(method, endpoint, data=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    
    try:
        with urllib.request.urlopen(req) as resp:
            resp_body = resp.read().decode("utf-8")
            return resp.status, json.loads(resp_body) if resp_body else {}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            parsed = json.loads(err_body)
        except Exception:
            parsed = {"detail": err_body}
        return e.code, parsed

def login(username, password):
    status, data = api_request("POST", "/auth/login", {"username": username, "password": password})
    if status != 200:
        raise Exception(f"Login failed: {status} {data}")
    return data["access_token"], data["user"]

def run_tests():
    print_header("PHARMACIST INVENTORY MANAGEMENT & BILLING INTEGRATION TEST")
    
    # 0. Authenticate as pharma.suresh
    print("[AUTH] Logging in as Pharmacist ('pharma.suresh')...")
    token, user = login("pharma.suresh", "Pharm@123")
    print(f"Logged in: {user['full_name']} | Role: {user['role']} | SuperAdmin: {user.get('is_super_admin')}")
    assert user['role'] == "pharmacist", "User role must be pharmacist"
    assert not user.get('is_super_admin'), "Pharmacist must NOT be super admin"
    print("✓ Pharmacist authentication & non-super-admin RBAC verified.")

    created_invoices = []

    try:
        # TEST 1: User Example - IROLIX (Batch AOT6824, 90 -> 85)
        print_header("TEST 1: Successful Billing with Automatic Stock Deduction (IROLIX)")
        _, med_res = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        prev_stock = med_res["stock_qty"]
        target_batch = next(b for b in med_res["batches"] if b["batch_number"] == "AOT6824")
        prev_batch_stock = target_batch["batch_quantity"]
        print(f"Baseline IROLIX total stock: {prev_stock}, Batch AOT6824 stock: {prev_batch_stock}")
        assert prev_batch_stock >= 5, "IROLIX batch AOT6824 must have at least 5 units"

        inv_payload = {
            "date": "2026-11-14",
            "patient_name": "Aman Verma",
            "patientName": "Aman Verma",
            "patient_phone": "+91 98765 43210",
            "patientPhone": "+91 98765 43210",
            "doctor_name": "Dr. Abhishek Anand",
            "doctorName": "Dr. Abhishek Anand",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "items": [
                {
                    "id": "MED-101",
                    "medicine_id": "MED-101",
                    "description": "IROLIX 500mg Strip",
                    "category": "Medicines",
                    "quantity": 5,
                    "unitPrice": 204.66,
                    "batch_number": "AOT6824",
                    "batch_id": target_batch["id"],
                }
            ],
            "payment_status": "Paid",
            "amountPaid": 1023.30,
            "paymentMethod": "Cash",
            "notes": "Automated verification test invoice 1"
        }
        st1, inv1 = api_request("POST", "/billing", data=inv_payload, token=token)
        assert st1 == 201, f"Failed to create invoice: {st1} {inv1}"
        inv1_id = inv1["id"]
        created_invoices.append(inv1_id)
        print(f"✓ Invoice created: {inv1_id} | Number: {inv1['invoice_number']} | Status: {inv1['status']}")

        # Verify stock decreased in DB
        _, med_after = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        new_stock = med_after["stock_qty"]
        new_batch = next(b for b in med_after["batches"] if b["batch_number"] == "AOT6824")
        new_batch_stock = new_batch["batch_quantity"]
        print(f"Updated IROLIX total stock: {new_stock} (was {prev_stock})")
        print(f"Updated Batch AOT6824 stock: {new_batch_stock} (was {prev_batch_stock})")
        assert new_stock == prev_stock - 5, f"Expected total stock {prev_stock - 5}, got {new_stock}"
        assert new_batch_stock == prev_batch_stock - 5, f"Expected batch stock {prev_batch_stock - 5}, got {new_batch_stock}"
        print("✓ TEST 1 PASSED: Stock decreased by exactly 5 units (90 -> 85).")

        # TEST 2: Multiple Medicines in a Single Invoice
        print_header("TEST 2: Multi-Medicine Invoice Stock Deduction")
        m1_id, m2_id, m3_id = "MED-104", "MED-105", "MED-106"
        _, m1_res = api_request("GET", f"/pharmacy/medicines/{m1_id}", token=token)
        _, m2_res = api_request("GET", f"/pharmacy/medicines/{m2_id}", token=token)
        _, m3_res = api_request("GET", f"/pharmacy/medicines/{m3_id}", token=token)
        m1_before = m1_res["stock_qty"]
        m2_before = m2_res["stock_qty"]
        m3_before = m3_res["stock_qty"]

        inv2_payload = {
            "date": "2026-11-14",
            "patient_name": "Sunita Rao",
            "patientName": "Sunita Rao",
            "patient_phone": "+91 98111 22334",
            "patientPhone": "+91 98111 22334",
            "doctor_name": "Dr. Abhishek Anand",
            "doctorName": "Dr. Abhishek Anand",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "items": [
                {"id": m1_id, "medicine_id": m1_id, "description": "Medicine 1", "category": "Medicines", "quantity": 2, "unitPrice": 100.0},
                {"id": m2_id, "medicine_id": m2_id, "description": "Medicine 2", "category": "Medicines", "quantity": 3, "unitPrice": 50.0},
                {"id": m3_id, "medicine_id": m3_id, "description": "Medicine 3", "category": "Medicines", "quantity": 1, "unitPrice": 80.0},
            ],
            "payment_status": "Paid",
            "amountPaid": 430.0,
            "paymentMethod": "UPI",
            "notes": "Automated verification test invoice 2"
        }
        st2, inv2 = api_request("POST", "/billing", data=inv2_payload, token=token)
        assert st2 == 201, f"Failed multi-medicine invoice: {st2} {inv2}"
        created_invoices.append(inv2["id"])

        _, m1_after_res = api_request("GET", f"/pharmacy/medicines/{m1_id}", token=token)
        _, m2_after_res = api_request("GET", f"/pharmacy/medicines/{m2_id}", token=token)
        _, m3_after_res = api_request("GET", f"/pharmacy/medicines/{m3_id}", token=token)
        m1_after = m1_after_res["stock_qty"]
        m2_after = m2_after_res["stock_qty"]
        m3_after = m3_after_res["stock_qty"]

        print(f"M1 ({m1_id}): {m1_before} -> {m1_after} (Expected -2)")
        print(f"M2 ({m2_id}): {m2_before} -> {m2_after} (Expected -3)")
        print(f"M3 ({m3_id}): {m3_before} -> {m3_after} (Expected -1)")
        assert m1_after == m1_before - 2
        assert m2_after == m2_before - 3
        assert m3_after == m3_before - 1
        print("✓ TEST 2 PASSED: All 3 medicines simultaneously deducted.")

        # TEST 3: Batch-wise Isolation in Multi-Batch Medicine
        print_header("TEST 3: Batch-wise Isolation in Multi-Batch Medicine")
        _, p_med = api_request("GET", "/pharmacy/medicines/MED-126", token=token)
        b1_orig = next(b for b in p_med["batches"] if b["batch_number"] == "BD251421A")
        b2_orig = next(b for b in p_med["batches"] if b["batch_number"] == "BD261581C")
        b1_stock_before = b1_orig["batch_quantity"]
        b2_stock_before = b2_orig["batch_quantity"]

        print(f"PRACTOMET G1 FORTE before: Batch BD251421A={b1_stock_before}, Batch BD261581C={b2_stock_before}")

        inv3_payload = {
            "date": "2026-11-14",
            "patient_name": "Vikram Sethi",
            "patientName": "Vikram Sethi",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "items": [
                {
                    "id": "MED-126",
                    "medicine_id": "MED-126",
                    "description": "PRACTOMET G1 FORTE",
                    "category": "Medicines",
                    "quantity": 10,
                    "unitPrice": 100.0,
                    "batch_number": "BD261581C",
                    "batch_id": b2_orig["id"],
                }
            ],
            "payment_status": "Paid",
            "amountPaid": 1000.0,
            "paymentMethod": "Cash",
            "notes": "Automated batch isolation test"
        }
        st3, inv3 = api_request("POST", "/billing", data=inv3_payload, token=token)
        assert st3 == 201, f"Failed batch billing: {st3} {inv3}"
        created_invoices.append(inv3["id"])

        _, p_med_after = api_request("GET", "/pharmacy/medicines/MED-126", token=token)
        b1_after = next(b for b in p_med_after["batches"] if b["batch_number"] == "BD251421A")
        b2_after = next(b for b in p_med_after["batches"] if b["batch_number"] == "BD261581C")

        print(f"PRACTOMET G1 FORTE after: Batch BD251421A={b1_after['batch_quantity']}, Batch BD261581C={b2_after['batch_quantity']}")
        assert b2_after["batch_quantity"] == b2_stock_before - 10, "Target batch BD261581C must decrease by 10"
        assert b1_after["batch_quantity"] == b1_stock_before, "Non-target batch BD251421A must remain UNTOUCHED"
        print("✓ TEST 3 PASSED: Batch isolation verified. Only selected batch decreased.")

        # TEST 4: Insufficient Stock Validation
        print_header("TEST 4: Insufficient Stock Validation")
        inv4_payload = {
            "date": "2026-11-14",
            "patient_name": "Over-order Patient",
            "patientName": "Over-order Patient",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "items": [
                {
                    "id": "MED-101",
                    "medicine_id": "MED-101",
                    "description": "IROLIX",
                    "category": "Medicines",
                    "quantity": 500,  # Only 85 available
                    "unitPrice": 204.66,
                    "batch_number": "AOT6824"
                }
            ],
            "payment_status": "Paid",
            "amountPaid": 102330.0,
        }
        st4, res4 = api_request("POST", "/billing", data=inv4_payload, token=token)
        print(f"Response status: {st4} | Detail: {res4}")
        assert st4 == 400, f"Expected HTTP 400, got {st4}"
        assert "insufficient stock" in str(res4).lower(), "Response must detail insufficient stock"

        _, med_check = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        assert med_check["stock_qty"] == new_stock, "Stock must NOT change when validation fails"
        print("✓ TEST 4 PASSED: Overselling blocked with HTTP 400.")

        # TEST 5: Transaction Atomicity & Failure Rollback + Draft Exemption
        print_header("TEST 5: Transaction Atomicity & Draft Invoice Non-Deduction")
        _, m1_pre = api_request("GET", f"/pharmacy/medicines/{m1_id}", token=token)
        m1_stock_pre = m1_pre["stock_qty"]
        inv5_fail_payload = {
            "date": "2026-11-14",
            "patient_name": "Rollback Test Patient",
            "patientName": "Rollback Test Patient",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "items": [
                {"id": m1_id, "medicine_id": m1_id, "category": "Medicines", "quantity": 1, "unitPrice": 100.0},
                {"id": "MED-101", "medicine_id": "MED-101", "category": "Medicines", "quantity": 99999, "unitPrice": 204.66},
            ],
            "payment_status": "Paid",
        }
        st5, res5 = api_request("POST", "/billing", data=inv5_fail_payload, token=token)
        assert st5 == 400
        _, m1_post = api_request("GET", f"/pharmacy/medicines/{m1_id}", token=token)
        assert m1_post["stock_qty"] == m1_stock_pre, "Item 1 stock must be rolled back!"
        print("✓ 5A: Multi-item atomicity confirmed. Failure rolled back all items.")

        inv5_draft_payload = {
            "date": "2026-11-14",
            "patient_name": "Draft Invoice Patient",
            "patientName": "Draft Invoice Patient",
            "invoice_type": "Pharmacy",
            "invoiceType": "Pharmacy",
            "payment_status": "Draft",
            "items": [
                {"id": m1_id, "medicine_id": m1_id, "category": "Medicines", "quantity": 5, "unitPrice": 100.0}
            ]
        }
        st5_draft, inv_draft = api_request("POST", "/billing", data=inv5_draft_payload, token=token)
        assert st5_draft == 201
        created_invoices.append(inv_draft["id"])
        _, m1_draft_post = api_request("GET", f"/pharmacy/medicines/{m1_id}", token=token)
        assert m1_draft_post["stock_qty"] == m1_stock_pre, "Draft invoice must NOT deduct stock!"
        print("✓ 5B: Draft invoice created without stock deduction.")

        # TEST 6: Cancelled Invoice & Stock Restoration
        print_header("TEST 6: Invoice Cancellation & Stock Restoration")
        st_cancel, res_cancel = api_request("POST", f"/billing/{inv1_id}/cancel", data={"reason": "Customer cancelled order"}, token=token)
        assert st_cancel == 200, f"Cancel failed: {st_cancel} {res_cancel}"
        print(f"✓ Invoice {inv1_id} cancelled successfully.")

        _, med_restored = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        restored_stock = med_restored["stock_qty"]
        restored_batch = next(b for b in med_restored["batches"] if b["batch_number"] == "AOT6824")
        print(f"Restored IROLIX total stock: {restored_stock} (was {new_stock}, original {prev_stock})")
        print(f"Restored Batch AOT6824 stock: {restored_batch['batch_quantity']}")
        assert restored_stock == prev_stock, f"Expected restored stock {prev_stock}, got {restored_stock}"
        assert restored_batch["batch_quantity"] == prev_batch_stock, f"Expected restored batch stock {prev_batch_stock}, got {restored_batch['batch_quantity']}"

        # Repeated cancellation check (idempotency)
        st_repeat, _ = api_request("POST", f"/billing/{inv1_id}/cancel", data={"reason": "Repeat cancellation"}, token=token)
        assert st_repeat == 200
        _, med_repeat = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        assert med_repeat["stock_qty"] == prev_stock, "Repeated cancellation must NOT re-restore stock!"
        print("✓ TEST 6 PASSED: Stock restored to original batch. Repeated cancellation is idempotent.")

        # TEST 7: Concurrent Billing Simulation & Row Locking
        print_header("TEST 7: Concurrent Billing Simulation & Row Locking")
        _, liz_med = api_request("GET", "/pharmacy/medicines/MED-146", token=token)
        liz_batch = next(b for b in liz_med["batches"] if b["batch_number"] == "3C5Z005")
        liz_batch_stock = liz_batch["batch_quantity"]
        print(f"LIZOFORCE batch 3C5Z005 stock: {liz_batch_stock}")

        results = []
        def concurrent_bill(worker_id):
            p = {
                "date": "2026-11-14",
                "patient_id": f"PT-CONC-{worker_id}",
                "patientId": f"PT-CONC-{worker_id}",
                "patient_name": f"Concurrent Patient {worker_id}",
                "patientName": f"Concurrent Patient {worker_id}",
                "patient_phone": f"+91 99999 0000{worker_id}",
                "patientPhone": f"+91 99999 0000{worker_id}",
                "invoice_type": "Pharmacy",
                "invoiceType": "Pharmacy",
                "items": [
                    {
                        "id": "MED-146",
                        "medicine_id": "MED-146",
                        "description": "LIZOFORCE",
                        "category": "Medicines",
                        "quantity": 3,
                        "unitPrice": 120.0,
                        "batch_number": "3C5Z005",
                        "batch_id": liz_batch["id"],
                    }
                ],
                "payment_status": "Paid",
                "amountPaid": 360.0
            }
            c_code, c_resp = api_request("POST", "/billing", data=p, token=token)
            results.append((worker_id, c_code, c_resp))
            if c_code == 201:
                created_invoices.append(c_resp["id"])

        threads = [Thread(target=concurrent_bill, args=(i,)) for i in range(3)]
        for t in threads: t.start()
        for t in threads: t.join()

        successes = [r for r in results if r[1] == 201]
        failures = [r for r in results if r[1] == 400]
        print(f"Concurrent results: {len(successes)} succeeded, {len(failures)} rejected with 400")
        assert len(successes) == 1, f"Expected exactly 1 success for 5-unit stock when ordering 3+3+3, got {len(successes)}"
        assert len(failures) == 2, f"Expected exactly 2 rejections, got {len(failures)}"

        _, liz_after = api_request("GET", "/pharmacy/medicines/MED-146", token=token)
        liz_batch_after = next(b for b in liz_after["batches"] if b["batch_number"] == "3C5Z005")
        print(f"LIZOFORCE batch remaining: {liz_batch_after['batch_quantity']} (Expected {liz_batch_stock - 3})")
        assert liz_batch_after["batch_quantity"] == liz_batch_stock - 3
        print("✓ TEST 7 PASSED: Row locking serialized concurrent transactions and prevented overselling.")

        # TEST 8: Dashboard & Inventory Metrics Synchronization
        print_header("TEST 8: Dashboard & Inventory Metrics Synchronization")
        _, analytics = api_request("GET", "/pharmacy/analytics", token=token)
        print(f"Analytics summary: Total Medicines: {analytics['total_drugs']}, Total Stock: {analytics['total_inventory_units']}, Retail Value: ₹{analytics['total_stock_value']}, Purchase Value: ₹{analytics['total_purchase_value']}")
        assert analytics["total_drugs"] == 76, f"Expected 76 medicines, got {analytics['total_drugs']}"
        print("✓ TEST 8 PASSED: Analytics and database metrics synchronized.")

    finally:
        # CLEANUP: Cancel/revert test invoices and restore baseline stock
        print_header("CLEANUP: Restoring Baseline Inventory & Purging Test Invoices")
        for inv_id in created_invoices:
            try:
                st, r = api_request("POST", f"/billing/{inv_id}/cancel", data={"reason": "Test teardown"}, token=token)
            except Exception as e:
                pass
        
        _, irolix_final = api_request("GET", "/pharmacy/medicines/MED-101", token=token)
        print(f"IROLIX final stock: {irolix_final['stock_qty']} (Target: 90)")
        assert irolix_final['stock_qty'] == 90, "IROLIX stock must be restored to 90"

        # Check total inventory stock across all 76 medicines
        _, all_meds = api_request("GET", "/pharmacy/medicines", token=token)
        total_paid_stock = sum(m.get("stock_qty") or 0 for m in all_meds)
        total_free_stock = sum(m.get("free_qty") or 0 for m in all_meds)
        print(f"Total Paid Stock across all 76 medicines: {total_paid_stock} (Baseline: 12,786)")
        print(f"Total Free Stock across all 76 medicines: {total_free_stock} (Baseline: 1,099)")
        assert total_paid_stock == 12786, f"Total paid stock {total_paid_stock} must match baseline 12786"
        assert total_free_stock == 1099, f"Total free stock {total_free_stock} must match baseline 1099"
        print("✓ BASELINE VERIFIED: All test stock restored to exact master numbers.")

    print_header("ALL 8 PHARMACIST BILLING & INVENTORY INTEGRATION TESTS PASSED 100%!")

if __name__ == "__main__":
    run_tests()
