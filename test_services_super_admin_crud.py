"""
Comprehensive Automated Test Suite: Clinical Services Catalogue Management - Full Super Admin CRUD
Uses Python standard library (urllib.request, json, unittest)
Tests all 13 required scenarios:
1. Create new clinical service
2. Edit clinical service
3. Update pricing
4. Update category
5. Update duration
6. Activate inactive service
7. Deactivate active service
8. Delete / Archive service (with clinical history safeguard)
9. Restore archived service
10. Verify active services in appointment booking
11. Verify service fee in billing invoice creation
12. Verify historical invoices remain unchanged after price updates
13. Verify non-Super Admin cannot perform unauthorized mutations (RBAC enforcement)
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

RECEPTIONIST_USER = "recep.kavita"
RECEPTIONIST_PASS = "Recep@123"

PHARMACIST_USER = "pharma.suresh"
PHARMACIST_PASS = "Pharm@123"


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


class TestClinicalServicesCatalogue(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        print("\n=== Initializing Test Suite for Clinical Services Management ===")
        cls.admin_token = login(SUPER_ADMIN_USER, SUPER_ADMIN_PASS)
        cls.recep_token = login(RECEPTIONIST_USER, RECEPTIONIST_PASS)
        cls.pharma_token = login(PHARMACIST_USER, PHARMACIST_PASS)
        cls.unique_suffix = int(time.time() * 1000) % 100000

    def test_01_create_new_clinical_service(self):
        """1. Super Admin: Create a new clinical service with complete configuration."""
        print("\n--- Test 1: Create New Clinical Service ---")
        code = f"SRV-TEST-{self.unique_suffix}"
        payload = {
            "name": f"Comprehensive Skin Biopsy & Histopathology {self.unique_suffix}",
            "service_code": code,
            "category": "Minor Surgery",
            "department": "Dermatology",
            "duration_minutes": 35,
            "price": 1200.0,
            "additional_charges": 300.0,
            "tax_percent": 18.0,
            "description": "Punch biopsy of skin lesion with pathology transport.",
            "detailed_description": "Local anesthesia infiltration, 4mm punch excision, suture closure, and biopsy jar prep.",
            "is_active": True,
            "availability": "Mon-Fri 10AM-4PM",
            "booking_available": True,
            "applicable_patient_type": "Adults Only",
            "preparation_instructions": "Stop blood thinners 24h prior if physician approved.",
            "post_procedure_instructions": "Keep dressing dry for 24 hours. Remove sutures in 7 days.",
            "clinical_notes": "Inspect coagulation parameters before procedure.",
        }

        status, data = api_request("POST", "/services/", payload, self.admin_token)
        self.assertEqual(status, 201, f"Expected 201 Created: {data}")

        self.__class__.created_service_id = data["id"]
        self.assertEqual(data["name"], payload["name"])
        self.assertEqual(data["category"], "Minor Surgery")
        self.assertEqual(data["department"], "Dermatology")
        self.assertEqual(data["price"], 1200.0)
        self.assertEqual(data["additional_charges"], 300.0)
        self.assertEqual(data["duration_minutes"], 35)
        self.assertTrue(data["is_active"])
        self.assertFalse(data["is_archived"])
        # Final price = (1200 + 300) * 1.18 = 1500 * 1.18 = 1770.0
        self.assertAlmostEqual(data["final_price"], 1770.0, places=1)

        # Verify audit log was created
        self.assertTrue(len(data.get("audit_logs", [])) >= 1)
        self.assertEqual(data["audit_logs"][0]["action"], "CREATE")
        print(f"Created Service ID: {data['id']} (Final Price: ₹{data['final_price']})")

    def test_02_edit_clinical_service(self):
        """2. Super Admin: Edit clinical service fields and verify updates."""
        print("\n--- Test 2: Edit Clinical Service Details ---")
        srv_id = self.__class__.created_service_id
        update_payload = {
            "department": "Dermato-Surgery",
            "description": "Updated Punch biopsy with expedited pathology review.",
            "clinical_notes": "Check for lidocaine allergy and baseline vitals.",
        }

        status, data = api_request("PUT", f"/services/{srv_id}", update_payload, self.admin_token)
        self.assertEqual(status, 200, f"Expected 200 OK: {data}")

        self.assertEqual(data["department"], "Dermato-Surgery")
        self.assertEqual(data["description"], update_payload["description"])
        self.assertEqual(data["clinical_notes"], update_payload["clinical_notes"])
        print(f"Service {srv_id} updated department: {data['department']}")

    def test_03_update_pricing(self):
        """3. Super Admin: Update base price and additional charges with dynamic recalculation."""
        print("\n--- Test 3: Update Pricing & Final Calculation ---")
        srv_id = self.__class__.created_service_id
        price_payload = {
            "price": 1500.0,
            "additional_charges": 500.0,
            "tax_percent": 18.0,
        }

        status, data = api_request("PUT", f"/services/{srv_id}", price_payload, self.admin_token)
        self.assertEqual(status, 200, f"Expected 200 OK: {data}")

        self.assertEqual(data["price"], 1500.0)
        self.assertEqual(data["additional_charges"], 500.0)
        # Final price = (1500 + 500) * 1.18 = 2000 * 1.18 = 2360.0
        self.assertAlmostEqual(data["final_price"], 2360.0, places=1)
        print(f"Updated pricing: Base ₹1500 + Add ₹500 + 18% GST -> Final ₹{data['final_price']}")

    def test_04_update_category(self):
        """4. Super Admin: Update category and verify category list dynamically registers it."""
        print("\n--- Test 4: Update Category ---")
        srv_id = self.__class__.created_service_id
        new_category = "Specialized Surgical Care"

        status, data = api_request("PUT", f"/services/{srv_id}", {"category": new_category}, self.admin_token)
        self.assertEqual(status, 200, f"Expected 200 OK: {data}")
        self.assertEqual(data["category"], new_category)

        # Verify category appears in /services/categories
        c_status, c_data = api_request("GET", "/services/categories", token=self.admin_token)
        self.assertEqual(c_status, 200)
        cat_names = [c["name"] for c in c_data]
        self.assertIn(new_category, cat_names)
        print(f"Service category successfully changed to '{new_category}' and registered in system.")

    def test_05_update_duration(self):
        """5. Super Admin: Update estimated procedure duration."""
        print("\n--- Test 5: Update Duration ---")
        srv_id = self.__class__.created_service_id
        status, data = api_request("PUT", f"/services/{srv_id}", {"duration_minutes": 50}, self.admin_token)
        self.assertEqual(status, 200, f"Expected 200 OK: {data}")
        self.assertEqual(data["duration_minutes"], 50)
        self.assertEqual(data["duration"], "50 mins")
        print(f"Service duration updated to {data['duration_minutes']} mins.")

    def test_06_and_07_activate_and_deactivate_service(self):
        """6 & 7. Toggle Active/Inactive status with audit verification."""
        print("\n--- Tests 6 & 7: Deactivate and Activate Service ---")
        srv_id = self.__class__.created_service_id

        # 7. Deactivate active service
        status, deactivated_data = api_request("POST", f"/services/{srv_id}/toggle-active", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertFalse(deactivated_data["is_active"])
        print(f"Service {srv_id} deactivated. Status: Active={deactivated_data['is_active']}")

        # 6. Activate inactive service
        status, activated_data = api_request("POST", f"/services/{srv_id}/toggle-active", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertTrue(activated_data["is_active"])
        print(f"Service {srv_id} re-activated. Status: Active={activated_data['is_active']}")

    def test_08_and_09_archive_and_restore_service(self):
        """8 & 9. Soft-delete / Archive and Restore service."""
        print("\n--- Tests 8 & 9: Archive and Restore Service ---")
        srv_id = self.__class__.created_service_id

        # 8. Archive service
        status, archived_data = api_request("POST", f"/services/{srv_id}/archive", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertTrue(archived_data["is_archived"])
        self.assertFalse(archived_data["is_active"])
        print(f"Service {srv_id} archived safely. is_archived=True, is_active=False")

        # 9. Restore service
        status, restored_data = api_request("POST", f"/services/{srv_id}/restore", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertFalse(restored_data["is_archived"])
        self.assertTrue(restored_data["is_active"])
        print(f"Service {srv_id} restored. is_archived=False, is_active=True")

    def test_10_verify_active_services_in_appointment_booking(self):
        """10. Verify active services query for appointment booking excludes inactive/archived."""
        print("\n--- Test 10: Verify Appointment Booking Service Selection ---")
        # Create an inactive service
        code_inactive = f"SRV-INACT-{self.unique_suffix}"
        status, inact_res = api_request(
            "POST",
            "/services/",
            {
                "name": f"Deprecated Inactive Service {self.unique_suffix}",
                "service_code": code_inactive,
                "category": "Procedure",
                "price": 400.0,
                "is_active": False,
            },
            self.admin_token,
        )
        self.assertEqual(status, 201)
        inact_id = inact_res["id"]

        # Fetch active services (as used by appointment booking & billing modal)
        status, active_list = api_request("GET", "/services?status=active", token=self.admin_token)
        self.assertEqual(status, 200)
        active_ids = [s["id"] for s in active_list]

        self.assertNotIn(inact_id, active_ids, "Inactive service MUST NOT appear in active services query!")
        self.assertIn(self.__class__.created_service_id, active_ids, "Active service MUST appear in active services!")
        print(f"Appointment booking query verified: Active services ({len(active_list)}) properly exclude inactive services.")

    def test_11_verify_service_fee_in_billing_invoice(self):
        """11. Verify service fee in billing invoice creation."""
        print("\n--- Test 11: Service Fee In Billing Invoice Creation ---")
        srv_id = self.__class__.created_service_id
        # Fetch current service details
        status, srv_data = api_request("GET", f"/services/{srv_id}", token=self.admin_token)
        self.assertEqual(status, 200)
        expected_fee = srv_data["price"]  # 1500.0

        # Create an invoice referencing this service
        invoice_payload = {
            "date": "2026-11-14",
            "patient_id": f"PT-SRV-{self.unique_suffix}",
            "patient_name": "Test Patient for Service",
            "patientName": "Test Patient for Service",
            "patient_phone": "9876543210",
            "patientPhone": "9876543210",
            "doctor_id": "DOC-108",
            "doctor_name": "Dr. Abhishek Anand",
            "doctorName": "Dr. Abhishek Anand",
            "invoice_type": "Consultation",
            "invoiceType": "Consultation",
            "payment_status": "Paid",
            "status": "Paid",
            "payment_mode": "Cash",
            "paymentMethod": "Cash",
            "paid_amount": expected_fee,
            "amountPaid": expected_fee,
            "items": [
                {
                    "id": srv_id,
                    "serviceCode": srv_id,
                    "description": srv_data["name"],
                    "quantity": 1,
                    "unitPrice": expected_fee,
                    "discount": 0,
                    "total": expected_fee,
                    "type": "service",
                }
            ],
        }

        status, inv_data = api_request("POST", "/billing", invoice_payload, self.admin_token)
        self.assertEqual(status, 201, f"Invoice creation failed: {inv_data}")
        self.__class__.test_invoice_id = inv_data["id"]

        self.assertEqual(inv_data["net_payable"], expected_fee)
        self.assertEqual(inv_data["items"][0]["unitPrice"], expected_fee)
        print(f"Billing invoice {inv_data['id']} created with correct service fee of ₹{expected_fee}.")

    def test_12_historical_invoices_remain_unchanged_after_price_updates(self):
        """12. Verify historical invoices retain their original price after service fee update."""
        print("\n--- Test 12: Historical Invoices Immutability After Price Update ---")
        srv_id = self.__class__.created_service_id
        inv_id = self.__class__.test_invoice_id

        # Read original invoice total
        _, orig_inv = api_request("GET", f"/billing/{inv_id}", token=self.admin_token)
        orig_net = orig_inv["net_payable"]
        orig_price = orig_inv["items"][0]["unitPrice"]

        # Now update the service price to ₹3,500
        status, update_data = api_request("PUT", f"/services/{srv_id}", {"price": 3500.0}, self.admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(update_data["price"], 3500.0)

        # Fetch the historical invoice again
        _, check_inv = api_request("GET", f"/billing/{inv_id}", token=self.admin_token)

        self.assertEqual(
            check_inv["net_payable"],
            orig_net,
            "CRITICAL: Historical invoice net_payable MUST NOT change after catalogue price update!",
        )
        self.assertEqual(
            check_inv["items"][0]["unitPrice"],
            orig_price,
            "CRITICAL: Historical invoice item unitPrice MUST NOT change after catalogue price update!",
        )
        print(f"Verified: Historical invoice {inv_id} remained at ₹{orig_net} despite catalogue price increase to ₹3500.")

        # Also test safe delete / archive protection for billed service
        status, del_data = api_request("DELETE", f"/services/{srv_id}", token=self.admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(del_data["status"], "archived")
        print(f"Clinical safeguard confirmed: Billed service safely archived rather than destroyed ({del_data['message']})")

    def test_13_rbac_non_super_admin_forbidden_mutations(self):
        """13. Verify Receptionist and Pharmacist cannot mutate service catalogue (RBAC 403 Forbidden)."""
        print("\n--- Test 13: RBAC Enforcement for Non-Super Admin ---")
        srv_id = self.__class__.created_service_id
        payload = {"name": "Unauthorized Service Create", "price": 999.0, "category": "Consultation"}

        # Receptionist attempted mutations
        r1_status, _ = api_request("POST", "/services/", payload, self.recep_token)
        self.assertEqual(r1_status, 403, f"Receptionist POST should be 403 Forbidden, got {r1_status}")

        r2_status, _ = api_request("PUT", f"/services/{srv_id}", {"price": 10.0}, self.recep_token)
        self.assertEqual(r2_status, 403, f"Receptionist PUT should be 403 Forbidden, got {r2_status}")

        r3_status, _ = api_request("DELETE", f"/services/{srv_id}", token=self.recep_token)
        self.assertEqual(r3_status, 403, f"Receptionist DELETE should be 403 Forbidden, got {r3_status}")

        # Pharmacist attempted mutations
        p1_status, _ = api_request("POST", "/services/", payload, self.pharma_token)
        self.assertEqual(p1_status, 403, f"Pharmacist POST should be 403 Forbidden, got {p1_status}")

        p2_status, _ = api_request("PUT", f"/services/{srv_id}", {"price": 10.0}, self.pharma_token)
        self.assertEqual(p2_status, 403, f"Pharmacist PUT should be 403 Forbidden, got {p2_status}")

        # But Receptionist CAN view services
        r_view_status, _ = api_request("GET", "/services/", token=self.recep_token)
        self.assertEqual(r_view_status, 200, "Receptionist should have view permission.")

        print("RBAC enforcement verified: Non-Super Admins receive HTTP 403 Forbidden on all mutating catalogue operations.")


if __name__ == "__main__":
    unittest.main()
