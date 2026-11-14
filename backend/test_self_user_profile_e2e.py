import sys
import json
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8000/api/v1"

def api_post(path, data, token=None):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), method='POST')
    req.add_header('Content-Type', 'application/json')
    if token:
        req.add_header('Authorization', f"Bearer {token}")
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode('utf-8'))

def api_put(path, data, token=None):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, data=json.dumps(data).encode('utf-8'), method='PUT')
    req.add_header('Content-Type', 'application/json')
    if token:
        req.add_header('Authorization', f"Bearer {token}")
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode('utf-8'))

def api_get(path, token=None):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url, method='GET')
    if token:
        req.add_header('Authorization', f"Bearer {token}")
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read().decode('utf-8'))

def test_user_profile():
    print("=== Testing Self-User Profile Management & Detailing ===")
    
    # 1. Pharmacist Login
    login_payload = {
        "username": "pharma.suresh@clinic.com",
        "password": "Pharm@123"
    }
    data = api_post("/auth/login", login_payload)
    token = data["access_token"]
    user = data["user"]
    user_id = user["id"]
    print(f"✅ Pharmacist logged in: {user['full_name']} (ID: {user_id}, Role: {user['role']})")
    
    # 2. Update Pharmacist's complete profile details
    update_payload = {
        "full_name": "Suresh K. Gupta",
        "email": "pharma.suresh@clinic.com",
        "phone": "+91 98765 43219",
        "department": "Main Pharmacy Counter & Emergency Dispensary",
        "qualifications": "B.Pharm (Hons), Registered Pharmacist (PCI)",
        "experience": "6+ Years Hospital Pharmacy",
        "languages": "English, Hindi, Punjabi",
        "bio": "Hospital Pharmacist leading clinical dispensing, drug interactions review, and medicine inventory control.",
        "address": "B-14, Green Park, New Delhi - 110016",
        "emergency_contact": "+91 98111 99999",
        "gender": "Male",
        "dob": "1992-08-20",
        "profile_photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    }
    
    updated_user = api_put(f"/users/{user_id}", update_payload, token=token)
    print("✅ Profile updated successfully via PUT /api/v1/users/{id}!")
    
    # Verify fields in update response
    assert updated_user["full_name"] == "Suresh K. Gupta", "full_name mismatch"
    assert updated_user["department"] == "Main Pharmacy Counter & Emergency Dispensary", "department mismatch"
    assert updated_user["qualifications"] == "B.Pharm (Hons), Registered Pharmacist (PCI)", "qualifications mismatch"
    assert updated_user["experience"] == "6+ Years Hospital Pharmacy", "experience mismatch"
    assert updated_user["languages"] == "English, Hindi, Punjabi", "languages mismatch"
    assert updated_user["gender"] == "Male", "gender mismatch"
    assert updated_user["dob"] == "1992-08-20", "dob mismatch"
    assert updated_user["address"] == "B-14, Green Park, New Delhi - 110016", "address mismatch"
    assert updated_user["emergency_contact"] == "+91 98111 99999", "emergency_contact mismatch"
    assert updated_user["profile_photo"].startswith("data:image/png;base64"), "profile_photo mismatch"
    print("✅ All 10 profile fields verified in PUT response!")
    
    # 3. Verify persistence via GET /auth/me
    me_data = api_get("/auth/me", token=token)
    assert me_data["department"] == "Main Pharmacy Counter & Emergency Dispensary", "GET /me department mismatch"
    assert me_data["qualifications"] == "B.Pharm (Hons), Registered Pharmacist (PCI)", "GET /me qualifications mismatch"
    assert me_data["bio"] == update_payload["bio"], "GET /me bio mismatch"
    assert me_data["address"] == update_payload["address"], "GET /me address mismatch"
    assert me_data["profile_photo"].startswith("data:image/png;base64"), "GET /me photo mismatch"
    print("✅ Verified GET /auth/me returns persisted profile details across session!")
    
    # 4. Verify Receptionist Profile update
    rec_login = api_post("/auth/login", {"username": "recep.kavita@clinic.com", "password": "Recep@123"})
    rec_token = rec_login["access_token"]
    rec_id = rec_login["user"]["id"]
    rec_update = api_put(f"/users/{rec_id}", {
        "full_name": "Kavita R. Mehta",
        "department": "OPD Front Desk & Patient Care",
        "qualifications": "B.A., PG Diploma in Hospital Administration",
        "experience": "4 years",
        "languages": "English, Hindi, Marathi",
        "bio": "Front Desk Receptionist managing patient appointments, billing triage, and UHID registrations."
    }, token=rec_token)
    assert rec_update["department"] == "OPD Front Desk & Patient Care"
    assert rec_update["qualifications"] == "B.A., PG Diploma in Hospital Administration"
    print("✅ Receptionist profile updated and verified successfully!")

    # 5. Verify Super Admin Profile Update
    admin_login = api_post("/auth/login", {"username": "jitu@gmail.com", "password": "jitu2005"})
    admin_token = admin_login["access_token"]
    admin_id = admin_login["user"]["id"]
    admin_update = api_put(f"/users/{admin_id}", {
        "full_name": "Dr. Abhisek Anand",
        "department": "Medical Director & Head of Clinical Operations",
        "qualifications": "MBBS, MD, MHA, Fellowship in Healthcare Management",
        "experience": "15+ Years",
        "languages": "English, Hindi, Maithili",
        "bio": "Super Administrator & Medical Director overseeing overall clinic quality standards, clinical governance, and system administration."
    }, token=admin_token)
    assert admin_update["department"] == "Medical Director & Head of Clinical Operations"
    print("✅ Super Admin self-user profile updated and verified successfully!")

    print("\n🎉 ALL SELF-USER PROFILE TESTS PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    test_user_profile()
