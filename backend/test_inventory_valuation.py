"""Unit tests for app/core/inventory_valuation.py (potential profit of stock on hand).

Pure calculations on in-memory objects: no database, no writes.
Run:  ./venv/bin/python test_inventory_valuation.py      (or ./venv/bin/python -m pytest test_inventory_valuation.py)
"""
from datetime import date
from types import SimpleNamespace as NS

from app.core.inventory_valuation import (
    batch_potential,
    batch_potential_out,
    inventory_summary,
    medicine_potential,
)

TODAY = date(2026, 12, 11)


def batch(id="B1", qty=0, free=0, pack=10, purchase=0, mrp=0, selling=None, gst=None,
          cgst=0, sgst=0, igst=0, expiry=date(2028, 1, 1)):
    return NS(id=id, batch_quantity=qty, free_quantity=free, pack_size=pack,
              purchase_price=purchase, mrp=mrp, selling_price=mrp if selling is None else selling,
              gst_rate=gst, cgst_percent=cgst, sgst_percent=sgst, igst_percent=igst, expiry_date=expiry)


def med(*batches, pack=10, id="MED-1"):
    return NS(id=id, pack_size=pack, batches=list(batches))


def out(b, m=None):
    return batch_potential_out(batch_potential(b, m, TODAY))


def test_formula_on_gst_basis():
    # Real batch shape: MRP 500 and purchase 380.95, both incl. 5% GST, 66 strips of 10.
    b = batch(qty=660, pack=10, purchase=380.95, mrp=500, gst=5)
    r = out(b)
    assert r["status"] == "sellable"
    assert r["mrp_value"] == 33000.00
    assert r["gst_in_mrp"] == 1571.43            # 33000 - round(33000 x 100/105)
    assert r["mrp_value_ex_gst"] == 31428.57
    assert r["purchase_value"] == 25142.70       # 66 x 380.95
    assert r["gst_in_purchase"] == 1197.27       # 25142.70 - round(25142.70 x 100/105)
    assert r["potential_profit"] == 7483.14      # 31428.57 - 23945.43
    assert r["mrp_ex_gst_per_pack"] == 476.19    # 500 - 23.81
    assert r["profit_per_pack"] == 113.38        # 476.19 - 362.81
    assert r["profit_per_unit"] == 11.338
    assert r["margin_percent"] == 23.81
    # Per-unit x units equals the stock figure (to the rounding of one paisa).
    assert abs(r["profit_per_unit"] * 660 - r["potential_profit"]) < 0.10   # per-pack figure is rounded to the paisa


def test_gst_from_cgst_sgst_and_zero_rate():
    r = out(batch(qty=10, pack=10, purchase=80, mrp=112, cgst=6, sgst=6))
    assert r["gst_percent"] == 12
    assert r["mrp_value_ex_gst"] == 100.00 and r["potential_profit"] == 28.57   # 100 - 71.43
    r0 = out(batch(qty=10, pack=10, purchase=80, mrp=100))
    assert r0["gst_percent"] == 0 and r0["potential_profit"] == 20.00


def test_partial_strip_stock():
    # 25 tablets left of strips of 10 (after part of a strip was sold).
    r = out(batch(qty=25, pack=10, purchase=60, mrp=105, gst=5))
    assert r["mrp_value"] == 262.50              # 25 x 105 / 10
    assert r["purchase_value"] == 150.00         # 25 x 60 / 10
    assert r["mrp_value_ex_gst"] == 250.00
    assert r["potential_profit"] == 107.14         # 250 - 142.86


def test_sale_reduces_potential_profit():
    b = batch(qty=100, pack=10, purchase=60, mrp=105, gst=5)
    before = out(b)["potential_profit"]
    b.batch_quantity -= 15                       # a sale of 1.5 strips
    after = out(b)["potential_profit"]
    assert before == 428.57 and after == 364.29


def test_multiple_batches_different_prices_and_pack_sizes():
    m = med(
        batch("A", qty=100, pack=10, purchase=60, mrp=105, gst=5),     # profit 428.57
        batch("B", qty=30, pack=15, purchase=150, mrp=210, gst=5),     # 2 packs: 400 - 285.71
        batch("C", qty=5, pack=1, purchase=12, mrp=11.2, gst=12),      # 50 - 53.57
        pack=10,
    )
    mp = medicine_potential(m, TODAY)
    s = mp["summary"]
    assert batch_potential_out(mp["batches"]["B"])["potential_profit"] == 114.29
    assert "pack_size_differs" in mp["batches"]["B"]["flags"]
    assert batch_potential_out(mp["batches"]["C"])["potential_profit"] == -3.57
    assert s["potential_profit"] == 539.29       # batches added independently
    assert s["purchase_value"] == 600 + 300 + 60
    assert s["mrp_value"] == 1050 + 420 + 56
    assert s["sellable_units"] == 135
    assert s["negative_margin_batches"] == 1 and s["negative_margin_loss"] == -3.57
    assert s["pack_size_differs_batches"] == 2   # B (15) and C (1) differ from the medicine (10)
    assert s["margin_percent"] == round(539.29 / (1000 + 400 + 50) * 100, 2)


def test_expired_stock_is_reported_separately():
    m = med(
        batch("OK", qty=20, pack=10, purchase=60, mrp=105, gst=5),
        batch("OLD", qty=40, pack=10, purchase=50, mrp=105, gst=5, expiry=date(2026, 12, 10)),
        batch("TODAY", qty=10, pack=10, purchase=60, mrp=105, gst=5, expiry=TODAY),  # expires end of today: still sellable
    )
    s = medicine_potential(m, TODAY)["summary"]
    assert s["sellable_batches"] == 2
    assert s["potential_profit"] == 128.57       # 85.71 + 42.86, expired batch left out
    assert s["purchase_value"] == 180.00
    assert s["expired"] == {"batches": 1, "units": 40, "purchase_value": 200.00, "mrp_value": 420.00, "batches_without_cost": 0}


def test_actual_profit_takes_gst_out_of_the_recorded_cost():
    from app.core.medicine_sales import _recorded_cost
    rec = {"cost": 63.0, "gst_percent": 5}
    assert _recorded_cost(rec, 10, 10) == 6000                       # 63 incl. 5% -> 60
    assert _recorded_cost({"unit_cost": 63.0}, 10, 10, rate=5) == 6000   # line rate as fallback
    assert _recorded_cost({"cost": 63.0, "gst_percent": 0}, 10, 10, rate=5) == 6300
    assert _recorded_cost({}, 10, 10, rate=5) is None                # unknown cost stays unknown


def test_missing_purchase_price_is_flagged_not_assumed():
    m = med(
        batch("COSTED", qty=10, pack=10, purchase=60, mrp=105, gst=5),
        batch("NOCOST", qty=50, pack=10, purchase=0, mrp=105, gst=5),
    )
    mp = medicine_potential(m, TODAY)
    s = mp["summary"]
    nc = batch_potential_out(mp["batches"]["NOCOST"])
    assert nc["status"] == "missing_cost" and "missing_cost" in nc["flags"]
    assert nc["potential_profit"] is None and nc["purchase_value"] is None
    assert s["potential_profit"] == 42.86        # only the costed batch
    assert s["purchase_value"] == 60.00
    assert s["mrp_value"] == 105.00              # sellable value excludes the uncosted batch...
    assert s["missing_cost"] == {"batches": 1, "units": 50, "mrp_value": 525.00}  # ...which is shown apart


def test_only_uncosted_stock_gives_no_profit_figure():
    s = medicine_potential(med(batch(qty=10, purchase=0, mrp=50)), TODAY)["summary"]
    assert s["potential_profit"] is None and s["margin_percent"] is None


def test_missing_mrp_and_selling_above_mrp():
    r = out(batch(qty=10, pack=10, purchase=50, mrp=0, selling=0))
    assert r["status"] == "missing_mrp" and r["potential_profit"] is None
    # MRP 0 but a selling price: the selling price is the ceiling, as at the counter.
    r2 = out(batch(qty=10, pack=10, purchase=50, mrp=0, selling=70))
    assert r2["status"] == "sellable" and r2["potential_profit"] == 20.00
    # Selling price above MRP: valued at MRP and flagged.
    r3 = out(batch(qty=10, pack=10, purchase=50, mrp=70, selling=90))
    assert r3["mrp_value"] == 70.00 and "selling_above_mrp" in r3["flags"]


def test_negative_margin_is_kept():
    r = out(batch(qty=20, pack=10, purchase=110, mrp=105, gst=5))
    assert r["potential_profit"] == -9.52 and r["margin_percent"] == -4.76
    assert r["profit_per_pack"] == -4.76


def test_empty_batch_and_free_units():
    m = med(batch("E", qty=0, free=30, purchase=60, mrp=105, gst=5), batch("F", qty=10, free=5, purchase=60, mrp=105, gst=5))
    s = medicine_potential(m, TODAY)["summary"]
    assert s["sellable_batches"] == 1 and s["sellable_units"] == 10
    assert s["free_units"] == 35                 # reported, not valued (dispensing sells batch_quantity)


def test_inventory_summary_adds_up_medicines():
    m1 = med(batch("A", qty=100, purchase=60, mrp=105, gst=5), id="M1")
    m2 = med(batch("B", qty=20, purchase=110, mrp=105, gst=5),
             batch("C", qty=10, purchase=0, mrp=50), id="M2")
    m3 = NS(id="M3", pack_size=10, batches=[])
    s = inventory_summary([m1, m2, m3], TODAY)
    assert s["potential_profit"] == 419.05      # 428.57 - 9.52
    assert s["purchase_value"] == 600.00 + 220.00
    assert s["medicines"] == 3
    assert s["medicines_missing_cost"] == 1
    assert s["medicines_negative_margin"] == 1
    assert s["medicines_without_batches"] == 1
    assert s["as_of"] == "2026-12-11"


if __name__ == "__main__":
    tests = [(n, f) for n, f in sorted(globals().items()) if n.startswith("test_") and callable(f)]
    for name, fn in tests:
        fn()
        print(f"ok  {name}")
    print(f"\n{len(tests)} tests passed")
