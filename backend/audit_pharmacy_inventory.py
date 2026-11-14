import os
import sys
import json
import openpyxl
from datetime import datetime, date
from decimal import Decimal
from collections import defaultdict, Counter

# Ensure backend path is on sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice, Payment
from sqlalchemy import func

def run_full_audit():
    print("================================================================================")
    print("PHARMACY INVENTORY DATA AUDIT & RECONCILIATION ANALYSIS")
    print("================================================================================")
    
    db = SessionLocal()
    
    # 1. DATABASE AUDIT
    print("\n--- 1. DATABASE RECORDS INSPECTION ---")
    db_medicines = db.query(Medicine).all()
    db_batches = db.query(MedicineBatch).all()
    db_movements = db.query(StockMovement).all()
    db_dispensing = db.query(DispensingRecord).all()
    db_invoices = db.query(Invoice).all()
    db_payments = db.query(Payment).all()
    
    print(f"Total Database Medicine Records: {len(db_medicines)}")
    print(f"Total Database Medicine Batch Records: {len(db_batches)}")
    print(f"Total Database Stock Movements: {len(db_movements)}")
    print(f"Total Database Dispensing Records: {len(db_dispensing)}")
    print(f"Total Database Invoices: {len(db_invoices)}")
    print(f"Total Database Payments: {len(db_payments)}")
    
    # Check duplicate names in DB
    db_med_names = [m.name for m in db_medicines]
    db_med_name_counts = Counter(db_med_names)
    db_dup_names = {k: v for k, v in db_med_name_counts.items() if v > 1}
    print(f"Unique Medicine Names in DB: {len(db_med_name_counts)}")
    print(f"Duplicate Medicine Master Names in DB: {db_dup_names or 'None'}")
    
    # Check DB Batches per medicine
    batches_per_med = defaultdict(list)
    for b in db_batches:
        batches_per_med[b.medicine_id].append(b)
    
    # Check orphaned batches
    med_ids = {m.id for m in db_medicines}
    orphaned_batches = [b for b in db_batches if b.medicine_id not in med_ids]
    print(f"Orphaned Batches (no matching medicine_id): {len(orphaned_batches)}")
    
    # Check duplicate batch numbers in DB
    batch_num_counts = Counter(b.batch_number for b in db_batches)
    dup_batch_nums = {k: v for k, v in batch_num_counts.items() if v > 1}
    print(f"Duplicate Batch Numbers across all DB batches: {dup_batch_nums}")
    
    # 2. SOURCE EXCEL AUDIT: inventory%20medicine.xlsx vs Medicine Database.xlsx
    excel_path_src = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "inventory%20medicine.xlsx"))
    excel_path_calc = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "Medicine Database.xlsx"))
    
    print(f"\n--- 2. EXCEL SOURCE FILES INSPECTION ---")
    print(f"Source file 1 (Inventory Medicine): {excel_path_src}")
    print(f"Source file 2 (Medicine Database): {excel_path_calc}")
    
    wb_src = openpyxl.load_workbook(excel_path_src, data_only=True)
    ws_src = wb_src['Inventory Medicine']
    
    src_rows = []
    for r in range(2, ws_src.max_row + 1):
        s_no = ws_src.cell(row=r, column=1).value
        if s_no is None:
            continue
        code = ws_src.cell(row=r, column=2).value
        name = ws_src.cell(row=r, column=3).value
        hsn = ws_src.cell(row=r, column=4).value
        batch = ws_src.cell(row=r, column=5).value
        stock = ws_src.cell(row=r, column=6).value
        breakdown = ws_src.cell(row=r, column=7).value
        strips = ws_src.cell(row=r, column=8).value
        loose = ws_src.cell(row=r, column=9).value
        free = ws_src.cell(row=r, column=10).value
        pack_size = ws_src.cell(row=r, column=11).value
        cost = ws_src.cell(row=r, column=12).value
        mrp = ws_src.cell(row=r, column=13).value
        sell = ws_src.cell(row=r, column=14).value
        cgst = ws_src.cell(row=r, column=15).value
        sgst = ws_src.cell(row=r, column=16).value
        igst = ws_src.cell(row=r, column=17).value
        mfg = ws_src.cell(row=r, column=18).value
        exp = ws_src.cell(row=r, column=19).value
        exp_alert = ws_src.cell(row=r, column=20).value
        status = ws_src.cell(row=r, column=21).value
        total_units = ws_src.cell(row=r, column=22).value
        
        src_rows.append({
            'row_idx': r,
            's_no': int(s_no),
            'item_code': str(code).strip() if code is not None else '',
            'name': str(name).strip() if name else '',
            'hsn': str(int(hsn)) if isinstance(hsn, (int, float)) and hsn > 0 else (str(hsn).strip() if hsn else ''),
            'batch_no': str(int(batch)) if isinstance(batch, (int, float)) and int(batch) == batch else (str(batch).strip() if batch else ''),
            'stock_qty': int(stock or 0),
            'breakdown': str(breakdown).strip() if breakdown else '',
            'strips': int(strips or 0),
            'loose': int(loose or 0),
            'free_qty': int(free or 0),
            'pack_size': int(pack_size or 10),
            'purchase_price': float(cost or 0.0),
            'mrp': float(mrp or 0.0),
            'selling_price': float(sell or 0.0),
            'cgst': float(cgst or 0.0),
            'sgst': float(sgst or 0.0),
            'igst': float(igst or 0.0),
            'mfg_date': mfg,
            'exp_date': exp,
            'exp_alert': str(exp_alert).strip() if exp_alert else '',
            'status': str(status).strip() if status else 'Active',
            'total_units': int(total_units or 0),
        })
        
    print(f"Total Rows Parsed from inventory%20medicine.xlsx: {len(src_rows)}")
    
    # 3. 16 SPECIFIC AUDIT CHECKS
    print("\n--- 3. DETAILED 16 AUDIT CHECKS ---")
    
    # Check 1: Total medicine records in DB
    print(f"1. Total medicine records in DB: {len(db_medicines)}")
    
    # Check 2: Total unique medicine names
    src_unique_names = set(r['name'] for r in src_rows)
    print(f"2. Total unique medicine names in source: {len(src_unique_names)}")
    
    # Check 3: Total batch records
    print(f"3. Total batch records in source: {len(src_rows)}, in DB: {len(db_batches)}")
    
    # Check 4: Duplicate medicine masters / naming variants in source
    # Normalized name comparisons
    normalized_map = defaultdict(list)
    for r in src_rows:
        # Normalize: remove non-alphanumeric, lowercase, collapse spaces
        import re
        norm = re.sub(r'[^a-zA-Z0-9]', '', r['name']).lower()
        normalized_map[norm].append(r)
        
    print("\n4. Potential Duplicate Medicine Masters / Variants in Source:")
    duplicate_groups = []
    for norm, rows in normalized_map.items():
        distinct_display_names = set(r['name'] for r in rows)
        if len(distinct_display_names) > 1:
            print(f"   - Group '{norm}': Display names {distinct_display_names}")
            for r in rows:
                print(f"       S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', HSN='{r['hsn']}', Stock={r['stock_qty']}, Free={r['free_qty']}")
            duplicate_groups.append((norm, distinct_display_names, rows))
            
    # Also check typos specifically like HYPPYNERV vs HAPPYNERV
    print("\n   Known Typo Analysis:")
    for r in src_rows:
        if 'HYPPY' in r['name'] or 'HAPPY' in r['name']:
            print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', HSN='{r['hsn']}', Cost={r['purchase_price']}, MRP={r['mrp']}")
        if 'NEEDLE' in r['name']:
            print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', HSN='{r['hsn']}', Cost={r['purchase_price']}, MRP={r['mrp']}")
        if 'TELMIRAAY' in r['name'].upper() or 'TELMI' in r['name'].upper():
            print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', HSN='{r['hsn']}', Stock={r['stock_qty']}, Free={r['free_qty']}")

    # Check 5: Duplicate batch records
    print("\n5. Duplicate Batch Numbers in Source:")
    batch_map = defaultdict(list)
    for r in src_rows:
        batch_map[r['batch_no']].append(r)
    for b_no, rows in batch_map.items():
        if len(rows) > 1:
            print(f"   - Batch '{b_no}' appears {len(rows)} times:")
            for r in rows:
                print(f"       S.No {r['s_no']}: Name='{r['name']}', Stock={r['stock_qty']}, Free={r['free_qty']}, HSN='{r['hsn']}'")

    # Check 6: Missing batch numbers
    missing_batch = [r for r in src_rows if not r['batch_no']]
    print(f"\n6. Missing Batch Numbers in Source: {len(missing_batch)}")
    for r in missing_batch:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}'")

    # Check 7: Missing HSN codes
    missing_hsn = [r for r in src_rows if not r['hsn']]
    print(f"\n7. Missing HSN Codes in Source: {len(missing_hsn)}")
    for r in missing_hsn:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}'")

    # Check 8: Stock quantities & packaging consistency
    print("\n8. Stock Quantity & Packaging Consistency Check:")
    mismatched_packaging = []
    for r in src_rows:
        # Check if strips * pack_size + loose == stock_qty
        expected_calc = (r['strips'] * r['pack_size']) + r['loose']
        if expected_calc != r['stock_qty'] and r['breakdown'] != '':
            print(f"   - Mismatch S.No {r['s_no']}: Name='{r['name']}', Breakdown='{r['breakdown']}', strips={r['strips']}, pack={r['pack_size']}, loose={r['loose']} -> calc={expected_calc} vs recorded stock={r['stock_qty']}")
            mismatched_packaging.append(r)
        if r['total_units'] != (r['stock_qty'] + r['free_qty']):
            print(f"   - Total units mismatch S.No {r['s_no']}: recorded={r['total_units']} vs sum={r['stock_qty'] + r['free_qty']}")
    if not mismatched_packaging:
        print("   All packaging breakdowns match strip * pack_size + loose exactly!")

    # Check 9: Missing purchase prices
    missing_cost = [r for r in src_rows if r['purchase_price'] <= 0]
    print(f"\n9. Missing or Zero Purchase Prices in Source: {len(missing_cost)}")
    for r in missing_cost:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Cost={r['purchase_price']}")

    # Check 10: Missing MRP and selling prices
    missing_mrp = [r for r in src_rows if r['mrp'] <= 0]
    missing_sell = [r for r in src_rows if r['selling_price'] <= 0]
    print(f"\n10. Missing or Zero MRP in Source: {len(missing_mrp)}, Missing Selling Price: {len(missing_sell)}")

    # Check 11: Incorrect GST information
    gst_issues = []
    for r in src_rows:
        tot_gst = r['cgst'] + r['sgst'] + r['igst']
        if tot_gst not in [0.0, 5.0, 12.0, 18.0, 28.0]:
            gst_issues.append(r)
    print(f"\n11. Non-standard GST Rates: {len(gst_issues)}")
    for r in gst_issues:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', CGST={r['cgst']}, SGST={r['sgst']}, IGST={r['igst']}")

    # Check 12: Missing manufacturing dates
    missing_mfg = [r for r in src_rows if not r['mfg_date']]
    print(f"\n12. Missing Manufacturing Dates in Source: {len(missing_mfg)}")
    for r in missing_mfg:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}'")

    # Check 13: Missing expiry dates
    missing_exp = [r for r in src_rows if not r['exp_date']]
    print(f"\n13. Missing Expiry Dates in Source: {len(missing_exp)}")
    for r in missing_exp:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}'")

    # Check 14: Expired medicines
    today = date.today()
    expired_items = []
    for r in src_rows:
        if r['exp_date']:
            d = r['exp_date'].date() if hasattr(r['exp_date'], 'date') else r['exp_date']
            if isinstance(d, date) and d < today:
                expired_items.append((r, d))
    print(f"\n14. Expired Medicines (Expiry date < {today}): {len(expired_items)}")
    for r, d in expired_items:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', ExpDate={d}, Stock={r['stock_qty']}")

    # Check 15: Incorrect stock status in DB or Source
    status_issues = []
    for r in src_rows:
        if r['stock_qty'] == 0 and r['status'] == 'Active' and r['free_qty'] == 0:
            status_issues.append(r)
    print(f"\n15. Status Inconsistencies (Stock 0 but marked Active): {len(status_issues)}")
    for r in status_issues:
        print(f"   - S.No {r['s_no']}: Name='{r['name']}', Batch='{r['batch_no']}', Status='{r['status']}'")

    # Check 16: Medicine records that cannot be matched confidently
    print("\n16. Medicine matching confidence analysis:")
    # Look for items with unclear naming or anomalous characters
    anomalous = []
    for r in src_rows:
        if not r['name'] or len(r['name']) < 2:
            anomalous.append(r)
    print(f"   Anomalous records: {len(anomalous)}")

    # 4. FINANCIAL TOTALS RECONCILIATION
    total_stock = sum(r['stock_qty'] for r in src_rows)
    total_free = sum(r['free_qty'] for r in src_rows)
    total_all_units = sum(r['total_units'] for r in src_rows)
    
    # Valuation: unit cost * stock_qty, unit mrp * stock_qty
    total_cost_basis = sum(r['purchase_price'] * r['stock_qty'] for r in src_rows)
    total_mrp_basis = sum(r['mrp'] * r['stock_qty'] for r in src_rows)
    
    print("\n--- 4. FINANCIAL & STOCK TOTALS ---")
    print(f"Total Paid Stock Units: {total_stock:,}")
    print(f"Total Free Units: {total_free:,}")
    print(f"Total Inventory Units (Paid + Free): {total_all_units:,}")
    print(f"Total Cost Valuation (Paid Stock): ₹{total_cost_basis:,.2f}")
    print(f"Total MRP Valuation (Paid Stock): ₹{total_mrp_basis:,.2f}")
    if total_cost_basis > 0:
        margin = ((total_mrp_basis - total_cost_basis) / total_cost_basis) * 100
        print(f"Overall Profit Margin: {margin:.2f}%")

    db.close()
    print("\nAudit completed.")

if __name__ == '__main__':
    run_full_audit()

