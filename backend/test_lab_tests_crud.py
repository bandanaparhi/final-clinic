import sys
import json
import urllib.request
import urllib.parse
import urllib.error

BASE_URL = "http://127.0.0.1:8000/api/v1"

def api_request(method, endpoint, data=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    encoded_data = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            status_code = resp.getcode()
            body = resp.read().decode("utf-8")
            return status_code, json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = {"error": body}
        return e.code, parsed

def login(username, password):
    status, data = api_request("POST", "/auth/login", {"username": username, "password": password})
    if status != 200:
        raise Exception(f"Login failed for {username}: {status} {data}")
    return data["access_token"]

def main():
    print("=" * 70)
    print("TEST: SUPER ADMIN LAB TESTS FULL CRUD & EXCEL IMPORT VERIFICATION")
    print("=" * 70)

    # 1. Login as Super Admin
    print("\n1. Logging in as Super Admin (jitu@gmail.com)...")
    admin_token = login("jitu@gmail.com", "jitu2005")
    print("Super Admin authenticated successfully.")

    # 2. Check Summary Statistics
    print("\n2. Checking Lab Test Summary Statistics (/lab-tests/stats/summary)...")
    code, stats = api_request("GET", "/lab-tests/stats/summary", token=admin_token)
    assert code == 200, f"Failed to get stats: {code} {stats}"
    print("Stats received:")
    print(f"  • Total Tests: {stats.get('total_tests')} (Expected >= 63)")
    print(f"  • Active Tests: {stats.get('active_tests')}")
    print(f"  • Categories: {stats.get('categories_count')} ({list(stats.get('category_counts', {}).keys())})")
    print(f"  • Avg MRP: ₹{stats.get('avg_mrp')}, Avg Clinic Rate: ₹{stats.get('avg_price')}")
    print(f"  • Total Clinic Savings: ₹{stats.get('total_savings_amount')}")
    assert stats.get('total_tests') >= 63, f"Expected at least 63 tests from Excel, got {stats.get('total_tests')}"

    # 3. Check Specific Excel-Seeded Tests
    print("\n3. Verifying Specific Tests from lab price .xlsx...")
    code, tests = api_request("GET", "/lab-tests?search=PR105", token=admin_token)
    assert code == 200 and len(tests) > 0, "PR105 not found"
    pr105 = tests[0]
    print(f"  Found PR105: {pr105['test_name']} | MRP: ₹{pr105['mrp']} | Rate: ₹{pr105['price']} | Fasting: {pr105['fasting_required']}")
    assert pr105['mrp'] == 620.0 and pr105['price'] == 100.0, f"PR105 pricing mismatch: {pr105}"

    code, tests = api_request("GET", "/lab-tests?search=IM0041", token=admin_token)
    assert code == 200 and len(tests) > 0, "IM0041 not found"
    im0041 = tests[0]
    print(f"  Found IM0041: {im0041['test_name']} | MRP: ₹{im0041['mrp']} | Rate: ₹{im0041['price']}")
    assert im0041['mrp'] == 1650.0 and im0041['price'] == 450.0, f"IM0041 pricing mismatch: {im0041}"

    # 4. Super Admin CREATE New Lab Test
    print("\n4. Super Admin Creating a New Diagnostic Test (POST /lab-tests)...")
    test_code = "TST999"
    create_payload = {
        "test_code": test_code,
        "test_name": "CARDIAC ENZYMES PROFILE (CPK-MB, TROP-I, LDH)",
        "category": "Biochemistry & Metabolic",
        "department": "Emergency & Critical Care Lab",
        "sample_type": "Serum (Gel / Red Top Tube)",
        "fasting_required": False,
        "turnaround_time": "2 Hours (STAT)",
        "mrp": 2500.0,
        "price": 750.0,
        "description": "Rapid triage cardiac biomarkers for acute myocardial infarction and acute coronary syndrome.",
        "preparation_instructions": "STAT emergency specimen collection. No fasting required.",
        "reference_range": "Troponin-I: <0.04 ng/mL, CPK-MB: 0-25 IU/L",
        "is_active": True
    }
    code, created = api_request("POST", "/lab-tests", data=create_payload, token=admin_token)
    assert code == 201, f"Failed to create lab test: {code} {created}"
    created_id = created["id"]
    print(f"Created successfully: ID={created_id}, Code={created['test_code']}, Rate=₹{created['price']}, Discount={created['discount_percent']}%")
    assert created["test_code"] == test_code
    assert created["price"] == 750.0
    assert created["discount_percent"] == 70.0

    # 5. Super Admin EDIT / UPDATE ANY Field
    print("\n5. Super Admin Modifying ANY Field as per requirement (PUT /lab-tests/{id})...")
    update_payload = {
        "test_name": "CARDIAC TRIPLE MARKER STAT PROFILE",
        "price": 690.0,
        "mrp": 2800.0,
        "turnaround_time": "90 Minutes (Ultra STAT)",
        "clinical_notes": "Reviewed and updated by Medical Director for clinic cardiology wing."
    }
    code, updated = api_request("PUT", f"/lab-tests/{created_id}", data=update_payload, token=admin_token)
    assert code == 200, f"Failed to update lab test: {code} {updated}"
    print(f"Updated successfully:")
    print(f"  • New Name: {updated['test_name']}")
    print(f"  • New Rate: ₹{updated['price']} (MRP: ₹{updated['mrp']})")
    print(f"  • New TAT: {updated['turnaround_time']}")
    assert updated["test_name"] == "CARDIAC TRIPLE MARKER STAT PROFILE"
    assert updated["price"] == 690.0
    assert updated["mrp"] == 2800.0

    # 6. Check Audit Trail
    print("\n6. Checking Audit Trail for Modified Test (GET /lab-tests/{id})...")
    code, fetched_detail = api_request("GET", f"/lab-tests/{created_id}", token=admin_token)
    assert code == 200, f"Failed to fetch detail: {code} {fetched_detail}"
    logs = fetched_detail.get("audit_logs", [])
    print(f"Audit logs recorded: {len(logs)}")
    for l in logs:
        print(f"  Action: {l['action']} | By: {l['changed_by']} | Details: {l['details']}")
    assert len(logs) >= 2, "Expected at least CREATE and UPDATE audit logs"

    # 7. Super Admin Toggle Status (Deactivate & Reactivate)
    print("\n7. Toggling Status (Active -> Inactive -> Active)...")
    code, toggled_off = api_request("PATCH", f"/lab-tests/{created_id}/status", token=admin_token)
    assert code == 200 and toggled_off["is_active"] == False, f"Failed to deactivate: {toggled_off}"
    print(f"Deactivated: is_active={toggled_off['is_active']}")

    code, toggled_on = api_request("PATCH", f"/lab-tests/{created_id}/status", token=admin_token)
    assert code == 200 and toggled_on["is_active"] == True, f"Failed to reactivate: {toggled_on}"
    print(f"Reactivated: is_active={toggled_on['is_active']}")

    # 8. Super Admin DELETE Lab Test
    print("\n8. Super Admin Deleting Lab Test (DELETE /lab-tests/{id})...")
    code, del_res = api_request("DELETE", f"/lab-tests/{created_id}", token=admin_token)
    assert code == 200, f"Failed to delete lab test: {code} {del_res}"
    print(f"Deleted test: {del_res}")

    code, check_del = api_request("GET", f"/lab-tests/{created_id}", token=admin_token)
    assert code == 404, f"Test should no longer exist, got code={code}"
    print("Confirmed test deleted (HTTP 404).")

    print("\n" + "=" * 70)
    print("ALL TESTS PASSED: Super Admin Lab Tests Feature is 100% Operational!")
    print("=" * 70)

if __name__ == "__main__":
    main()

