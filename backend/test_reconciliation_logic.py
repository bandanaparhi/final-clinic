import os
import sys
import openpyxl
import re
from datetime import datetime, date
from decimal import Decimal
from collections import defaultdict

# Ensure backend path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sync_excel_inventory import determine_category_and_dosage

EXCEL_FILE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "inventory%20medicine.xlsx"))

def classify_medicine_enhanced(name: str, pkg: str, hsn: str):
    u = name.upper()
    
    # 1. Consumables & Surgical
    consumable_keys = [
        'BLADE', 'CREPE', 'COTTON', 'CATH', 'DISPOVAN', 'CANNULA', 'GLOVES',
        'SPIRIT', 'SURGICAL', 'SYRINGE', 'NEEDLE', 'BANDAGE', 'BANDGE', 'GAUZE',
        'IV SET', 'IV.SET', 'KENPORE', 'UROBAG', 'FOLEY', 'MICRON', 'VENE PORT',
        'FIXATOR'
    ]
    if any(k in u for k in consumable_keys):
        return 'Surgical & Consumables', 'Consumable'
        
    # 2. Infusions & Injections
    if any(k in u for k in ['NS 100', 'NS 500', 'RL 500', 'DNS 500', 'INFUSION', 'VIAL', 'AMP', 'INJ']):
        dosage = 'Infusion' if any(k in u for k in ['NS', 'RL', 'DNS']) else 'Injection'
        return 'Injectables & Infusions', dosage
        
    # 3. Topicals & Antiseptics
    if any(k in u for k in ['OINTMENT', 'GEL', 'CREAM', 'LOTION', 'EMULGEL', 'PVPI', 'JELLY', 'POVINANZ']):
        dosage = 'Gel' if 'JELLY' in u or 'GEL' in u else ('Solution' if 'SOL' in u else 'Ointment')
        return 'Dermatology & Topicals', dosage
        
    # 4. Syrups & Drops
    if any(k in u for k in ['SYRUP', 'SUSP', 'SUSPENSION', 'DROPS', 'DROP']):
        return 'Pediatrics & Syrups', 'Syrup' if 'SYRUP' in u else 'Drops'
        
    # 5. Vitamins & Supplements
    if any(k in u for k in ['VIT', 'D3', 'CALCIUM', 'TCAL', 'STEON', 'SOLIS', 'ZINC', 'MINERAL', 'FOLIC', 'IROLIX', 'OTINAX', 'CALONIX']):
        dosage = 'Capsule' if any(k in u for k in ['CAP', 'SOFTGEL', 'MAX CAP']) else 'Tablet'
        return 'Vitamins & Supplements', dosage
        
    # 6. Cardiovascular
    if any(k in u for k in ['TELM', 'ROSU', 'ATOR', 'AMLOD', 'METOP', 'CARD', 'TELISTA']):
        return 'Cardiovascular', 'Tablet'
        
    # 7. Antidiabetic
    if any(k in u for k in ['PRACTO', 'GLIM', 'METFOR', 'SITA', 'VILD', 'DIAB', 'SUSITA', 'EMPYKA', 'DAPATURN']):
        return 'Antidiabetic', 'Tablet'
        
    # 8. Gastrointestinal
    if any(k in u for k in ['ESVANTA', 'DESVANTA', 'PANTO', 'RABEP', 'OMEP', 'GELUS', 'DIGEST', 'OVERZYME']):
        dosage = 'Capsule' if 'CAP' in u or '25000' in u else 'Tablet'
        return 'Gastrointestinal', dosage
        
    # 9. Antibiotics
    if any(k in u for k in ['CEF', 'AMOX', 'AZITH', 'LIZO', 'CIPRO', 'LEVO', 'BACT', 'CLAV', 'OXYZUM', 'UTRINIX', 'CLARINOVA']):
        return 'Antibiotics', 'Tablet'
        
    # 10. Respiratory & Allergy
    if any(k in u for k in ['BILA', 'MONTE', 'LEVO', 'CET', 'COUGH', 'RESP']):
        return 'Respiratory & Allergy', 'Tablet'

    # 11. Analgesics & Anti-inflammatory
    if any(k in u for k in ['PARA', 'ACECLO', 'DICLO', 'ETO', 'IBU', 'PAIN', 'NERV']):
        return 'Analgesics & Anti-inflammatory', 'Tablet'

    return 'General Medicine', 'Tablet'

def get_canonical_name(name: str) -> str:
    cleaned = name.strip()
    u = cleaned.upper()
    if u == "HYPPYNERV LC":
        return "HAPPYNERV LC"
    if u == "D.NEEDLE 18G":
        return "D NEEDLE 18G"
    return cleaned

def dry_run():
    print("=== TESTING RECONCILIATION LOGIC (DRY RUN) ===")
    wb = openpyxl.load_workbook(EXCEL_FILE, data_only=True)
    ws = wb['Inventory Medicine']

    raw_rows = []
    for r in range(2, ws.max_row + 1):
        s_no = ws.cell(row=r, column=1).value
        if s_no is None:
            continue
        code = ws.cell(row=r, column=2).value
        name = ws.cell(row=r, column=3).value
        hsn = ws.cell(row=r, column=4).value
        batch = ws.cell(row=r, column=5).value
        stock = ws.cell(row=r, column=6).value
        breakdown = ws.cell(row=r, column=7).value
        free = ws.cell(row=r, column=10).value
        pack_size = ws.cell(row=r, column=11).value
        cost = ws.cell(row=r, column=12).value
        mrp = ws.cell(row=r, column=13).value
        sell = ws.cell(row=r, column=14).value
        cgst = ws.cell(row=r, column=15).value
        sgst = ws.cell(row=r, column=16).value
        igst = ws.cell(row=r, column=17).value
        mfg = ws.cell(row=r, column=18).value
        exp = ws.cell(row=r, column=19).value
        status = ws.cell(row=r, column=21).value
        
        # Clean batch number
        batch_clean = ""
        if batch is not None:
            if isinstance(batch, (int, float)):
                batch_clean = str(int(batch))
            else:
                batch_clean = str(batch).strip()
                if batch_clean.endswith(".0"):
                    batch_clean = batch_clean[:-2]

        # Clean HSN
        hsn_clean = ""
        if hsn is not None:
            if isinstance(hsn, (int, float)):
                hsn_clean = str(int(hsn))
            else:
                hsn_clean = str(hsn).strip()

        # Dates
        mfg_d = mfg.date() if hasattr(mfg, 'date') else (mfg if isinstance(mfg, date) else None)
        exp_d = exp.date() if hasattr(exp, 'date') else (exp if isinstance(exp, date) else None)

        raw_rows.append({
            's_no': int(s_no),
            'item_code': str(code).strip() if code is not None else '',
            'raw_name': str(name).strip(),
            'canonical_name': get_canonical_name(str(name).strip()),
            'hsn_code': hsn_clean,
            'batch_no': batch_clean,
            'stock_qty': int(stock or 0),
            'free_qty': int(free or 0),
            'pack_size': int(pack_size or 10),
            'purchase_price': round(float(cost or 0.0), 2),
            'mrp': round(float(mrp or 0.0), 2),
            'selling_price': round(float(sell or 0.0), 2),
            'cgst_percent': float(cgst or 0.0),
            'sgst_percent': float(sgst or 0.0),
            'igst_percent': float(igst or 0.0),
            'mfg_date': mfg_d,
            'expiry_date': exp_d,
            'breakdown': str(breakdown).strip() if breakdown else '',
            'status': str(status).strip() if status else 'Active',
        })

    print(f"Total rows parsed: {len(raw_rows)}")

    # Group by canonical name
    canonical_groups = defaultdict(list)
    for r in raw_rows:
        canonical_groups[r['canonical_name']].append(r)

    print(f"Total Canonical Medicine Masters: {len(canonical_groups)}")
    
    # Check medicines with multiple batches
    multi_batch = {k: v for k, v in canonical_groups.items() if len(v) > 1}
    print(f"\nMedicines with Multiple Batches ({len(multi_batch)} items):")
    for med_name, batches in multi_batch.items():
        print(f"  - {med_name} ({len(batches)} batches):")
        for b in batches:
            print(f"      S.No {b['s_no']}: Batch {b['batch_no']}, Stock={b['stock_qty']}, Free={b['free_qty']}, Cost={b['purchase_price']}, MRP={b['mrp']}, Exp={b['expiry_date']}")

    # Check totals
    total_stock = sum(r['stock_qty'] for r in raw_rows)
    total_free = sum(r['free_qty'] for r in raw_rows)
    total_cost = sum(r['purchase_price'] * r['stock_qty'] for r in raw_rows)
    total_mrp = sum(r['mrp'] * r['stock_qty'] for r in raw_rows)

    print("\nCalculated Totals:")
    print(f"  Total Paid Stock: {total_stock:,} units")
    print(f"  Total Free Stock: {total_free:,} units")
    print(f"  Total Physical Units: {total_stock + total_free:,} units")
    print(f"  Total Cost Basis: ₹{total_cost:,.2f}")
    print(f"  Total MRP Basis: ₹{total_mrp:,.2f}")
    print(f"  Profit Margin: {((total_mrp - total_cost)/total_cost)*100:.2f}%")

if __name__ == "__main__":
    dry_run()

