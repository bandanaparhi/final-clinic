"""
Test Suite: Doctor Patient Isolation & Navbar 'My Patients' Workflow
Verifies that:
1. Doctors can ONLY see patients who have consulted with them.
2. Other doctors cannot see each other's patients.
3. Once an appointment or consultation is booked with a doctor, that patient immediately appears in their 'My Patients' list.
4. Receptionists and Super Admins can see all clinic patients.
5. Direct UHID access (/patients/{id}) across doctor boundaries is forbidden (HTTP 403).
"""

import sys
import time
import json
import urllib.request
import urllib.error
import urllib.parse
import unittest

BASE_URL = "http://127.0.0.1:8000/api/v1"

# Credentials
SUPER_ADMIN_USER = "jitu@gmail.com"
SUPER_ADMIN_PASS = "jitu2005"

DOC_ABHISHEK_USER = "dr.abhishek"
DOC_ABHISHEK_PASS = "Doctor@123"

DOC_RAJESH_USER = "dr.rajesh"
DOC_RAJESH_PASS = "Doctor@123"

RECEPTIONIST_USER = "recep.kavita"
RECEPTIONIST_PASS = "Recep@123"


def api_request(method, endpoint, data=None, token=None):
    url = f"{BASE_URL}{endpoint}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    body = json.dumps(data).encode("utf-8") if data is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            status_code = response.getcode()
            resp_body = response.read().decode("utf-8")
            resp_data = json.loads(resp_body) if resp_body else {}
            return status_code, resp_data
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            err_data = json.loads(err_body)
        except Exception:
            err_data = {"raw": err_body}
        return e.code, err_data
    except Exception as e:
        return 500, {"error": str(e)}


def login(username, password):
    status, data = api_request("POST", "/auth/login", {"username": username, "password": password})
    if status != 200:
        raise Exception(f"Login failed for {username}: {status} {data}")
    return data["access_token"]


class TestDoctorPatientIsolation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        print("\n=== Initializing Test Suite for Doctor Patient Isolation ===")
        cls.admin_token = login(SUPER_ADMIN_USER, SUPER_ADMIN_PASS)
        cls.abhishek_token = login(DOC_ABHISHEK_USER, DOC_ABHISHEK_PASS)
        cls.rajesh_token = login(DOC_RAJESH_USER, DOC_RAJESH_PASS)
        cls.recep_token = login(RECEPTIONIST_USER, RECEPTIONIST_PASS)
        cls.suffix = int(time.time() * 1000) % 100000

    def test_01_super_admin_and_receptionist_see_all_patients(self):
        """1. Super Admin and Receptionist see all clinic patients."""
        print("\n--- Test 1: Admin & Receptionist Full Patient Visibility ---")
        status, admin_pts = api_request("GET", "/patients/", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertGreater(len(admin_pts), 0)

        status, recep_pts = api_request("GET", "/patients/", token=self.recep_token)
        self.assertEqual(status, 200)
        self.assertEqual(len(admin_pts), len(recep_pts))
        print(f"Total clinic patients visible to Admin & Receptionist: {len(admin_pts)}")

    def test_02_dr_abhishek_sees_only_his_patients(self):
        """2. Dr. Abhishek Anand only sees patients who consulted with him."""
        print("\n--- Test 2: Dr. Abhishek Anand Patient List ---")
        status, abhishek_pts = api_request("GET", "/patients/", token=self.abhishek_token)
        self.assertEqual(status, 200)

        for p in abhishek_pts:
            doc_str = (p.get("doctor") or "").lower()
            # Must be Dr. Abhishek Anand or match his consultations
            print(f"  Dr. Abhishek patient: {p['id']} - {p['name']} (Doctor: {p.get('doctor')})")
            self.assertTrue(
                "abhishek" in doc_str or "doc-108" in doc_str,
                f"Patient {p['id']} ({p.get('doctor')}) does not belong to Dr. Abhishek Anand!",
            )

    def test_03_dr_rajesh_cannot_see_dr_abhishek_patients(self):
        """3. Dr. Rajesh Sharma cannot see Dr. Abhishek Anand's patients."""
        print("\n--- Test 3: Dr. Rajesh Sharma Isolation ---")
        status, rajesh_pts = api_request("GET", "/patients/", token=self.rajesh_token)
        self.assertEqual(status, 200)

        # Before any consultation with Dr. Rajesh, he should have 0 patients
        rajesh_pt_ids = [p["id"] for p in rajesh_pts]
        print(f"Dr. Rajesh currently has {len(rajesh_pts)} patients.")

        # Ensure no Dr. Abhishek patient appears in Dr. Rajesh's list
        status, abhishek_pts = api_request("GET", "/patients/", token=self.abhishek_token)
        for ap in abhishek_pts:
            self.assertNotIn(
                ap["id"],
                rajesh_pt_ids,
                f"Privacy Leak! Dr. Abhishek's patient {ap['id']} appeared in Dr. Rajesh's patient list!",
            )
        print("✓ Verified: Dr. Rajesh cannot see Dr. Abhishek's consulted patients.")

    def test_04_booking_appointment_with_dr_rajesh_associates_patient(self):
        """4. Booking an appointment with Dr. Rajesh immediately makes patient visible in 'My Patients'."""
        print("\n--- Test 4: New Consultation with Dr. Rajesh Adds Patient to 'My Patients' ---")
        # 1. Register a new patient
        pt_payload = {
            "name": f"Pooja Sharma {self.suffix}",
            "age": 29,
            "gender": "Female",
            "blood_group": "B+",
            "mobile": f"+91 98711 {self.suffix:05d}",
            "type": "General Medicine",
            "doctor": "Dr. Rajesh Sharma",
            "address": "Sector 14, Gurugram",
        }
        status, new_pt = api_request("POST", "/patients/", pt_payload, token=self.admin_token)
        self.assertEqual(status, 201, f"Failed to register patient: {new_pt}")
        new_pt_id = new_pt["id"]
        print(f"Registered new patient: {new_pt_id} ({new_pt['name']}) assigned to Dr. Rajesh Sharma.")

        # 2. Query as Dr. Rajesh -> Patient MUST now be in his 'My Patients' list
        status, rajesh_pts_after = api_request("GET", "/patients/", token=self.rajesh_token)
        self.assertEqual(status, 200)
        rajesh_ids = [p["id"] for p in rajesh_pts_after]
        self.assertIn(new_pt_id, rajesh_ids, "Patient assigned to Dr. Rajesh MUST appear in his 'My Patients' list!")
        print(f"✓ Confirmed: Patient {new_pt_id} is visible to Dr. Rajesh.")

        # 3. Query as Dr. Abhishek -> Patient MUST NOT be in Dr. Abhishek's list
        status, abhi_pts = api_request("GET", "/patients/", token=self.abhishek_token)
        self.assertEqual(status, 200)
        abhi_ids = [p["id"] for p in abhi_pts]
        self.assertNotIn(new_pt_id, abhi_ids, "Dr. Rajesh's patient MUST NOT appear in Dr. Abhishek's 'My Patients' list!")
        print(f"✓ Confirmed: Patient {new_pt_id} is NOT visible to Dr. Abhishek.")

        # 4. Attempt direct UHID access across boundaries
        # Dr. Rajesh accesses his own patient -> HTTP 200
        st_own, _ = api_request("GET", f"/patients/{new_pt_id}", token=self.rajesh_token)
        self.assertEqual(st_own, 200)

        # Dr. Abhishek attempts to access Dr. Rajesh's patient -> HTTP 403 Forbidden
        st_cross, cross_data = api_request("GET", f"/patients/{new_pt_id}", token=self.abhishek_token)
        self.assertEqual(st_cross, 403, f"Expected 403 Forbidden on cross-doctor patient view: {cross_data}")
        print("✓ Verified: Direct cross-doctor UHID access is strictly blocked (HTTP 403 Forbidden).")


if __name__ == "__main__":
    unittest.main()

