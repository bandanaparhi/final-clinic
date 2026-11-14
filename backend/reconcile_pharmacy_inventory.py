import os
import sys
import argparse
import openpyxl
from datetime import datetime, date
from decimal import Decimal
from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import text

# Ensure backend path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy.orm.attributes import flag_modified
from app.db.session import SessionLocal
from app.models.pharmacy import Medicine, MedicineBatch, StockMovement, DispensingRecord
from app.models.billing import Invoice
from app.core.cache import fast_cache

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

def parse_inventory_rows():
    wb = openpyxl.load_workbook(EXCEL_FILE, data_only=True)
    ws = wb['Inventory Medicine']

    parsed = []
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
        exp_alert = ws.cell(row=r, column=20).value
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

        parsed.append({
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
            'exp_alert': str(exp_alert).strip() if exp_alert else '',
            'breakdown': str(breakdown).strip() if breakdown else '',
            'status': str(status).strip() if status else 'Active',
        })
    return parsed

def reconcile_database(dry_run: bool = True):
    print("================================================================================")
    print(f"STARTING INVENTORY RECONCILIATION {'(DRY RUN)' if dry_run else '(LIVE COMMIT)'}")
    print("================================================================================")

    db = SessionLocal()
    parsed_rows = parse_inventory_rows()
    print(f"Loaded {len(parsed_rows)} batch rows from {EXCEL_FILE}")

    # Deduct dispensed quantities from historical test dispensing
    # DSP-20261114-6647: B P BLADE-11 (qty: 2)
    # DSP-20261114-6652: B P BLADE-11 (qty: 1), BILARAAY M (qty: 3)
    dispensed_deductions = {
        ('B P BLADE-11', '116250626'): 3,
        ('BILARAAY M', '25S2GTD138'): 3,
    }

    # Group rows by canonical medicine name
    grouped = defaultdict(list)
    for r in parsed_rows:
        grouped[r['canonical_name']].append(r)

    print(f"Grouped into {len(grouped)} distinct canonical medicines.")

    # Load existing medicines and batches from DB to preserve stable IDs
    existing_meds = db.query(Medicine).all()
    existing_med_map = {m.name: m for m in existing_meds}
    existing_med_id_map = {m.id: m for m in existing_meds}

    existing_batches = db.query(MedicineBatch).all()
    existing_batch_map = {(b.medicine_id, b.batch_number): b for b in existing_batches}
    existing_batch_id_map = {b.id: b for b in existing_batches}

    # Pre-allocate ID sequence numbers
    used_med_nums = []
    for m in existing_meds:
        if m.id.startswith("MED-"):
            try:
                used_med_nums.append(int(m.id.split("-")[1]))
            except ValueError:
                pass
    next_med_num = (max(used_med_nums) + 1) if used_med_nums else 101

    used_batch_nums = []
    for b in existing_batches:
        if b.id.startswith("BATCH-"):
            try:
                used_batch_nums.append(int(b.id.split("-")[1]))
            except ValueError:
                pass
    next_batch_num = (max(used_batch_nums) + 1) if used_batch_nums else 101

    # Keep track of updated or created entities
    reconciled_medicines = []
    reconciled_batches = []
    active_med_ids = set()
    active_batch_ids = set()

    today_date = date.today()

    for canon_name, batch_rows in grouped.items():
        # 1. Determine or retrieve Medicine ID
        med_entity = existing_med_map.get(canon_name)
        if not med_entity:
            # Check if an existing medicine had the raw name (e.g. HAPPYNERV LC vs HYPPYNERV LC)
            for r in batch_rows:
                if r['raw_name'] in existing_med_map:
                    med_entity = existing_med_map[r['raw_name']]
                    break
        
        if med_entity:
            med_id = med_entity.id
        else:
            med_id = f"MED-{next_med_num}"
            next_med_num += 1

        active_med_ids.add(med_id)

        first_row = batch_rows[0]
        cat, dos = classify_medicine_enhanced(canon_name, first_row['breakdown'], first_row['hsn_code'])

        # Aggregate batch values
        total_paid_stock = 0
        total_free_stock = 0
        total_cost_val = 0.0
        total_mrp_val = 0.0
        batches_for_med = []

        # Process each batch under this medicine
        # Handle duplicate batch entries like 22634C in D NEEDLE 18G
        merged_batches = {}
        for b_row in batch_rows:
            b_num = b_row['batch_no']
            if b_num not in merged_batches:
                merged_batches[b_num] = dict(b_row)
            else:
                # Merge quantities if identical batch appears twice under same medicine
                merged_batches[b_num]['stock_qty'] += b_row['stock_qty']
                merged_batches[b_num]['free_qty'] += b_row['free_qty']
                if b_row['mfg_date'] and not merged_batches[b_num]['mfg_date']:
                    merged_batches[b_num]['mfg_date'] = b_row['mfg_date']
                if b_row['expiry_date'] and not merged_batches[b_num]['expiry_date']:
                    merged_batches[b_num]['expiry_date'] = b_row['expiry_date']

        for b_num, b_row in merged_batches.items():
            # Check historical dispensing deduction
            deduction = dispensed_deductions.get((canon_name, b_num), 0)
            actual_stock_qty = max(0, b_row['stock_qty'] - deduction)

            # Determine batch ID
            b_entity = existing_batch_map.get((med_id, b_num))
            if not b_entity:
                # Also check old batch number formats (e.g. with .0, truncated 634C vs 22634C, or legacy B P BLADE)
                for (em_id, eb_num), eb in existing_batch_map.items():
                    if em_id == med_id:
                        if (eb_num == b_num or 
                            eb_num.startswith(b_num) or 
                            b_num.startswith(eb_num) or 
                            eb_num == f"{b_num}.0" or 
                            (med_entity and med_entity.name == "B P BLADE-11" and "6250626" in eb_num) or
                            (b_num == "22634C" and "634C" in eb_num)):
                            b_entity = eb
                            break
                # If still not found, check if this batch belonged to a merged old medicine (e.g. HYPPYNERV LC -> BATCH-111)
                if not b_entity:
                    for (em_id, eb_num), eb in existing_batch_map.items():
                        if eb_num == b_num or eb_num.startswith(b_num) or b_num.startswith(eb_num):
                            b_entity = eb
                            break

            if b_entity:
                batch_id = b_entity.id
            else:
                batch_id = f"BATCH-{next_batch_num}"
                next_batch_num += 1

            active_batch_ids.add(batch_id)

            # Financial metrics
            p_price = b_row['purchase_price']
            m_price = b_row['mrp']
            s_price = b_row['selling_price']
            cgst = b_row['cgst_percent']
            sgst = b_row['sgst_percent']
            igst = b_row['igst_percent']
            gst_total = round(cgst + sgst + igst, 2)

            batch_cost = round(actual_stock_qty * p_price, 2)
            batch_mrp = round(actual_stock_qty * m_price, 2)
            margin_pct = round(((m_price - p_price) / p_price * 100), 2) if p_price > 0 else 0.0

            # Determine batch stock status
            min_stock = 20 if cat != 'Surgical & Consumables' else 5
            total_b_units = actual_stock_qty + b_row['free_qty']
            if b_row['expiry_date'] and b_row['expiry_date'] < today_date:
                b_status = 'Expired'
            elif total_b_units <= 0:
                b_status = 'Out of Stock'
            elif total_b_units <= min_stock:
                b_status = 'Low Stock'
            else:
                b_status = 'Active'

            batches_for_med.append({
                'id': batch_id,
                'medicine_id': med_id,
                'batch_number': b_num,
                'hsn_code': b_row['hsn_code'],
                'batch_quantity': actual_stock_qty,
                'free_quantity': b_row['free_qty'],
                'pack_size': b_row['pack_size'],
                'purchase_price': p_price,
                'mrp': m_price,
                'selling_price': s_price,
                'cgst_percent': cgst,
                'sgst_percent': sgst,
                'igst_percent': igst,
                'manufacturing_date': b_row['mfg_date'],
                'expiry_date': b_row['expiry_date'],
                'minimum_stock_level': min_stock,
                'stock_status': b_status,
                's_no': b_row['s_no'],
                'packaging_breakdown': b_row['breakdown'],
                'total_cost': batch_cost,
                'total_mrp': batch_mrp,
                'margin_percent': margin_pct,
                'gst_rate': gst_total,
            })

            total_paid_stock += actual_stock_qty
            total_free_stock += b_row['free_qty']
            total_cost_val += batch_cost
            total_mrp_val += batch_mrp

        # Medicine Master Status & Attributes
        active_batch_info = next((b for b in batches_for_med if b['batch_quantity'] > 0), batches_for_med[0])
        total_med_units = total_paid_stock + total_free_stock
        min_stock = 20 if cat != 'Surgical & Consumables' else 5

        all_exp = all(b['stock_status'] == 'Expired' for b in batches_for_med)
        if all_exp:
            med_status = "Expired"
        elif total_med_units <= 0:
            med_status = "Out of Stock"
        elif total_med_units <= min_stock:
            med_status = "Low Stock"
        else:
            med_status = "In Stock"

        med_margin_pct = round(((total_mrp_val - total_cost_val) / total_cost_val * 100), 2) if total_cost_val > 0 else 0.0

        reconciled_medicines.append({
            'id': med_id,
            'name': canon_name,
            'generic_name': canon_name,
            'category': cat,
            'item_code': first_row['item_code'],
            'hsn_code': first_row['hsn_code'],
            'dosage_form': dos,
            'strength': '',
            'pack_size': first_row['pack_size'],
            'stock_qty': total_paid_stock,
            'free_qty': total_free_stock,
            'min_stock_level': min_stock,
            'reorder_level': min_stock,
            'unit_price': float(active_batch_info['selling_price']),
            'selling_price': active_batch_info['selling_price'],
            'cost_price': float(active_batch_info['purchase_price']),
            'purchase_price': active_batch_info['purchase_price'],
            'mrp': active_batch_info['mrp'],
            'cgst_percent': active_batch_info['cgst_percent'],
            'sgst_percent': active_batch_info['sgst_percent'],
            'igst_percent': active_batch_info['igst_percent'],
            'gst_percent': float(active_batch_info['gst_rate']),
            'batch_no': active_batch_info['batch_number'],
            'expiry_date': active_batch_info['expiry_date'].strftime('%Y-%m-%d') if active_batch_info['expiry_date'] else '',
            'manufacturing_date': active_batch_info['manufacturing_date'],
            'manufacturer': 'Standard Pharma',
            'rack_location': 'Shelf A-1',
            'status': med_status,
            's_no': first_row['s_no'],
            'packaging_breakdown': active_batch_info['packaging_breakdown'],
            'total_cost': total_cost_val,
            'total_mrp': total_mrp_val,
            'margin_percent': med_margin_pct,
            'gst_rate': active_batch_info['gst_rate'],
            'batches': batches_for_med,
        })

        reconciled_batches.extend(batches_for_med)

    print(f"\nReconciliation Prepared:")
    print(f"  Total Canonical Medicines: {len(reconciled_medicines)}")
    print(f"  Total Reconciled Batches: {len(reconciled_batches)}")
    
    tot_stock = sum(m['stock_qty'] for m in reconciled_medicines)
    tot_free = sum(m['free_qty'] for m in reconciled_medicines)
    tot_cost = sum(m['total_cost'] for m in reconciled_medicines)
    tot_mrp = sum(m['total_mrp'] for m in reconciled_medicines)
    print(f"  Total Paid Stock: {tot_stock:,} units")
    print(f"  Total Free Stock: {tot_free:,} units")
    print(f"  Total Inventory (Paid + Free): {tot_stock + tot_free:,} units")
    print(f"  Total Cost Basis: ₹{tot_cost:,.2f}")
    print(f"  Total MRP Basis: ₹{tot_mrp:,.2f}")

    if dry_run:
        print("\n[DRY RUN COMPLETE] No database changes written. Pass --commit to apply.")
        db.close()
        return

    # LIVE COMMIT EXECUTION
    print("\n--- EXECUTING ATOMIC POSTGRESQL SYNCHRONIZATION ---")
    try:
        # Step 1: Update or insert Medicines
        for m_data in reconciled_medicines:
            batches_data = m_data.pop('batches')
            med = db.query(Medicine).filter(Medicine.id == m_data['id']).first()
            if not med:
                med = Medicine(**m_data)
                db.add(med)
            else:
                for k, v in m_data.items():
                    setattr(med, k, v)
            m_data['batches'] = batches_data

        # Delete any obsolete master medicines not in active_med_ids (e.g. old HYPPYNERV LC, D.NEEDLE 18G)
        obsolete_meds = db.query(Medicine).filter(~Medicine.id.in_(active_med_ids)).all()
        for om in obsolete_meds:
            print(f"  Migrating references for obsolete master: {om.id} ({om.name})")
            if "HYPPY" in om.name.upper():
                target = db.query(Medicine).filter(Medicine.name == "HAPPYNERV LC").first()
                if target:
                    db.query(StockMovement).filter(StockMovement.medicine_id == om.id).update(
                        {"medicine_id": target.id, "medicine_name": target.name}
                    )
            elif "NEEDLE" in om.name.upper():
                target = db.query(Medicine).filter(Medicine.name == "D NEEDLE 18G").first()
                if target:
                    db.query(StockMovement).filter(StockMovement.medicine_id == om.id).update(
                        {"medicine_id": target.id, "medicine_name": target.name}
                    )
            print(f"  Removing obsolete master: {om.id} ({om.name})")
            db.delete(om)

        db.flush()

        # Step 2: Update or insert Batches
        for b_data in reconciled_batches:
            batch = db.query(MedicineBatch).filter(MedicineBatch.id == b_data['id']).first()
            if not batch:
                batch = MedicineBatch(**b_data)
                db.add(batch)
            else:
                for k, v in b_data.items():
                    setattr(batch, k, v)

        # Delete obsolete batches not in active_batch_ids
        obsolete_batches = db.query(MedicineBatch).filter(~MedicineBatch.id.in_(active_batch_ids)).all()
        for ob in obsolete_batches:
            print(f"  Removing obsolete batch: {ob.id} ({ob.batch_number})")
            db.delete(ob)

        db.flush()

        # Step 3: Update any dispensing records and invoices that had floating point .0 batch strings
        # e.g. 6250626.0 -> 116250626
        for dr in db.query(DispensingRecord).all():
            items = dr.items or []
            updated = False
            for it in items:
                if it.get('batch_no') == '6250626.0' or it.get('batch_number') == '6250626.0':
                    it['batch_no'] = '116250626'
                    it['batch_number'] = '116250626'
                    updated = True
                for db_sub in it.get('deducted_batches', []):
                    if db_sub.get('batch_number') == '6250626.0':
                        db_sub['batch_number'] = '116250626'
                        updated = True
            if updated:
                dr.items = items
                flag_modified(dr, 'items')
                print(f"  Cleaned batch format in DispensingRecord: {dr.id}")

        for inv in db.query(Invoice).all():
            items = inv.items or []
            updated = False
            for it in items:
                if it.get('batch_number') == '6250626.0':
                    it['batch_number'] = '116250626'
                    if 'description' in it and '6250626.0' in it['description']:
                        it['description'] = it['description'].replace('6250626.0', '116250626')
                    updated = True
                for db_sub in it.get('deducted_batches', []):
                    if db_sub.get('batch_number') == '6250626.0':
                        db_sub['batch_number'] = '116250626'
                        updated = True
            if updated:
                inv.items = items
                flag_modified(inv, 'items')
                print(f"  Cleaned batch format in Invoice: {inv.id}")

        db.commit()
        print("\n[SUCCESS] PostgreSQL transaction committed successfully!")

        # Step 4: Clear application caches
        fast_cache.clear()
        print("[SUCCESS] Fast cache cleared.")

    except Exception as e:
        db.rollback()
        print(f"\n[ERROR] Transaction failed, rolled back: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Reconcile and synchronize pharmacy inventory database.")
    parser.add_argument("--commit", action="store_true", help="Apply changes to PostgreSQL database")
    args = parser.parse_args()

    reconcile_database(dry_run=not args.commit)
