'use client';

import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import {
  X,
  ShoppingBag,
  AlertCircle,
  CheckCircle,
  Calculator,
  User,
  Users,
  AlertTriangle,
  Plus,
  Trash2,
  Pill,
  CreditCard,
  Banknote,
  QrCode,
  Tag,
  Search,
  Loader2,
} from 'lucide-react';
import { getPatients, getLocalTodayDate } from '@/services/api';
import {
  toPaise,
  toRupees,
  percentOfPaise,
  discountError,
  lineAmountPaise,
  includedGstPaise,
  billTotals,
  allocatePaise,
  splitUnits,
  unitPricePaise,
  packUnitNouns,
  packUnitsText,
  quantityLabel,
  gstRatePercent,
  sellableBatches,
  batchPackPrice,
  batchPriceCeiling,
} from '@/services/pharmacyPricing';
import PackUnitQuantityInput from '@/components/pharmacy/PackUnitQuantityInput';
import { CartProfit, StagedProfit } from '@/components/pharmacy/EstimatedProfit';

const packSizeOf = (med) => Math.max(1, Math.floor(Number(med?.pack_size ?? med?.packSize ?? 1) || 1));
const isStripMed = (med) => packSizeOf(med) > 1;
const makeTxnId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `txn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * A cart line for one batch of one medicine. The quantity is kept in stock units
 * (packs x pack size + loose units, see PackUnitQuantityInput); prices are per pack (strip).
 */
function makeLine(med, batch, units, packPrice) {
  return {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    medicineId: med.id,
    medicineName: med.name,
    strength: med.strength || '',
    category: med.category || 'General',
    batchId: batch.id,
    batchNumber: batch.batch_number,
    expiryDate: batch.expiry_date ? String(batch.expiry_date).slice(0, 10) : '',
    batchStock: Number(batch.batch_quantity) || 0,
    units,
    packSize: packSizeOf(med),
    dosageForm: med.dosage_form || med.dosageForm || '',
    packPrice,
    listPackPrice: batchPackPrice(batch),
    priceCeiling: batchPriceCeiling(batch),
    gstPercent: gstRatePercent(batch),
  };
}

export default function DispenseMedicineDrawer({
  isOpen,
  onClose,
  medicines = [],
  selectedMedicineId = null,
  prescriptionData = null,
  onSubmitDispense,
}) {
  const [patientsList, setPatientsList] = useState([]);
  const [customerType, setCustomerType] = useState('walkin'); // 'walkin' | 'registered'
  const [walkinName, setWalkinName] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPatientName, setSelectedPatientName] = useState('');

  // Cart: the medicines being sold (one line per medicine + batch + price)
  const [dispenseItems, setDispenseItems] = useState([]);

  // Staging / Item Add form
  const [medSearch, setMedSearch] = useState('');
  const deferredMedSearch = useDeferredValue(medSearch);
  const [stageMedId, setStageMedId] = useState('');
  const [stageBatchId, setStageBatchId] = useState('');
  // Quantity to add, in stock units (entered as packs + loose units).
  const [stageUnits, setStageUnits] = useState(1);
  const [stagePackPrice, setStagePackPrice] = useState('0');

  // Overall sale settings
  const [discount, setDiscount] = useState('0');
  const [discountMode, setDiscountMode] = useState('flat'); // 'flat' | 'percent'
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [notes, setNotes] = useState('');
  const [prescriptionId, setPrescriptionId] = useState('');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  // One id per opened sale screen: a repeated submit (double click, retry after a timeout)
  // is recognised by the server and never sells twice.
  const txnIdRef = useRef(null);
  const todayIso = getLocalTodayDate();

  const medicinesById = useMemo(() => {
    const map = new Map();
    medicines.forEach((m) => map.set(String(m.id), m));
    return map;
  }, [medicines]);

  // Load registered patients
  useEffect(() => {
    if (isOpen) {
      getPatients()
        .then((pts) => {
          if (Array.isArray(pts) && pts.length > 0) {
            setPatientsList(pts);
          }
        })
        .catch(console.error);
    }
  }, [isOpen]);

  const selectStageMedicine = (med) => {
    if (!med) {
      setStageMedId('');
      setStageBatchId('');
      setStagePackPrice('0');
      return;
    }
    setStageMedId(String(med.id));
    const first = sellableBatches(med, todayIso)[0];
    setStageBatchId(first?.id || '');
    setStagePackPrice(batchPackPrice(first).toFixed(2));
    setStageUnits(packSizeOf(med)); // one pack (one unit when sold singly)
  };

  // Initialize or reset drawer when opened
  useEffect(() => {
    if (!isOpen) return;
    txnIdRef.current = makeTxnId();
    setIsSubmitting(false);
    setErrors({});
    setDiscount('0');
    setDiscountMode('flat');
    setPaymentMode('Cash');
    setNotes('Counter sale / standard outpatient dosage');
    setMedSearch('');

    const firstSellable = (med) => sellableBatches(med, todayIso)[0];

    if (prescriptionData) {
      // 1. From a prescription: prescribed quantities are loose units (tablets).
      setCustomerType('registered');
      setSelectedPatientId(prescriptionData.patientId || '');
      setSelectedPatientName(prescriptionData.patientName || '');
      setPrescriptionId(prescriptionData.id || '');
      setNotes(prescriptionData.notes || 'As prescribed by physician');

      const skipped = [];
      const lines = [];
      (prescriptionData.medicines || []).forEach((rxMed) => {
        const rxName = String(rxMed.name || '').toLowerCase().trim();
        const matched =
          medicines.find((m) => m.id === rxMed.id) ||
          medicines.find((m) => String(m.name || '').toLowerCase() === rxName) ||
          (rxName ? medicines.find((m) => String(m.name || '').toLowerCase().includes(rxName.split(' ')[0])) : null);
        const batch = matched ? firstSellable(matched) : null;
        if (!matched || !batch) {
          skipped.push(rxMed.name || 'Unknown medicine');
          return;
        }
        const qty = Math.max(1, Math.floor(Number(rxMed.quantity) || 1));
        lines.push(makeLine(matched, batch, Math.min(qty, Number(batch.batch_quantity) || 0), batchPackPrice(batch)));
      });
      setDispenseItems(lines);
      if (skipped.length) {
        setErrors({ items: `Not in stock or not in the catalogue, so not added: ${skipped.join(', ')}.` });
      }
    } else if (selectedMedicineId) {
      // 2. Opened from a specific medicine row
      setCustomerType('walkin');
      setWalkinName('');
      setSelectedPatientId('');
      setSelectedPatientName('');
      setPrescriptionId('');
      const target = medicines.find((m) => String(m.id) === String(selectedMedicineId));
      const batch = target ? firstSellable(target) : null;
      setDispenseItems(
        target && batch
          ? [makeLine(target, batch, Math.min(packSizeOf(target), Number(batch.batch_quantity) || 0), batchPackPrice(batch))]
          : []
      );
    } else {
      // 3. General quick counter sale
      setCustomerType('walkin');
      setWalkinName('');
      setSelectedPatientId('');
      setSelectedPatientName('');
      setPrescriptionId('');
      setDispenseItems([]);
    }

    const stageTarget =
      (selectedMedicineId && medicines.find((m) => String(m.id) === String(selectedMedicineId))) ||
      medicines.find((m) => firstSellable(m)) ||
      null;
    selectStageMedicine(stageTarget);
    // Re-initialise only when the drawer opens or its source changes, not on every medicines refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedMedicineId, prescriptionData]);

  // The drawer can open before the medicine list has loaded (e.g. from the sidebar link):
  // once medicines arrive, select one so the batch, price and stock fields aren't empty.
  useEffect(() => {
    if (!isOpen || medicines.length === 0 || medicinesById.has(String(stageMedId))) return;
    const preferred = selectedMedicineId ? medicinesById.get(String(selectedMedicineId)) : null;
    selectStageMedicine(preferred || medicines.find((m) => sellableBatches(m, todayIso).length > 0) || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, medicines, medicinesById]);

  // Medicine picker: search by name, generic name, strength, code or batch number.
  // The searchable text and sellable stock of each medicine are worked out once per
  // list load; a keystroke then only runs one substring test per medicine. The whole
  // list is already in the browser, so searching it here is instant (no request).
  const medicineIndex = useMemo(
    () =>
      medicines.map((m) => {
        const sellable = sellableBatches(m, todayIso);
        const stock = sellable.reduce((sum, b) => sum + (Number(b.batch_quantity) || 0), 0);
        return {
          med: m,
          stock,
          hasExpiredOnly: stock === 0 && (m.batches || []).some((b) => Number(b.batch_quantity) > 0),
          // \u0001 between fields: a search never matches across two fields.
          text: [m.name, m.genericName, m.generic_name, m.strength, m.id, m.item_code, ...(m.batches || []).map((b) => b.batch_number)]
            .filter(Boolean)
            .map((v) => String(v).toLowerCase())
            .join('\u0001'),
        };
      }),
    [medicines, todayIso]
  );
  const medicineOptions = useMemo(() => {
    const q = deferredMedSearch.trim().toLowerCase();
    return q ? medicineIndex.filter((o) => o.text.includes(q)) : medicineIndex;
  }, [medicineIndex, deferredMedSearch]);

  // Units of a batch already in the cart (optionally excluding one line).
  const unitsInCart = (batchId, excludeLineId = null) =>
    dispenseItems.reduce((sum, it) => {
      if (it.batchId !== batchId || it.id === excludeLineId) return sum;
      return sum + (it.units || 0);
    }, 0);

  // Prices, GST and totals: recomputed only when the cart or discount changes.
  const pricedItems = useMemo(
    () =>
      dispenseItems.map((it) => {
        const units = it.units || 0;
        const packPricePaise = toPaise(it.packPrice);
        const amountPaise = lineAmountPaise(units, it.packSize, packPricePaise);
        const [packs, loose] = splitUnits(units, it.packSize);
        return {
          ...it,
          units,
          packs,
          loose,
          amountPaise,
          // Pack part + loose part; they add up to amountPaise exactly (see pharmacyPricing).
          packsAmountPaise: packs * packPricePaise,
          looseAmountPaise: lineAmountPaise(loose, it.packSize, packPricePaise),
          unitPricePaise: unitPricePaise(packPricePaise, it.packSize),
          gstPaise: includedGstPaise(amountPaise, it.gstPercent),
        };
      }),
    [dispenseItems]
  );

  const totals = useMemo(() => {
    const amounts = pricedItems.map((it) => it.amountPaise);
    const subtotalPaise = amounts.reduce((a, b) => a + b, 0);
    let discountPaise;
    if (discountMode === 'percent') {
      discountPaise = discountError(discount, 'percent', subtotalPaise) ? 0 : percentOfPaise(subtotalPaise, discount);
    } else {
      discountPaise = discountError(discount, 'flat', subtotalPaise) ? 0 : toPaise(discount);
    }
    const bill = billTotals(amounts, pricedItems.map((it) => it.gstPaise), discountPaise);
    // Each line's share of the bill discount and of the included GST, split exactly as the
    // server records them on the invoice lines, so per-medicine figures update live.
    return {
      ...bill,
      lineDiscounts: allocatePaise(bill.discount, amounts),
      lineGst: allocatePaise(bill.gst, pricedItems.map((it) => it.gstPaise)),
    };
  }, [pricedItems, discount, discountMode]);

  if (!isOpen) return null;

  const subtotal = toRupees(totals.subtotal);
  const discountVal = toRupees(totals.discount);
  const finalTotal = toRupees(totals.net);
  const gstIncluded = toRupees(totals.gst);
  const discountProblem = discountError(discount, discountMode, totals.subtotal);
  // Total quantity in stock units: a 10-tablet strip counts as 10, not 1.
  const totalItemCount = pricedItems.reduce((sum, it) => sum + it.units, 0);

  // Staging helpers (batch-level stock and price)
  const stageMedicine = medicinesById.get(String(stageMedId));
  const stagePack = packSizeOf(stageMedicine);
  const stageSellable = stageMedicine ? sellableBatches(stageMedicine, todayIso) : [];
  const stageBatch = stageSellable.find((b) => b.id === stageBatchId) || null;
  const stageStock = stageBatch ? Math.max(0, (Number(stageBatch.batch_quantity) || 0) - unitsInCart(stageBatch.id)) : 0;
  const stageExpStr = stageBatch?.expiry_date ? String(stageBatch.expiry_date).slice(0, 10) : '';
  // No unexpired stock left at all for this medicine (only expired batches hold units).
  const isStageExpired = Boolean(
    stageMedicine && stageSellable.length === 0 && (stageMedicine.batches || []).some((b) => Number(b.batch_quantity) > 0)
  );

  const [stagePackNoun, stageUnitNoun] = packUnitNouns(stageMedicine?.dosage_form || stageMedicine?.dosageForm);
  const stageDosageForm = stageMedicine?.dosage_form || stageMedicine?.dosageForm || '';
  const stagePricePaise = toPaise(stagePackPrice);
  const stageAmountPaise =
    stageBatch && stageUnits && stagePricePaise > 0 ? lineAmountPaise(stageUnits, stagePack, stagePricePaise) : null;

  const handleStageMedChange = (medId) => {
    selectStageMedicine(medicinesById.get(String(medId)));
    if (errors.stage) {
      setErrors((prev) => ({ ...prev, stage: null, items: null }));
    }
  };

  const handleStageBatchChange = (batchId) => {
    setStageBatchId(batchId);
    const batch = stageSellable.find((b) => b.id === batchId);
    setStagePackPrice(batchPackPrice(batch).toFixed(2));
  };

  // Add Medicine button handler
  const handleAddMedicineToSale = () => {
    if (!stageMedicine) {
      setErrors((prev) => ({ ...prev, stage: 'Please select a valid medicine to add.' }));
      return;
    }
    if (!stageBatch) {
      setErrors((prev) => ({
        ...prev,
        stage: isStageExpired ? 'All stock of this medicine is expired and cannot be sold.' : 'Selected medicine is currently out of stock.',
      }));
      return;
    }
    const units = stageUnits;
    if (!units) {
      setErrors((prev) => ({
        ...prev,
        stage: stagePack > 1
          ? `Enter whole ${stagePackNoun}s, loose ${stageUnitNoun}s or both (1 ${stagePackNoun} = ${stagePack}).`
          : 'Quantity must be a whole number of at least 1.',
      }));
      return;
    }
    const packPrice = toRupees(stagePricePaise);
    const ceiling = batchPriceCeiling(stageBatch);
    if (!(stagePricePaise > 0) || stagePricePaise > toPaise(ceiling)) {
      setErrors((prev) => ({
        ...prev,
        stage: `Price must be between ₹0.01 and the MRP ₹${ceiling.toFixed(2)} per ${stagePack > 1 ? stagePackNoun : stageUnitNoun}.`,
      }));
      return;
    }
    if (units > stageStock) {
      setErrors((prev) => ({
        ...prev,
        stage: `Only ${packUnitsText(stageStock, stagePack, stageDosageForm)} left in batch ${stageBatch.batch_number}${unitsInCart(stageBatch.id) ? ' after the items already in this sale' : ''}.`,
      }));
      return;
    }

    const existing = dispenseItems.find(
      (it) => it.batchId === stageBatch.id && toPaise(it.packPrice) === toPaise(packPrice)
    );
    if (existing) {
      setDispenseItems((prev) => prev.map((it) => (it.id === existing.id ? { ...it, units: (it.units || 0) + units } : it)));
    } else {
      setDispenseItems((prev) => [...prev, makeLine(stageMedicine, stageBatch, units, packPrice)]);
    }
    setErrors((prev) => ({ ...prev, stage: null, items: null }));
    setStageUnits(stagePack);
  };

  // Set a cart line's quantity (stock units) from its packs + loose units entry.
  // null while the entry is incomplete or invalid; validate() blocks the sale then.
  const handleSetItemUnits = (index, units) => {
    setDispenseItems((prev) => prev.map((x, idx) => (idx === index ? { ...x, units } : x)));
  };

  // Remove added item
  const handleRemoveItem = (index) => {
    setDispenseItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Validation before submission
  const validate = () => {
    const newErrors = {};
    if (dispenseItems.length === 0) {
      newErrors.items = 'Please add at least one medicine that you have sold.';
    }
    for (const it of pricedItems) {
      if (!it.units) {
        newErrors.items = `Enter a quantity (whole packs and/or loose units) for ${it.medicineName}.`;
        break;
      }
      if (unitsInCart(it.batchId) > it.batchStock) {
        newErrors.items = `${it.medicineName} (batch ${it.batchNumber}) has only ${packUnitsText(it.batchStock, it.packSize, it.dosageForm)} in stock.`;
        break;
      }
      if (it.expiryDate && it.expiryDate < todayIso) {
        newErrors.items = `${it.medicineName} batch ${it.batchNumber} is expired and cannot be sold.`;
        break;
      }
    }
    if (discountProblem) {
      newErrors.discount = discountProblem;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validate()) return;

    let finalPatientId = 'WALK-IN';
    let finalPatientName = 'Walk-in Customer';
    if (customerType === 'registered') {
      finalPatientId = selectedPatientId || 'WALK-IN';
      finalPatientName = selectedPatientName.trim() || 'Walk-in Customer';
    } else {
      finalPatientName = walkinName.trim() || 'Walk-in Customer';
    }

    setIsSubmitting(true);
    try {
      // The parent saves the sale and closes the drawer on success; on failure the cart stays.
      await onSubmitDispense({
        patientId: finalPatientId,
        patientName: finalPatientName,
        doctorName: customerType === 'registered' ? 'Consulting Doctor' : 'OTC / Staff Pharmacist',
        items: pricedItems.map((it) => ({
          medicineId: it.medicineId,
          medicineName: it.medicineName,
          batchId: it.batchId,
          batchNumber: it.batchNumber,
          packQuantity: it.packs,
          unitQuantity: it.loose,
          packPrice: it.packPrice,
          units: it.units,
        })),
        discount: discountVal,
        expectedTotal: finalTotal,
        paymentMode,
        notes: notes || 'Counter sale dispensed at pharmacy',
        prescriptionId: prescriptionId || null,
        clientTxnId: txnIdRef.current,
      });
    } catch (err) {
      setErrors((prev) => ({ ...prev, submit: err.message || 'Could not complete the sale.' }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={() => !isSubmitting && onClose()}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-0 sm:pl-10">
        <div
          className="w-screen max-w-full sm:max-w-xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Dispense Medicine &amp; Counter Sale</h3>
                <p className="text-[11px] text-slate-500">
                  Sell medicines to walk-in customers or registered patients with live stock deduction
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form Content */}
          <form id="dispense-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
            {/* SECTION 1: Customer / Buyer Type (NO DETAILS REQUIRED FOR WALK-IN) */}
            <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>Customer / Buyer (No Details Required for Walk-ins)</span>
                </div>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Walk-in Friendly
                </span>
              </div>

              {/* Segmented Selector: Walk-in (Without Details) vs Registered Patient */}
              <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setCustomerType('walkin')}
                  className={`py-1.5 px-3 rounded-md font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    customerType === 'walkin'
                      ? 'bg-[#087E80] text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Counter Sale / Other People</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerType('registered')}
                  className={`py-1.5 px-3 rounded-md font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    customerType === 'registered'
                      ? 'bg-[#087E80] text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Registered Clinic Patient</span>
                </button>
              </div>

              {customerType === 'walkin' ? (
                <div className="space-y-2 pt-1">
                  <div className="p-2.5 bg-teal-50/50 border border-teal-200/70 rounded-lg text-[11px] text-teal-800 flex items-center justify-between">
                    <span>
                      Direct sale mode active: <strong>No patient personal details needed.</strong> Just add the medicines below to sell.
                    </span>
                    <span className="font-mono font-bold text-[#087E80] bg-white px-1.5 py-0.5 rounded border border-teal-200">
                      ID: WALK-IN
                    </span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Customer / Buyer Name <span className="text-slate-400 font-normal">(Optional — leave blank for Walk-in Customer)</span>
                    </label>
                    <input
                      type="text"
                      value={walkinName}
                      onChange={(e) => setWalkinName(e.target.value)}
                      placeholder="e.g. Walk-in Customer (or leave empty)"
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Select Patient
                    </label>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => {
                        const patId = e.target.value;
                        setSelectedPatientId(patId);
                        const pat = patientsList.find((p) => String(p.id) === String(patId));
                        if (pat) {
                          setSelectedPatientName(pat.name || pat.full_name || '');
                        }
                      }}
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    >
                      <option value="">-- Choose Patient --</option>
                      {patientsList.map((pat) => (
                        <option key={pat.id} value={pat.id}>
                          {pat.name || pat.full_name} ({pat.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Patient Name
                    </label>
                    <input
                      type="text"
                      value={selectedPatientName}
                      onChange={(e) => setSelectedPatientName(e.target.value)}
                      placeholder="Patient full name"
                      className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: ADD MEDICINE TO SALE ("have to add the medicine he have sell") */}
            <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Pill className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>Add Medicine to Sell <span className="text-rose-500">*</span></span>
                </div>
                <span className="text-[10px] text-slate-500">
                  Select drug, batch, quantity &amp; add to cart
                </span>
              </div>

              {/* Medicine Selection Dropdown */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Medicine Item <span className="text-rose-500">*</span>
                </label>
                <div className="relative mb-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={medSearch}
                    onChange={(e) => setMedSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const first = medicineOptions.find((o) => o.stock > 0);
                        if (first) handleStageMedChange(first.med.id);
                      }
                    }}
                    placeholder="Search medicine, generic name, strength or batch…"
                    className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
                <select
                  value={stageMedId}
                  onChange={(e) => handleStageMedChange(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] font-medium"
                >
                  {stageMedicine && !medicineOptions.some((o) => String(o.med.id) === String(stageMedId)) && (
                    <option value={stageMedId}>{stageMedicine.name} {stageMedicine.strength ? `(${stageMedicine.strength})` : ''}</option>
                  )}
                  {medicineOptions.length === 0 && <option value="">No medicine matches “{medSearch}”</option>}
                  {medicineOptions.map(({ med: m, stock: st, hasExpiredOnly }) => (
                    <option key={m.id} value={m.id} disabled={st === 0}>
                      {m.name} {m.strength ? `(${m.strength})` : ''} — Stock: {packUnitsText(st, packSizeOf(m), m.dosage_form || m.dosageForm)} {hasExpiredOnly ? '· [EXPIRED]' : st === 0 ? '· [OUT OF STOCK]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Stock / Expiry Status of Selected Medicine */}
              {stageMedicine && (
                <div>
                  {isStageExpired ? (
                    <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>All remaining stock of this medicine is expired. It cannot be dispensed for safety.</span>
                    </div>
                  ) : stageStock === 0 ? (
                    <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>{stageBatch ? `Batch ${stageBatch.batch_number} is fully added to this sale.` : 'Selected medicine is completely out of stock.'}</span>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200/70 rounded-lg text-[11px] text-emerald-800 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span>
                          Available in batch: <strong>{packUnitsText(stageStock, stagePack, stageDosageForm)}</strong>
                          {stagePack > 1 ? (
                            <span className="text-emerald-700 ml-1">({stageStock} {stageUnitNoun}s)</span>
                          ) : null}
                        </span>
                        <span className="font-mono text-[10px]">Exp: {stageExpStr || 'N/A'}</span>
                      </div>
                      {isStripMed(stageMedicine) && (
                        <div className="pt-1 border-t border-emerald-200/50 flex items-center justify-between text-[10px] text-emerald-900">
                          <span>📦 Pack Size: <strong>{stagePack} {stageUnitNoun}s / {stagePackNoun}</strong></span>
                          <span>GST {stageBatch ? gstRatePercent(stageBatch) : 0}% included in MRP</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Batch & Quantity & Selling Price Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* Batch Selection */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Batch No.
                  </label>
                  <select
                    value={stageBatchId}
                    onChange={(e) => handleStageBatchChange(e.target.value)}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  >
                    {stageSellable.length === 0 && <option value="">No sellable batch</option>}
                    {stageSellable.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batch_number} · Qty {b.batch_quantity} · ₹{batchPackPrice(b).toFixed(2)} · Exp {b.expiry_date ? String(b.expiry_date).slice(0, 7) : 'N/A'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selling Price / Unit */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {stagePack > 1 ? `Price per ${stagePackNoun} (₹)` : `Price per ${stageUnitNoun} (₹)`}
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={stageBatch ? batchPriceCeiling(stageBatch) : undefined}
                      value={stagePackPrice}
                      onChange={(e) => setStagePackPrice(e.target.value)}
                      className="w-full text-xs pl-6 pr-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {stageBatch ? `MRP ₹${batchPriceCeiling(stageBatch).toFixed(2)}` : ''}
                    {stagePack > 1 && stagePricePaise > 0
                      ? ` · ₹${toRupees(unitPricePaise(stagePricePaise, stagePack)).toFixed(2)} / ${stageUnitNoun}`
                      : ''}
                  </span>
                </div>
              </div>

              {/* Quantity: whole packs and loose units together */}
              <PackUnitQuantityInput
                key={`${stageMedId}:${stagePack}`}
                packSize={stagePack}
                dosageForm={stageDosageForm}
                units={stageUnits}
                onChange={setStageUnits}
                max={stageStock}
                disabled={isStageExpired || stageStock === 0}
              />

              <StagedProfit batch={stageBatch} units={stageUnits} packSize={stagePack} amountPaise={stageAmountPaise} />

              {errors.stage && (
                <p className="text-[11px] text-rose-500 flex items-center gap-1 font-medium">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.stage}</span>
                </p>
              )}

              {/* Add Button */}
              <button
                type="button"
                onClick={handleAddMedicineToSale}
                disabled={isStageExpired || stageStock === 0}
                className={`w-full py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isStageExpired || stageStock === 0
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-teal-50 hover:bg-teal-100 text-[#087E80] border border-teal-200 active:bg-teal-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>
                  + Add Medicine to Sale{stageAmountPaise !== null ? ` · ₹${toRupees(stageAmountPaise).toFixed(2)}` : ''}
                </span>
              </button>
            </div>

            {/* SECTION 3: ADDED MEDICINES LIST / CART */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>Added Medicines for this Sale ({dispenseItems.length})</span>
                </h4>
                {dispenseItems.length > 0 && (
                  <span className="text-[11px] font-mono font-bold text-slate-600">
                    Total Units: {totalItemCount}
                  </span>
                )}
              </div>

              {dispenseItems.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 text-center space-y-1">
                  <AlertCircle className="w-5 h-5 text-amber-600 mx-auto" />
                  <p className="text-xs font-bold text-amber-900">
                    No medicines added yet
                  </p>
                  <p className="text-[11px] text-amber-700">
                    The pharmacist must add the medicine(s) they have sold. Select a drug above and click <strong>&quot;+ Add Medicine to Sale&quot;</strong>.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white shadow-2xs">
                  {pricedItems.map((item, idx) => {
                    const itemTotal = toRupees(item.amountPaise);
                    const [packNoun, unitNoun] = packUnitNouns(item.dosageForm);
                    return (
                      <div key={item.id || idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 truncate">
                              {item.medicineName}
                            </span>
                            {item.strength && (
                              <span className="text-[10px] text-slate-500 font-mono">
                                ({item.strength})
                              </span>
                            )}
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-mono">
                              Batch: {item.batchNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>Avail: {packUnitsText(item.batchStock, item.packSize, item.dosageForm)}</span>
                            <span>•</span>
                            <span className="font-mono text-slate-700">
                              ₹{Number(item.packPrice).toFixed(2)} / {item.packSize > 1 ? packNoun : unitNoun}
                              {item.packSize > 1 ? ` · ₹${toRupees(item.unitPricePaise).toFixed(2)} / ${unitNoun}` : ''}
                            </span>
                            {toPaise(item.packPrice) !== toPaise(item.listPackPrice) && (
                              <span className="text-[10px] text-amber-700 font-semibold">(list ₹{Number(item.listPackPrice).toFixed(2)})</span>
                            )}
                          </div>
                          {item.units > 0 && (
                            <div className="text-[10px] text-teal-700 font-medium mt-0.5">
                              {quantityLabel(item.units, item.packSize, item.dosageForm)}
                              {item.packs > 0 && item.loose > 0
                                ? ` · ${packNoun}s ₹${toRupees(item.packsAmountPaise).toFixed(2)} + loose ₹${toRupees(item.looseAmountPaise).toFixed(2)}`
                                : ''}
                            </div>
                          )}
                        </div>

                        {/* Quantity: packs + loose units */}
                        <div className={`shrink-0 ${item.packSize > 1 ? 'w-32' : 'w-16'}`}>
                          <PackUnitQuantityInput
                            compact
                            label={null}
                            packSize={item.packSize}
                            dosageForm={item.dosageForm}
                            units={item.units || null}
                            onChange={(units) => handleSetItemUnits(idx, units)}
                            max={Math.max(0, item.batchStock - unitsInCart(item.batchId, item.id))}
                          />
                        </div>

                        {/* Item Total */}
                        <div className="text-right shrink-0 w-28">
                          <span className="font-mono font-bold text-slate-900 text-xs block">
                            ₹{itemTotal.toFixed(2)}
                          </span>
                          {totals.lineDiscounts[idx] > 0 && (
                            <span className="text-[10px] text-rose-600 block font-semibold" title="This medicine's share of the bill discount">
                              −₹{toRupees(totals.lineDiscounts[idx]).toFixed(2)} → ₹{toRupees(item.amountPaise - totals.lineDiscounts[idx]).toFixed(2)}
                            </span>
                          )}
                          {item.gstPercent > 0 && (
                            <span className="text-[10px] text-slate-500 block font-medium">
                              incl. GST {item.gstPercent}%{totals.lineGst[idx] > 0 ? ` · ₹${toRupees(totals.lineGst[idx]).toFixed(2)}` : ''}
                            </span>
                          )}
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {errors.items && (
                <p className="text-[11px] text-rose-500 flex items-center gap-1 font-semibold pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.items}</span>
                </p>
              )}
            </div>

            {/* SECTION 4: PAYMENT, DISCOUNT & DATE */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Payment Mode */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI / QR">UPI / QR</option>
                  <option value="Card">Card</option>
                </select>
              </div>

              {/* Dynamic Discount (% or ₹) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-slate-600">
                    Discount
                  </label>
                  <div className="inline-flex rounded-sm p-0.5 bg-slate-200/80 text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setDiscountMode('percent')}
                      className={`px-1.5 py-0.5 rounded-sm transition-colors cursor-pointer ${
                        discountMode === 'percent'
                          ? 'bg-[#087E80] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountMode('flat')}
                      className={`px-1.5 py-0.5 rounded-sm transition-colors cursor-pointer ${
                        discountMode === 'flat'
                          ? 'bg-[#087E80] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ₹
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <span className="absolute left-2.5 top-1.5 text-xs text-slate-400 font-mono">
                    {discountMode === 'percent' ? '%' : '₹'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max={discountMode === 'percent' ? 100 : subtotal}
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder={discountMode === 'percent' ? "0" : "0.00"}
                    className="w-full text-xs pl-6 pr-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
                {(discountProblem || errors.discount) && (
                  <p className="text-[10px] text-rose-500 mt-0.5">{discountProblem || errors.discount}</p>
                )}
              </div>

              {/* Dispensing Date */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Sale Date
                </label>
                <input
                  type="date"
                  value={todayIso}
                  readOnly
                  title="Sales are recorded with the current date and time"
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-100 text-slate-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Notes / Instructions */}
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Dosage &amp; Sale Notes <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Standard therapeutic dosage / counter sale"
                className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
              />
            </div>

            {/* SECTION 5: BILL BREAKDOWN & SUMMARY */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="text-xs font-bold text-slate-800 flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#087E80]" />
                  <span>Outpatient Pharmacy Bill</span>
                </span>
                <span className="text-[11px] font-normal text-slate-500">
                  {dispenseItems.length} line item{dispenseItems.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="flex justify-between text-xs text-slate-600">
                <span>Gross Subtotal ({totalItemCount} unit{totalItemCount !== 1 ? 's' : ''})</span>
                <span className="font-semibold text-slate-800 font-mono">₹{subtotal.toFixed(2)}</span>
              </div>

              {discountVal > 0 && (
                <div className="flex justify-between text-xs text-emerald-600 font-medium">
                  <span>Medicine Discount {discountMode === 'percent' ? `(${discount}%)` : '(Flat)'}</span>
                  <span className="font-mono font-bold">- ₹{discountVal.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-xs text-slate-500">
                <span>GST included in MRP</span>
                <span className="font-mono">₹{gstIncluded.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Payable Amount</span>
                <span className="text-[#087E80] text-base font-mono">₹{finalTotal.toFixed(2)}</span>
              </div>

              <CartProfit lines={pricedItems} totals={totals} medicinesById={medicinesById} />
            </div>

            {errors.submit && (
              <div className="p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errors.submit}</span>
              </div>
            )}
          </form>

          {/* Footer Actions */}
          <div className="p-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="dispense-form"
              disabled={dispenseItems.length === 0 || isSubmitting}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                dispenseItems.length === 0 || isSubmitting
                  ? 'bg-slate-300 cursor-not-allowed text-slate-500'
                  : 'bg-[#087E80] hover:bg-[#066567]'
              }`}
            >
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShoppingBag className="w-3.5 h-3.5" />}
              <span>
                {isSubmitting
                  ? 'Recording sale…'
                  : `Confirm & Sell (${dispenseItems.length} item${dispenseItems.length !== 1 ? 's' : ''}) · ₹${finalTotal.toFixed(2)}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
