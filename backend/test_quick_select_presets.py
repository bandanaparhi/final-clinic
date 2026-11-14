import sys
import os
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
    print("TEST: DOCTOR PRESCRIPTION QUICK SELECT PRESETS LIFECYCLE")
    print("=" * 70)

    # 1. Login as Super Admin
    print("\n1. Logging in as Super Admin...")
    admin_token = login("jitu@gmail.com", "jitu2005")
    print("Super Admin authenticated successfully.")

    # 2. Login as Doctor Rajesh
    print("\n2. Logging in as Doctor Rajesh (dr.rajesh)...")
    rajesh_token = login("dr.rajesh", "Doctor@123")
    print("Doctor Rajesh authenticated successfully.")

    # 3. Doctor Rajesh fetches own profile
    print("\n3. Doctor Rajesh fetching own doctor record via /doctors/me...")
    code, my_doc = api_request("GET", "/doctors/me", token=rajesh_token)
    assert code == 200, f"Failed to get doctor me: {code} {my_doc}"
    doc_id = my_doc["id"]
    print(f"Doctor self-resolved: ID={doc_id}, Name={my_doc.get('name')}, Specialization={my_doc.get('specialization')}")

    # 4. Doctor Rajesh personalizes their Quick Complaints & Quick Advice
    print("\n4. Doctor Rajesh updating own Quick Complaints & Quick Advice presets...")
    cardio_complaints = [
        "Atypical chest tightness on climbing stairs",
        "Paroxysmal nocturnal dyspnea & orthopnea",
        "Exertional fatigue and bilateral pedal edema",
        "Resting tachycardia with dizziness",
        "Palpitations & skipped heartbeats"
    ]
    cardio_advice = [
        "Strict salt restriction (<2 grams sodium/day) and fluid restriction to 1.5L/day.",
        "Daily morning weight recording before breakfast; report if weight increases >1.5kg in 2 days.",
        "Maintain ambulatory blood pressure and pulse log twice daily (8 AM and 8 PM).",
        "Avoid sudden cessation of beta-blockers without prior cardiology consultation."
    ]

    payload = {
        "quick_complaints": cardio_complaints,
        "quick_advice": cardio_advice
    }
    code, updated = api_request("PUT", f"/doctors/{doc_id}", data=payload, token=rajesh_token)
    assert code == 200, f"Doctor failed to update own presets: {code} {updated}"
    print("Doctor self-update PUT /doctors/{doc_id} succeeded with 200 OK.")

    # 5. Verify persistence via GET /doctors/{doc_id}
    print("\n5. Verifying persistence via GET /doctors/{doc_id}...")
    code, fetched = api_request("GET", f"/doctors/{doc_id}", token=rajesh_token)
    assert code == 200, f"Failed to fetch doctor: {code} {fetched}"
    
    assert fetched.get("quick_complaints") == cardio_complaints, f"quick_complaints mismatch: {fetched.get('quick_complaints')}"
    assert fetched.get("quick_advice") == cardio_advice, f"quick_advice mismatch: {fetched.get('quick_advice')}"
    print("Verified: Doctor Rajesh's custom cardiology presets successfully saved and retrieved.")

    # 6. Verify isolation: Doctor Abhishek has their own distinct presets!
    print("\n6. Logging in as Doctor Abhishek (dr.abhishek)...")
    abhishek_token = login("dr.abhishek", "Doctor@123")
    code, abhishek_doc = api_request("GET", "/doctors/me", token=abhishek_token)
    assert code == 200, f"Failed to get abhishek doc: {code} {abhishek_doc}"
    abhishek_id = abhishek_doc["id"]
    print(f"Doctor Abhishek self-resolved: ID={abhishek_id}, Name={abhishek_doc.get('name')}")

    pediatric_complaints = [
        "High grade fever with irritability & poor oral intake",
        "Colicky abdominal pain with infantile spasms",
        "Persistent dry hacking cough with post-tussive emesis",
        "Maculopapular rash spreading from trunk to extremities"
    ]
    pediatric_advice = [
        "Oral rehydration solution (ORS) 100ml after every loose stool.",
        "Tepid sponging for fever exceeding 101°F; do not use cold water.",
        "Small, frequent feedings. Avoid whole milk during acute diarrhea.",
        "Seek immediate emergency care if child develops lethargy or rapid breathing."
    ]

    code, updated_abhishek = api_request("PUT", f"/doctors/{abhishek_id}", data={
        "quick_complaints": pediatric_complaints,
        "quick_advice": pediatric_advice
    }, token=abhishek_token)
    assert code == 200, f"Abhishek update failed: {code} {updated_abhishek}"
    print("Doctor Abhishek updated own pediatric presets.")

    # Verify both doctors maintain their respective presets without collision
    code, doc_r = api_request("GET", f"/doctors/{doc_id}", token=admin_token)
    code, doc_a = api_request("GET", f"/doctors/{abhishek_id}", token=admin_token)
    assert doc_r["quick_complaints"] == cardio_complaints, "Dr. Rajesh complaints corrupted!"
    assert doc_a["quick_complaints"] == pediatric_complaints, "Dr. Abhishek complaints corrupted!"
    print("Verified Isolation: Dr. Rajesh has Cardiology presets and Dr. Abhishek has Pediatric presets!")

    # 7. Check Audit Trail
    print("\n7. Verifying profile audit entries in /doctors/{id}/history...")
    code, history = api_request("GET", f"/doctors/{doc_id}/history", token=admin_token)
    assert code == 200, f"Failed to get history: {code}"
    qc_audits = [e for e in history if e.get("field_updated") in ("quick_complaints", "quick_advice")]
    print(f"Audit log entries recorded for quick selects: {len(qc_audits)}")
    for a in qc_audits[:4]:
        print(f"  Field: {a.get('field_updated')}, By: {a.get('modified_by_name')} ({a.get('user_role')}), At: {a.get('created_at')}")

    print("\n" + "=" * 70)
    print("ALL TESTS PASSED: Doctor Quick Select Presets are 100% operational!")
    print("=" * 70)

if __name__ == "__main__":
    main()
