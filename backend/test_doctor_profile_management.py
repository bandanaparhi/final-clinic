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

def login(email, password):
    status, data = api_call("/auth/login", method="POST", payload={"username": email, "password": password})
    if status != 200:
        raise Exception(f"Login failed for {email}: status {status}, response: {data}")
    return data.get("access_token"), data.get("user", {})

def test_doctor_profile_management():
    print("==================================================")
    print("DOCTOR PROFILE MANAGEMENT E2E VERIFICATION SUITE")
    print("==================================================")

    # 1. Doctor Login
    print("\n[TEST 1] Doctor Login & Self-Identification (Dr. Rajesh Sharma)...")
    dr_token, dr_user = login("dr.rajesh@clinic.com", "Doctor@123")
    print(f"✓ Logged in as Dr. Rajesh Sharma (User ID: {dr_user.get('id')}, Doctor ID: {dr_user.get('doctor_id')})")

    # Fetch own profile via /me
    status, my_doc = api_call("/doctors/me", method="GET", token=dr_token)
    assert status == 200, f"Expected 200 from /doctors/me, got {status}: {my_doc}"
    assert my_doc["id"] == "DOC-102", f"Expected DOC-102, got {my_doc['id']}"
    print(f"✓ GET /api/v1/doctors/me resolved correctly to: {my_doc['name']} ({my_doc['id']})")

    # 2. Doctor Self-Service Profile Update
    print("\n[TEST 2] Doctor Self-Service Profile Update...")
    update_payload = {
        "qualifications": "MBBS, MD (Cardiology), DM",
        "bio": "Senior interventional cardiologist with 12+ years specializing in coronary interventions, hypertension, and preventive cardiac wellness.",
        "consultation_duration": 20,
        "languages": ["English", "Hindi", "Bengali"],
        "clinical_expertise": ["Interventional Cardiology", "Hypertension Management", "Echocardiography", "Preventive Cardiac Care"],
        "areas_of_interest": ["Heart Failure", "Radial Angiography", "Preventive Cardiology"],
        "registration_number": "MCI-CARDIO-88912",
        "medical_council": "Medical Council of India & Delhi Medical Council"
    }
    status, updated_doc = api_call("/doctors/DOC-102", method="PUT", payload=update_payload, token=dr_token)
    assert status == 200, f"Update failed: {status} {updated_doc}"
    assert updated_doc["qualifications"] == update_payload["qualifications"]
    assert updated_doc["consultation_duration"] == 20
    assert updated_doc["registration_number"] == update_payload["registration_number"]
    print("✓ Doctor self-update succeeded with 200 OK")
    print(f"  Qualifications: {updated_doc['qualifications']}")
    print(f"  Duration: {updated_doc['consultation_duration']} mins")
    print(f"  Registration: {updated_doc['registration_number']} ({updated_doc['medical_council']})")

    # 3. Doctor Isolation Security Check (Doctor must NOT be able to edit another doctor's profile)
    print("\n[TEST 3] Doctor Isolation Security Check (Dr. Rajesh attempting to edit Dr. Abhishek)...")
    status_tamper, resp_tamper = api_call(
        "/doctors/DOC-108",
        method="PUT",
        payload={"name": "Dr. Rajesh Hacked Dr. Abhishek", "consultation_fee": "₹1"},
        token=dr_token
    )
    print(f"  Attempted PUT /api/v1/doctors/DOC-108 -> Response status: {status_tamper}")
    assert status_tamper == 403, f"SECURITY BREACH! Expected 403 Forbidden, got {status_tamper}: {resp_tamper}"
    print("✓ Strict Doctor Isolation Enforced: HTTP 403 Forbidden returned when modifying another doctor!")

    # Attempt status change on another doctor
    status_tamper_st, resp_tamper_st = api_call(
        "/doctors/DOC-108/account-status",
        method="PUT",
        payload={"status": "Inactive"},
        token=dr_token
    )
    print(f"  Attempted PUT /api/v1/doctors/DOC-108/account-status -> Response status: {status_tamper_st}")
    assert status_tamper_st == 403, f"Expected 403 Forbidden, got {status_tamper_st}: {resp_tamper_st}"
    print("✓ Strict Doctor Isolation Enforced: Only Super Admin can modify account status!")

    # 4. Doctor Profile Photo Upload
    print("\n[TEST 4] Doctor Profile Photo Upload...")
    dummy_photo_data = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    status_photo, resp_photo = api_call(
        "/doctors/DOC-102/upload-photo",
        method="POST",
        payload={"photo": dummy_photo_data},
        token=dr_token
    )
    assert status_photo == 200, f"Photo upload failed: {status_photo} {resp_photo}"
    print("✓ Photo upload succeeded with 200 OK")

    # 5. Doctor Document Upload (Degree Certificate)
    print("\n[TEST 5] Doctor Document Upload (Degree Certificate)...")
    status_doc, resp_doc = api_call(
        "/doctors/DOC-102/documents",
        method="POST",
        payload={
            "title": "DM Cardiology Degree Certificate",
            "type": "Degree",
            "url": "https://clinic-storage.local/certs/dm_cardiology_rajesh.pdf"
        },
        token=dr_token
    )
    assert status_doc == 200, f"Document upload failed: {status_doc} {resp_doc}"
    print("✓ Qualification document uploaded successfully")

    # 6. Super Admin Full Control & Audit Trail
    print("\n[TEST 6] Super Admin Login & Full Management...")
    sa_token, sa_user = login("jitu@gmail.com", "jitu2005")
    print(f"✓ Logged in as Super Admin ({sa_user.get('name')})")

    # Super Admin modifies Dr. Rajesh's fee & department
    sa_edit_payload = {
        "consultation_fee": "₹850",
        "department": "Department of Adult & Pediatric Cardiology"
    }
    status_sa_edit, doc_after_sa = api_call("/doctors/DOC-102", method="PUT", payload=sa_edit_payload, token=sa_token)
    assert status_sa_edit == 200, f"Super Admin edit failed: {status_sa_edit} {doc_after_sa}"
    assert doc_after_sa["consultation_fee"] == "₹850"
    assert doc_after_sa["department"] == sa_edit_payload["department"]
    print("✓ Super Admin edit succeeded: Consultation Fee set to ₹850, Department updated")

    # 7. Super Admin toggles doctor account status
    print("\n[TEST 7] Super Admin Account Status Toggle...")
    status_deact, resp_deact = api_call(
        "/doctors/DOC-102/account-status",
        method="PUT",
        payload={"status": "Inactive"},
        token=sa_token
    )
    assert status_deact == 200
    assert resp_deact["status"] == "Inactive"
    print("✓ Super Admin successfully deactivated doctor (Status: Inactive)")

    status_react, resp_react = api_call(
        "/doctors/DOC-102/account-status",
        method="PUT",
        payload={"status": "Active"},
        token=sa_token
    )
    assert status_react == 200
    assert resp_react["status"] == "Active"
    print("✓ Super Admin successfully reactivated doctor (Status: Active)")

    # 8. Audit Trail Verification
    print("\n[TEST 8] Audit Trail History Retrieval...")
    status_audit, audit_trail = api_call("/doctors/DOC-102/history", method="GET", token=sa_token)
    assert status_audit == 200, f"Audit history fetch failed: {status_audit}"
    assert len(audit_trail) > 0, "Expected non-empty audit trail!"
    print(f"✓ Found {len(audit_trail)} audit log records for DOC-102:")
    for a in audit_trail[:5]:
        print(f"  • [{a.get('created_at')}] Field '{a.get('field_updated')}' updated by {a.get('modified_by_name')} ({a.get('user_role')}): '{a.get('previous_value')}' -> '{a.get('new_value')}'")

    # 9. Cross-Module Consistency Check
    print("\n[TEST 9] Cross-Module Consistency Check (Appointments & OPD)...")
    status_all, all_docs = api_call("/doctors/", method="GET", token=sa_token)
    assert status_all == 200
    rajesh = next(d for d in all_docs if d["id"] == "DOC-102")
    assert rajesh["consultation_fee"] == "₹850"
    assert rajesh["consultation_duration"] == 20
    assert rajesh["status"] == "Active"
    print(f"✓ Public/Appointment Doctor list reflects updated fee ({rajesh['consultation_fee']}) and duration ({rajesh['consultation_duration']}m)")

    print("\n==================================================")
    print("ALL 9 TEST SUITES PASSED PERFECTLY (100% SUCCESS)!")
    print("==================================================")

if __name__ == "__main__":
    test_doctor_profile_management()
