import os
import openpyxl
from datetime import datetime
from sqlalchemy.orm import Session
from app.db.session import engine, SessionLocal
from app.db.base import Base
from app.models.lab_test import LabTest, LabTestCategory, LabTestAuditLog

EXCEL_PATH = "/Users/apple/Desktop/Jovix my project/Clinic/lab price .xlsx"

def determine_category(code: str, name: str) -> str:
    code_u = (code or "").upper().strip()
    name_u = (name or "").upper().strip()

    if code_u.startswith("PR"):
        return "Profiles & Health Packages"
    elif code_u.startswith("IM"):
        return "Immunology & Endocrinology"
    elif code_u.startswith("BI"):
        return "Biochemistry & Metabolic"
    elif code_u.startswith("MI"):
        return "Microbiology & Cultures"
    elif code_u.startswith("SE"):
        return "Serology & Infectious Diseases"
    elif code_u.startswith("HE"):
        return "Hematology & Blood"
    elif code_u.startswith("CG"):
        return "Coagulation & Hemostasis"
    elif code_u.startswith("FC"):
        return "Flow Cytometry & Molecular"
    
    # Name-based fallbacks
    if "PROFILE" in name_u or "STUDIES" in name_u:
        return "Profiles & Health Packages"
    elif "CULTURE" in name_u:
        return "Microbiology & Cultures"
    elif "ANTIBODY" in name_u or "ANTIGEN" in name_u or "ELISA" in name_u:
        return "Serology & Infectious Diseases"
    elif "GLUCOSE" in name_u or "CREATININE" in name_u or "LIPASE" in name_u:
        return "Biochemistry & Metabolic"
    return "Special Diagnostic Tests"


def determine_sample_type(name: str) -> str:
    name_u = (name or "").upper().strip()
    if "URINE" in name_u or "CUE" in name_u:
        return "Urine (Clean Catch Midstream)"
    elif "STOOL" in name_u:
        return "Stool Specimen"
    elif "CULTURE - ANAEROBIC (ONLY BLOOD)" in name_u or "CULTURE AND SENSITIVITY - AEROBIC (BLOOD)" in name_u:
        return "Blood Culture Bottle (Sterile Collection)"
    elif "BLOOD GROUP" in name_u or "HEMOGLOBIN" in name_u or "HB " in name_u:
        return "EDTA Whole Blood"
    elif "FLOW CYTOMETRY" in name_u:
        return "Heparinized / EDTA Whole Blood"
    elif "PROTHROMBIN" in name_u or "PT/INR" in name_u:
        return "Sodium Citrate Plasma (Blue Top)"
    elif "SERUM" in name_u or "LIPID" in name_u or "LFT" in name_u or "RFT" in name_u or "KFT" in name_u or "THYROID" in name_u:
        return "Serum (Gel / Red Top Tube)"
    return "Blood / Serum (Red / SST Tube)"


def determine_fasting(name: str) -> bool:
    name_u = (name or "").upper().strip()
    if "FASTING" in name_u:
        return True
    if "LIPID PROFILE" in name_u:
        return True
    if "IRON STUDIES" in name_u or "TIBC" in name_u:
        return True
    return False


def determine_turnaround(name: str, category: str) -> str:
    name_u = (name or "").upper().strip()
    if "CULTURE" in name_u:
        return "48–72 Hours (Culture Incubation)"
    if "FLOW CYTOMETRY" in name_u or "ELECTROPHORESIS" in name_u:
        return "24–48 Hours"
    if "AMH" in name_u or "VITAMIN" in name_u:
        return "12–24 Hours"
    return "Same Day (4–6 Hours)"


def determine_mrp(mrp, rate):
    if mrp is not None and mrp > 0:
        return float(mrp)
    
    # Fallback market MRP estimations for tests where MRP was left blank in excel
    r = float(rate or 0.0)
    if r == 35.0: # Glucose
        return 70.0
    elif r == 60.0: # Cholesterol, Fasting & PP
        return 140.0
    elif r == 70.0: # Hemoglobin
        return 150.0
    elif r == 100.0: # Stool routine
        return 250.0
    elif r == 150.0: # RA Latex
        return 350.0
    elif r == 200.0: # Amylase
        return 600.0
    elif r == 240.0: # LFT with GGT
        return 900.0
    elif r == 250.0: # Iron serum
        return 600.0
    elif r == 350.0: # Culture conventional, Dengue NS1
        return 950.0
    elif r == 400.0: # Dengue rapid, Iron with ferritin
        return 1100.0
    elif r == 450.0: # Blood culture, Microalbumin
        return 1200.0
    elif r == 700.0: # Dengue IgG & IgM ELISA
        return 1600.0
    elif r == 800.0: # Dengue Profile ELISA
        return 1900.0
    return round(r * 2.2, 2)


def init_lab_tests():
    print("Creating lab_tests tables if not exist...")
    Base.metadata.create_all(bind=engine)

    db: Session = SessionLocal()
    try:
        print(f"Loading workbook from {EXCEL_PATH}...")
        wb = openpyxl.load_workbook(EXCEL_PATH)
        sheet = wb.active
        rows = list(sheet.iter_rows(values_only=True))[1:]

        categories_set = set()
        count_inserted = 0
        count_updated = 0

        for idx, r in enumerate(rows, 1):
            if not any(r):
                continue
            code_raw, name_raw, mrp_raw, rate_raw = r[0], r[1], r[2], r[3]
            if not code_raw or not name_raw:
                continue

            test_code = str(code_raw).strip()
            test_name = str(name_raw).strip()
            rate = float(rate_raw) if rate_raw is not None else 0.0
            mrp = determine_mrp(mrp_raw, rate)

            category = determine_category(test_code, test_name)
            categories_set.add(category)
            sample_type = determine_sample_type(test_name)
            fasting = determine_fasting(test_name)
            tat = determine_turnaround(test_name, category)

            # Preparation Instructions
            prep_instr = ""
            if fasting:
                prep_instr = "10–12 hours of overnight fasting required. Water intake is permitted. Avoid alcohol 24 hours prior."
            elif "URINE" in test_name.upper():
                prep_instr = "Clean-catch midstream morning urine sample preferred. Wash hands thoroughly before sample collection."
            elif "STOOL" in test_name.upper():
                prep_instr = "Collect fresh stool sample in a clean sterile container without urine or water contamination."
            elif "CULTURE" in test_name.upper():
                prep_instr = "Sample collection recommended before commencement of antibiotics therapy for highest diagnostic accuracy."
            elif "POST PRANDIAL" in test_name.upper() or "2 HOURS" in test_name.upper():
                prep_instr = "Blood sample must be drawn exactly 2 hours after commencing a regular balanced meal."
            else:
                prep_instr = "No specific fasting required. Routine sterile venous blood collection."

            desc = f"Diagnostic laboratory investigation for clinical screening, monitoring, and evaluation of {test_name.lower()}."
            test_id = f"LT-{test_code}"

            existing = db.query(LabTest).filter(LabTest.test_code == test_code).first()
            if existing:
                existing.test_name = test_name
                existing.category = category
                existing.department = "Pathology & Laboratory Medicine"
                existing.sample_type = sample_type
                existing.fasting_required = fasting
                existing.turnaround_time = tat
                existing.mrp = mrp
                existing.price = rate
                existing.description = desc
                existing.preparation_instructions = prep_instr
                existing.is_active = True
                existing.updated_at = datetime.utcnow()
                count_updated += 1
            else:
                new_test = LabTest(
                    id=test_id,
                    test_code=test_code,
                    test_name=test_name,
                    category=category,
                    department="Pathology & Laboratory Medicine",
                    sample_type=sample_type,
                    fasting_required=fasting,
                    turnaround_time=tat,
                    mrp=mrp,
                    price=rate,
                    description=desc,
                    preparation_instructions=prep_instr,
                    is_active=True,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow(),
                    created_by="Excel Import (lab price .xlsx)",
                )
                db.add(new_test)
                count_inserted += 1

        # Seed categories
        for cat_name in categories_set:
            cat_exist = db.query(LabTestCategory).filter(LabTestCategory.name == cat_name).first()
            if not cat_exist:
                db.add(LabTestCategory(
                    name=cat_name,
                    description=f"{cat_name} Diagnostic Tests & Profiles",
                    is_active=True,
                    created_by="Excel Import",
                    created_at=datetime.utcnow(),
                ))

        db.commit()
        total_in_db = db.query(LabTest).count()
        print(f"SUCCESS: Seeded {count_inserted} new tests, updated {count_updated} existing tests. Total lab tests in DB: {total_in_db}")
        print(f"Categories seeded ({len(categories_set)}): {', '.join(sorted(categories_set))}")

    except Exception as e:
        db.rollback()
        print(f"ERROR: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    init_lab_tests()

