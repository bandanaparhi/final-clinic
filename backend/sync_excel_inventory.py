import openpyxl
import re
from datetime import datetime, date
from decimal import Decimal
from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch
from app.core.cache import fast_cache
from sqlalchemy import text

EXCEL_FILE = "/Users/apple/Desktop/Jovix my project/Clinic/Medicine Database.xlsx"

def determine_category_and_dosage(name: str, pkg: str, hsn: str):
    name_upper = name.upper()
    
    # 1. Surgical & Consumables
    consumables_keywords = [
        "BLADE", "CREPE", "COTTON", "CATH", "DISPOVAN", "CANNULA", "GLOVES",
        "SPIRIT", "SURGICAL", "SYRINGE", "NEEDLE", "BANDAGE", "GAUZE", "IV SET"
    ]
    if any(k in name_upper for k in consumables_keywords):
        return "Surgical & Consumables", "Consumable"
        
    # 2. Ointments & Topicals
    if any(k in name_upper for k in ["OINTMENT", "GEL", "CREAM", "LOTION", "EMULGEL", "PVPI"]):
        return "Dermatology & Topicals", "Ointment"
        
    # 3. Injections
    if any(k in name_upper for k in ["INJ", "INJECTION", "INFUSION", "VIAL", "AMP"]):
        return "Injectables", "Injection"
        
    # 4. Syrups & Suspensions
    if any(k in name_upper for k in ["SYRUP", "SUSP", "SUSPENSION", "DROPS", "SOLUTION"]):
        return "Pediatrics & Syrups", "Syrup"
        
    # 5. Vitamins & Supplements
    if any(k in name_upper for k in ["VIT", "D3", "CALCIUM", "TCAL", "STEON", "SOLIS", "ZINC", "MINERAL", "FOLIC"]):
        dosage = "Capsule" if "CAP" in name_upper or "SOFTGEL" in name_upper else "Tablet"
        return "Vitamins & Supplements", dosage
        
    # 6. Cardiovascular & Hypertension
    if any(k in name_upper for k in ["TELM", "ROSU", "ATOR", "AMLOD", "METOP", "CARD"]):
        return "Cardiovascular", "Tablet"
        
    # 7. Antidiabetic
    if any(k in name_upper for k in ["PRACTO", "GLIM", "METFOR", "SITA", "VILD", "DIAB"]):
        return "Antidiabetic", "Tablet"
        
    # 8. Gastrointestinal & Antacids
    if any(k in name_upper for k in ["ESVANTA", "DESVANTA", "PANTO", "RABEP", "OMEP", "GELUS", "DIGEST"]):
        return "Gastrointestinal", "Tablet"
        
    # 9. Antibiotics & Anti-infectives
    if any(k in name_upper for k in ["CEF", "AMOX", "AZITH", "LIZO", "CIPRO", "LEVO", "BACT", "CLAV"]):
        return "Antibiotics", "Tablet"
        
    # 10. Respiratory & Allergy
    if any(k in name_upper for k in ["BILA", "MONTE", "LEVO", "CET", "COUGH", "RESP"]):
        return "Respiratory & Allergy", "Tablet"

    # 11. Analgesics & Anti-inflammatory
    if any(k in name_upper for k in ["PARA", "ACECLO", "DICLO", "ETO", "IBU", "PAIN"]):
        return "Analgesics & Anti-inflammatory", "Tablet"

    # Default fallback
    dosage = "Tablet"
    if "strip" in pkg.lower():
        dosage = "Tablet"
    elif "cap" in name_upper:
        dosage = "Capsule"
    elif "unit" in pkg.lower():
        dosage = "Consumable"
        
    return "General Medicine", dosage

def sync_inventory():
    print("=== SYNCHRONIZING MEDICINE INVENTORY WITH EXCEL DATABASE ===")
    wb = openpyxl.load_workbook(EXCEL_FILE, data_only=True)
    ws = wb['Sheet1']
    
    excel_rows = []
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i >= 8 and r[1] is not None and r[2] is not None:
            # Excel columns:
            # 1: S.No, 2: Name, 3: HSN, 4: Batch, 5: Stock Units, 6: Free Units, 7: Pack Size,
            # 8: Unit Cost, 9: Unit MRP, 10: Total Cost, 11: Total MRP, 12: Margin %, 13: GST Rate,
            # 14: Mfg Date, 15: Expiry Date, 16: Packaging Breakdown, 17: Status
            mfg_d = None
            if hasattr(r[14], 'date'):
                mfg_d = r[14].date()
            elif isinstance(r[14], date):
                mfg_d = r[14]

            exp_d = None
            if hasattr(r[15], 'date'):
                exp_d = r[15].date()
            elif isinstance(r[15], date):
                exp_d = r[15]

            excel_rows.append({
                's_no': int(r[1]),
                'name': str(r[2]).strip(),
                'hsn_code': str(int(r[3])) if isinstance(r[3], (int, float)) and r[3] > 0 else (str(r[3]).strip() if r[3] else ''),
                'batch_no': str(r[4]).strip() if r[4] else '',
                'stock_qty': int(r[5] or 0),
                'free_qty': int(r[6] or 0),
                'pack_size': int(r[7] or 10),
                'unit_cost': round(float(r[8] or 0.0), 2),
                'unit_mrp': round(float(r[9] or 0.0), 2),
                'total_cost': round(float(r[10] or 0.0), 2),
                'total_mrp': round(float(r[11] or 0.0), 2),
                'margin_pct': float(r[12] or 0.0),
                'gst_rate': float(r[13] or 0.0),
                'mfg_date': mfg_d,
                'exp_date': exp_d,
                'packaging': str(r[16]).strip() if r[16] else '',
                'status': str(r[17]).strip() if r[17] else 'Active',
            })
            
    print(f"Read {len(excel_rows)} batch lines from Excel.")
    
    # Group by unique medicine name preserving order of first appearance
    medicines_grouped = {}
    for row in excel_rows:
        name = row['name']
        if name not in medicines_grouped:
            medicines_grouped[name] = []
        medicines_grouped[name].append(row)
        
    print(f"Grouped into {len(medicines_grouped)} distinct medicines.")
    
    db = SessionLocal()
    try:
        # 1. Clear existing batches and medicines
        db.execute(text("DELETE FROM medicine_batches"))
        db.execute(text("DELETE FROM medicines"))
        db.commit()
        print("Cleared existing medicine_batches and medicines tables.")
        
        # 2. Re-create medicines and batches
        med_index = 101
        batch_index = 101
        
        total_inv_cost = 0.0
        total_inv_mrp = 0.0
        total_inv_stock = 0
        total_inv_free = 0
        
        med_objects = []
        batch_objects = []

        for name, batches in medicines_grouped.items():
            first_b = batches[0]
            # Primary active batch (with remaining stock if any, else the first batch)
            active_b = next((b for b in batches if b['stock_qty'] > 0), first_b)
            
            med_id = f"MED-{med_index}"
            med_index += 1
            
            total_stock = sum(b['stock_qty'] for b in batches)
            total_free = sum(b['free_qty'] for b in batches)
            sum_cost = sum(b['total_cost'] for b in batches)
            sum_mrp = sum(b['total_mrp'] for b in batches)
            
            total_inv_stock += total_stock
            total_inv_free += total_free
            total_inv_cost += sum_cost
            total_inv_mrp += sum_mrp
            
            category, dosage_form = determine_category_and_dosage(name, active_b['packaging'], active_b['hsn_code'])
            
            # Status derivation
            status = "In Stock"
            if total_stock == 0:
                status = "Out of Stock"
            elif total_stock <= 20:
                status = "Low Stock"
            elif active_b['status'] == "Low Stock" and total_stock <= 20:
                status = "Low Stock"
                
            gst_pct = round(active_b['gst_rate'] * 100, 1)
            half_gst = round(gst_pct / 2.0, 2)
            
            med = Medicine(
                id=med_id,
                name=name,
                generic_name=name,
                category=category,
                dosage_form=dosage_form,
                strength="",
                pack_size=active_b['pack_size'],
                stock_qty=total_stock,
                free_qty=total_free,
                min_stock_level=20,
                reorder_level=20,
                unit_price=active_b['unit_mrp'],
                selling_price=Decimal(str(active_b['unit_mrp'])),
                cost_price=active_b['unit_cost'],
                purchase_price=Decimal(str(active_b['unit_cost'])),
                mrp=Decimal(str(active_b['unit_mrp'])),
                gst_percent=gst_pct,
                cgst_percent=Decimal(str(half_gst)),
                sgst_percent=Decimal(str(half_gst)),
                igst_percent=Decimal("0.00"),
                batch_no=active_b['batch_no'],
                expiry_date=active_b['exp_date'].strftime("%Y-%m-%d") if active_b['exp_date'] else "",
                manufacturing_date=active_b['mfg_date'],
                manufacturer="Standard Pharma",
                rack_location="Shelf A-1",
                hsn_code=active_b['hsn_code'],
                sku=f"SKU-{med_id}",
                status=status,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            med_objects.append(med)
            
            # Add all batches for this medicine
            for b in batches:
                b_id = f"BATCH-{batch_index}"
                batch_index += 1
                
                b_status = b['status']
                if b['stock_qty'] == 0:
                    b_status = "Out of Stock" if b_status != "Low Stock" else "Low Stock"
                elif b['stock_qty'] <= 20:
                    b_status = "Low Stock"
                else:
                    b_status = "Active"
                    
                b_gst = round(b['gst_rate'] * 100, 1)
                b_half_gst = round(b_gst / 2.0, 2)
                
                batch_obj = MedicineBatch(
                    id=b_id,
                    medicine_id=med.id,
                    batch_number=b['batch_no'],
                    hsn_code=b['hsn_code'],
                    batch_quantity=b['stock_qty'],
                    free_quantity=b['free_qty'],
                    pack_size=b['pack_size'],
                    purchase_price=Decimal(str(b['unit_cost'])),
                    mrp=Decimal(str(b['unit_mrp'])),
                    selling_price=Decimal(str(b['unit_mrp'])),
                    cgst_percent=Decimal(str(b_half_gst)),
                    sgst_percent=Decimal(str(b_half_gst)),
                    igst_percent=Decimal("0.00"),
                    manufacturing_date=b['mfg_date'],
                    expiry_date=b['exp_date'],
                    minimum_stock_level=20,
                    stock_status=b_status,
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                batch_objects.append(batch_obj)
                
        print(f"Prepared {len(med_objects)} medicines and {len(batch_objects)} batches.")
        db.add_all(med_objects)
        db.flush()
        db.add_all(batch_objects)
        db.commit()
        print("Database commit completed successfully.")
        
        # 3. Verify counts & valuations
        db_med_count = db.execute(text("SELECT count(*) FROM medicines")).scalar()
        db_batch_count = db.execute(text("SELECT count(*) FROM medicine_batches")).scalar()
        db_stock_sum = db.execute(text("SELECT sum(stock_qty) FROM medicines")).scalar()
        db_batch_stock_sum = db.execute(text("SELECT sum(batch_quantity) FROM medicine_batches")).scalar()
        db_free_sum = db.execute(text("SELECT sum(free_qty) FROM medicines")).scalar()
        
        print("\n=== SYNCHRONIZATION RESULTS ===")
        print(f"Distinct Medicines: {db_med_count} (Expected: {len(medicines_grouped)})")
        print(f"Total Batches: {db_batch_count} (Expected: {len(excel_rows)})")
        print(f"Total Stock: {db_stock_sum} units (Expected: 12786)")
        print(f"Total Free: {db_free_sum} units (Expected: 1099)")
        print(f"Total Inventory Cost (Investment): ₹{total_inv_cost:,.2f} (Expected: ₹1,695,556.93)")
        print(f"Total Retail Value (MRP): ₹{total_inv_mrp:,.2f} (Expected: ₹2,303,096.79)")
        print(f"Total Projected Profit: ₹{(total_inv_mrp - total_inv_cost):,.2f} (Expected: ₹607,539.86)")
        print(f"Overall Margin: {((total_inv_mrp - total_inv_cost) / total_inv_mrp * 100):.2f}%")
        
        fast_cache.clear()
        print("In-memory cache cleared.")
        
    except Exception as e:
        db.rollback()
        print(f"Error during synchronization: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    sync_inventory()
