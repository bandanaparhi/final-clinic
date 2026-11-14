'use client';

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { initialClients } from '@/data/mockClients';
import { getPatients } from '@/services/api';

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

  // Added medicines for sale ("the Pharmacist have to add the medicine he have sell")
  const [dispenseItems, setDispenseItems] = useState([]);

  // Staging / Item Add form
  const [stageMedId, setStageMedId] = useState('');
  const [stageBatchNo, setStageBatchNo] = useState('');
  const [stageQty, setStageQty] = useState('1');
  const [stageUnitPrice, setStageUnitPrice] = useState('0');
  const [stageBillMode, setStageBillMode] = useState('strip'); // 'strip' | 'unit'

  // Overall sale settings
  const [discount, setDiscount] = useState('0');
  const [discountMode, setDiscountMode] = useState('flat'); // 'flat' | 'percent'
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [dispensingDate, setDispensingDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [prescriptionId, setPrescriptionId] = useState('');

  const [errors, setErrors] = useState({});

  const isStripMed = (med) => {
    if (!med) return false;
    const pkg = String(med.packagingBreakdown || med.packaging_breakdown || med.packDetail || med.pack_detail || '').toLowerCase();
    const ps = Number(med.pack_size || med.packSize || 1);
    return pkg.includes('strip') || ps > 1;
  };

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

  // Initialize or reset drawer when opened
  useEffect(() => {
    if (isOpen) {
      setErrors({});
      setDiscount('0');
      setPaymentMode('Cash');
      setDispensingDate(new Date().toISOString().slice(0, 10));
      setNotes('Counter sale / standard outpatient dosage');

      // 1. If coming from prescription
      if (prescriptionData) {
        setCustomerType('registered');
        setSelectedPatientId(prescriptionData.patientId || '');
        setSelectedPatientName(prescriptionData.patientName || '');
        setPrescriptionId(prescriptionData.id || '');
        setNotes(prescriptionData.notes || 'As prescribed by physician');

        const initialItems = (prescriptionData.medicines || []).map((rxMed, idx) => {
          const matchedMed = medicines.find(
            (m) =>
              m.id === rxMed.id ||
              m.name.toLowerCase().includes(rxMed.name?.toLowerCase().split(' ')[0] || '')
          ) || medicines[0];

          const stock = Number(matchedMed?.stockQuantity ?? matchedMed?.stock_qty ?? 0);
          const price = Number(matchedMed?.sellingPrice ?? matchedMed?.selling_price ?? matchedMed?.unitPrice ?? 5);
          const batch = matchedMed?.batches?.[0]?.batch_number || matchedMed?.batchNumber || 'BAT-001';
          const batchObj = matchedMed?.batches?.[0];

          return {
            id: `item_${Date.now()}_${idx}`,
            medicineId: matchedMed?.id || '',
            medicineName: matchedMed?.name || rxMed.name || 'Medicine',
            strength: matchedMed?.strength || '',
            category: matchedMed?.category || 'General',
            batchNumber: batch,
            batchId: batchObj?.id || null,
            quantity: Math.max(1, Number(rxMed.quantity) || 1),
            availableStock: stock,
            unit: matchedMed?.unit || 'units',
            unitPrice: price,
            isExpired: matchedMed?.status === 'Expired',
          };
        });

        setDispenseItems(initialItems.filter((it) => it.medicineId));
      } else if (selectedMedicineId) {
        // 2. If opened for a specific medicine row
        setCustomerType('walkin');
        setWalkinName('');
        setSelectedPatientId('');
        setSelectedPatientName('');
        setPrescriptionId('');

        const target = medicines.find((m) => String(m.id) === String(selectedMedicineId)) || medicines[0];
        if (target) {
          const stock = Number(target.stockQuantity ?? target.stock_qty ?? 0);
          const price = Number(target.sellingPrice ?? target.selling_price ?? target.unitPrice ?? 5);
          const batch = target.batches?.[0]?.batch_number || target.batchNumber || 'BAT-001';
          const batchObj = target.batches?.[0];

          setDispenseItems([
            {
              id: `item_${Date.now()}_0`,
              medicineId: target.id,
              medicineName: target.name,
              strength: target.strength || '',
              category: target.category || 'General',
              batchNumber: batch,
              batchId: batchObj?.id || null,
              quantity: stock > 0 ? 1 : 0,
              availableStock: stock,
              unit: target.unit || 'units',
              unitPrice: price,
              isExpired: target.status === 'Expired',
            },
          ]);
        } else {
          setDispenseItems([]);
        }
      } else {
        // 3. General Quick Counter Sale (No initial details)
        setCustomerType('walkin');
        setWalkinName('');
        setSelectedPatientId('');
        setSelectedPatientName('');
        setPrescriptionId('');
        setDispenseItems([]);
      }

      // Default staging selection to first available medicine
      if (medicines.length > 0) {
        const firstMed = medicines[0];
        setStageMedId(firstMed.id);
        const firstBatch = firstMed.batches?.[0]?.batch_number || firstMed.batchNumber || '';
        setStageBatchNo(firstBatch);
        const price = Number(firstMed.sellingPrice ?? firstMed.selling_price ?? firstMed.unitPrice ?? 5);
        setStageUnitPrice(price.toFixed(2));
        setStageQty('1');
      }
    }
  }, [isOpen, selectedMedicineId, prescriptionData, medicines]);

  if (!isOpen) return null;

  // Staging medicine helper
  const stageMedicine = medicines.find((m) => String(m.id) === String(stageMedId));
  const stageStock = stageMedicine ? Number(stageMedicine.stockQuantity ?? stageMedicine.stock_qty ?? 0) : 0;
  const stageExpStr = stageMedicine?.expiryDate || stageMedicine?.expiry_date;
  const isStageExpired = Boolean(
    stageExpStr && (new Date(stageExpStr) < new Date() || stageMedicine?.status === 'Expired')
  );

  const handleStageMedChange = (medId) => {
    setStageMedId(medId);
    const med = medicines.find((m) => String(m.id) === String(medId));
    if (med) {
      const firstBatch = med.batches?.[0]?.batch_number || med.batchNumber || '';
      setStageBatchNo(firstBatch);
      const price = Number(med.sellingPrice ?? med.selling_price ?? med.unitPrice ?? 5);
      setStageUnitPrice(price.toFixed(2));
      setStageQty('1');
      setStageBillMode(isStripMed(med) ? 'strip' : 'unit');
    }
    if (errors.stage) {
      setErrors((prev) => ({ ...prev, stage: null, items: null }));
    }
  };

  // Add Medicine button handler ("have to add the medicine he have sell")
  const handleAddMedicineToSale = () => {
    if (!stageMedicine) {
      setErrors((prev) => ({ ...prev, stage: 'Please select a valid medicine to add.' }));
      return;
    }

    if (isStageExpired) {
      setErrors((prev) => ({ ...prev, stage: 'Cannot add expired medicine for patient safety.' }));
      return;
    }

    const qtyToAdd = Number(stageQty);
    if (!qtyToAdd || qtyToAdd <= 0) {
      setErrors((prev) => ({ ...prev, stage: 'Quantity must be at least 1 unit.' }));
      return;
    }

    if (stageStock <= 0) {
      setErrors((prev) => ({ ...prev, stage: 'Selected medicine is currently out of stock.' }));
      return;
    }

    const chosenBatchNo = stageBatchNo || stageMedicine.batchNumber || 'BAT-001';
    const chosenBatchObj = (stageMedicine.batches || []).find(
      (b) => (b.batch_number || b.batchNumber) === chosenBatchNo
    );

    const medIsStrip = isStripMed(stageMedicine);
    const ps = Number(stageMedicine.pack_size || stageMedicine.packSize || 10);
    const basePrice = Number(stageUnitPrice) || 5.0;

    let unitsNeeded = qtyToAdd;
    let effectiveUnitPrice = basePrice;
    let itemTotal = 0;
    let descDetail = `${qtyToAdd} ${stageMedicine.unit || 'units'}`;

    if (medIsStrip) {
      if (stageBillMode === 'strip') {
        unitsNeeded = Math.round(qtyToAdd * ps);
        effectiveUnitPrice = basePrice;
        itemTotal = Math.round(qtyToAdd * basePrice * 100) / 100;
        descDetail = `${qtyToAdd} Strip(s) [${ps} Tab/Strip]`;
      } else {
        unitsNeeded = qtyToAdd;
        effectiveUnitPrice = ps > 1 ? Number((basePrice / ps).toFixed(2)) : basePrice;
        itemTotal = Math.round((qtyToAdd / ps) * basePrice * 100) / 100;
        descDetail = `${qtyToAdd} Tablet(s) [Loose · 1 Strip = ${ps}]`;
      }
    } else {
      itemTotal = Math.round(qtyToAdd * basePrice * 100) / 100;
    }

    if (unitsNeeded > stageStock) {
      setErrors((prev) => ({
        ...prev,
        stage: `Cannot dispense ${qtyToAdd} ${medIsStrip && stageBillMode === 'strip' ? 'strip(s)' : 'unit(s)'} (${unitsNeeded} units). Only ${stageStock} units available in stock.`,
      }));
      return;
    }

    // Check if item already exists in dispense list
    const existingIndex = dispenseItems.findIndex(
      (it) => it.medicineId === stageMedicine.id && it.batchNumber === chosenBatchNo && it.unitType === (medIsStrip ? stageBillMode : 'unit')
    );

    if (existingIndex >= 0) {
      // Update existing item quantity
      const existing = dispenseItems[existingIndex];
      const newTotalQty = existing.quantity + qtyToAdd;
      const newUnitsNeeded = medIsStrip && stageBillMode === 'strip' ? Math.round(newTotalQty * ps) : newTotalQty;
      if (newUnitsNeeded > stageStock) {
        setErrors((prev) => ({
          ...prev,
          stage: `Cannot add ${qtyToAdd}. Total requested (${newUnitsNeeded} units) exceeds available stock (${stageStock}).`,
        }));
        return;
      }

      const updated = [...dispenseItems];
      const newTotal = medIsStrip && stageBillMode === 'unit' && ps > 1
        ? Math.round((newTotalQty / ps) * basePrice * 100) / 100
        : Math.round(newTotalQty * effectiveUnitPrice * 100) / 100;

      updated[existingIndex] = {
        ...existing,
        quantity: newTotalQty,
        unitsToDeduct: newUnitsNeeded,
        itemTotal: newTotal,
        unitPrice: effectiveUnitPrice,
        descDetail: medIsStrip && stageBillMode === 'strip' ? `${newTotalQty} Strip(s) [${ps} Tab/Strip]` : `${newTotalQty} Tablet(s)`,
      };
      setDispenseItems(updated);
    } else {
      const newItem = {
        id: `item_${Date.now()}_${dispenseItems.length}`,
        medicineId: stageMedicine.id,
        medicineName: stageMedicine.name,
        descDetail,
        strength: stageMedicine.strength || '',
        category: stageMedicine.category || 'General',
        batchNumber: chosenBatchNo,
        batchId: chosenBatchObj?.id || null,
        quantity: qtyToAdd,
        unitType: medIsStrip ? stageBillMode : 'unit',
        packSize: ps,
        unitsToDeduct: unitsNeeded,
        availableStock: stageStock,
        unit: medIsStrip ? (stageBillMode === 'strip' ? 'Strip' : 'Tablet') : (stageMedicine.unit || 'units'),
        unitPrice: effectiveUnitPrice,
        stripPrice: basePrice,
        itemTotal: itemTotal,
        isExpired: false,
      };
      setDispenseItems((prev) => [...prev, newItem]);
    }

    setErrors((prev) => ({ ...prev, stage: null, items: null }));
    setStageQty('1');
  };

  // Modify quantity of already added item
  const handleUpdateItemQty = (index, delta) => {
    setDispenseItems((prev) => {
      const updated = [...prev];
      const it = updated[index];
      const newQ = it.quantity + delta;
      if (newQ <= 0) {
        return updated.filter((_, idx) => idx !== index);
      }
      const ps = it.packSize || 10;
      const unitsNeeded = it.unitType === 'strip' ? Math.round(newQ * ps) : newQ;
      if (unitsNeeded > it.availableStock) {
        return updated;
      }
      const basePrice = it.stripPrice || it.unitPrice;
      const itemTotal = it.unitType === 'strip'
        ? Math.round(newQ * basePrice * 100) / 100
        : (it.packSize && it.packSize > 1
          ? Math.round((newQ / it.packSize) * basePrice * 100) / 100
          : Math.round(newQ * it.unitPrice * 100) / 100);

      const descDetail = it.unitType === 'strip'
        ? `${newQ} Strip(s) [${ps} Tab/Strip]`
        : `${newQ} Tablet(s)`;

      updated[index] = {
        ...it,
        quantity: newQ,
        unitsToDeduct: unitsNeeded,
        itemTotal,
        descDetail: it.packSize > 1 ? descDetail : it.descDetail,
      };
      return updated;
    });
  };

  // Remove added item
  const handleRemoveItem = (index) => {
    setDispenseItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Financial calculations across all added medicines
  const subtotal = Math.round(
    dispenseItems.reduce((sum, it) => sum + (it.itemTotal !== undefined ? Number(it.itemTotal) : (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0)), 0) * 100
  ) / 100;

  const numDiscInput = Math.max(0, Number(discount) || 0);
  const discountVal = discountMode === 'percent'
    ? Math.round((subtotal * Math.min(100, numDiscInput)) / 100 * 100) / 100
    : Math.min(subtotal, numDiscInput);

  const finalTotal = Math.max(0, Math.round((subtotal - discountVal) * 100) / 100);
  const totalItemCount = dispenseItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);

  // Validation before submission
  const validate = () => {
    const newErrors = {};

    // Requirement: Must add the medicine(s) sold!
    if (dispenseItems.length === 0) {
      newErrors.items = 'Please add at least one medicine that you have sold.';
    }

    for (const it of dispenseItems) {
      if (!it.quantity || it.quantity <= 0) {
        newErrors.items = `Quantity for ${it.medicineName} must be greater than 0.`;
        break;
      }
      const needed = it.unitsToDeduct || it.quantity;
      if (needed > it.availableStock) {
        newErrors.items = `Quantity for ${it.medicineName} (${needed} units) exceeds available stock (${it.availableStock}).`;
        break;
      }
      if (it.isExpired) {
        newErrors.items = `${it.medicineName} is expired and cannot be sold.`;
        break;
      }
    }

    if (discountVal > subtotal && subtotal > 0) {
      newErrors.discount = 'Discount cannot exceed subtotal.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    // Resolve patient details (No details required for walk-in / other people)
    let finalPatientId = 'WALK-IN';
    let finalPatientName = 'Walk-in Customer';

    if (customerType === 'registered') {
      finalPatientId = selectedPatientId || 'WALK-IN';
      finalPatientName = selectedPatientName.trim() || 'Walk-in Customer';
    } else {
      finalPatientId = 'WALK-IN';
      finalPatientName = walkinName.trim() || 'Walk-in Customer';
    }

    // Submit complete dispense payload
    onSubmitDispense({
      patientId: finalPatientId,
      patientName: finalPatientName,
      doctorName: customerType === 'registered' ? 'Consulting Doctor' : 'OTC / Staff Pharmacist',
      items: dispenseItems.map((it) => ({
        medicineId: it.medicineId,
        medicine_id: it.medicineId,
        medicineName: it.medicineName,
        batchNumber: it.batchNumber,
        batch_no: it.batchNumber,
        batchId: it.batchId,
        batch_id: it.batchId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        unit_price: it.unitPrice,
        unit_type: it.unitType || 'unit',
        units_to_deduct: it.unitsToDeduct || it.quantity,
      })),
      // Backwards compatibility for single item consumers
      medicineId: dispenseItems[0]?.medicineId,
      batchNumber: dispenseItems[0]?.batchNumber,
      batchId: dispenseItems[0]?.batchId,
      quantity: dispenseItems[0]?.quantity,
      unitPrice: dispenseItems[0]?.unitPrice,
      discount: discountVal,
      discount_amount: discountVal,
      total: finalTotal,
      total_amount: finalTotal,
      paymentMode: paymentMode,
      date: dispensingDate,
      notes: notes || 'Counter sale dispensed at pharmacy',
      prescriptionId: prescriptionId || null,
      dispensedBy: 'Staff Pharmacist',
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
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
                        const pat = patientsList.find((p) => String(p.id) === String(patId)) || initialClients.find((p) => String(p.id) === String(patId));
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
                <select
                  value={stageMedId}
                  onChange={(e) => handleStageMedChange(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80] font-medium"
                >
                  {medicines.map((m) => {
                    const st = Number(m.stockQuantity ?? m.stock_qty ?? 0);
                    const isExp = m.status === 'Expired';
                    return (
                      <option key={m.id} value={m.id} disabled={st === 0 || isExp}>
                        {m.name} {m.strength ? `(${m.strength})` : ''} — Stock: {st} {m.unit || 'units'} {isExp ? '· [EXPIRED]' : st === 0 ? '· [OUT OF STOCK]' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Stock / Expiry Status of Selected Medicine */}
              {stageMedicine && (
                <div>
                  {isStageExpired ? (
                    <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>This medicine expired on {stageExpStr}. Cannot be dispensed for safety.</span>
                    </div>
                  ) : stageStock === 0 ? (
                    <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Selected medicine is completely out of stock.</span>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200/70 rounded-lg text-[11px] text-emerald-800 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span>
                          Available in stock: <strong>{stageStock} units</strong>
                          {isStripMed(stageMedicine) && Number(stageMedicine.pack_size || stageMedicine.packSize || 10) > 1 ? (
                            <span className="text-emerald-700 ml-1">
                              ({(stageStock / Number(stageMedicine.pack_size || stageMedicine.packSize || 10)).toFixed(1)} strips)
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono text-[10px]">Exp: {stageMedicine.expiryDate || stageMedicine.expiry_date || 'N/A'}</span>
                      </div>
                      {isStripMed(stageMedicine) && (
                        <div className="pt-1 border-t border-emerald-200/50 flex items-center justify-between text-[10px] text-emerald-900">
                          <span>📦 Pack Size: <strong>{stageMedicine.pack_size || stageMedicine.packSize || 10} units / strip</strong></span>
                          <span>{stageMedicine.packaging_breakdown || stageMedicine.packagingBreakdown || 'Strip Packaging'}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Strip vs Unit Billing Mode Segmented Switch */}
              {stageMedicine && isStripMed(stageMedicine) && (
                <div className="p-2 bg-slate-100/90 border border-slate-200 rounded-lg flex items-center justify-between gap-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Billing Mode:
                  </div>
                  <div className="inline-flex rounded-lg p-0.5 bg-slate-200 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setStageBillMode('strip');
                        setStageUnitPrice(Number(stageMedicine.sellingPrice ?? stageMedicine.selling_price ?? 5).toFixed(2));
                      }}
                      className={`px-3 py-1 rounded-md transition-all text-xs font-bold cursor-pointer ${
                        stageBillMode === 'strip'
                          ? 'bg-[#087E80] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      💊 Bill by Strips
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStageBillMode('unit');
                        const ps = Number(stageMedicine.pack_size || stageMedicine.packSize || 10);
                        const base = Number(stageMedicine.sellingPrice ?? stageMedicine.selling_price ?? 5);
                        setStageUnitPrice(ps > 1 ? (base / ps).toFixed(2) : base.toFixed(2));
                      }}
                      className={`px-3 py-1 rounded-md transition-all text-xs font-bold cursor-pointer ${
                        stageBillMode === 'unit'
                          ? 'bg-[#087E80] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ⚪ Bill by Loose Tablets
                    </button>
                  </div>
                </div>
              )}

              {/* Batch & Quantity & Selling Price Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Batch Selection */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Batch No.
                  </label>
                  <select
                    value={stageBatchNo}
                    onChange={(e) => setStageBatchNo(e.target.value)}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  >
                    {(stageMedicine?.batches && stageMedicine.batches.length > 0) ? (
                      stageMedicine.batches.map((b) => (
                        <option key={b.id || b.batch_number} value={b.batch_number}>
                          {b.batch_number} (Qty: {b.batch_quantity ?? b.quantity ?? 0})
                        </option>
                      ))
                    ) : (
                      <option value={stageMedicine?.batchNumber || 'BAT-001'}>
                        {stageMedicine?.batchNumber || 'BAT-001'}
                      </option>
                    )}
                  </select>
                </div>

                {/* Quantity */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {isStripMed(stageMedicine) && stageBillMode === 'strip'
                      ? 'Qty (Strips)'
                      : 'Qty (Units)'} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step={isStripMed(stageMedicine) && stageBillMode === 'strip' ? "0.5" : "1"}
                    max={
                      isStripMed(stageMedicine) && stageBillMode === 'strip'
                        ? Math.floor((stageStock || 0) / Number(stageMedicine.pack_size || stageMedicine.packSize || 10)) || 1
                        : stageStock || 1
                    }
                    value={stageQty}
                    onChange={(e) => setStageQty(e.target.value)}
                    disabled={isStageExpired || stageStock === 0}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                  {isStripMed(stageMedicine) && stageBillMode === 'strip' && (
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      = {Math.round((Number(stageQty) || 0) * Number(stageMedicine.pack_size || stageMedicine.packSize || 10))} units
                    </span>
                  )}
                </div>

                {/* Selling Price / Unit */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {isStripMed(stageMedicine) && stageBillMode === 'strip'
                      ? 'Price / Strip (₹)'
                      : 'Price / Unit (₹)'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      value={stageUnitPrice}
                      onChange={(e) => setStageUnitPrice(e.target.value)}
                      className="w-full text-xs pl-6 pr-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                    />
                  </div>
                </div>
              </div>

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
                <span>+ Add Medicine to Sale</span>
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
                  {dispenseItems.map((item, idx) => {
                    const itemTotal = item.itemTotal !== undefined ? item.itemTotal : Math.round(item.quantity * item.unitPrice * 100) / 100;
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
                            {item.unitType === 'strip' && (
                              <span className="text-[10px] bg-teal-50 text-[#087E80] border border-teal-200 px-1.5 py-0.2 rounded font-bold">
                                💊 Strip
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>Avail: {item.availableStock} units</span>
                            <span>•</span>
                            <span className="font-mono text-slate-700">
                              ₹{item.unitPrice.toFixed(2)} / {item.unitType === 'strip' ? 'strip' : 'unit'}
                            </span>
                            {item.descDetail && (
                              <>
                                <span>•</span>
                                <span className="text-[10px] text-teal-700 font-medium">
                                  {item.descDetail}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Quantity Stepper */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, -1)}
                            className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-10 text-center font-mono font-bold text-xs text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, 1)}
                            disabled={(item.unitsToDeduct || item.quantity) >= item.availableStock}
                            className="w-6 h-6 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        {/* Item Total */}
                        <div className="text-right shrink-0 w-24">
                          <span className="font-mono font-bold text-slate-900 text-xs block">
                            ₹{itemTotal.toFixed(2)}
                          </span>
                          {item.unitType === 'strip' && (
                            <span className="text-[10px] text-teal-700 block font-medium">
                              Strip Rate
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
                    step={discountMode === 'percent' ? "0.5" : "0.01"}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder={discountMode === 'percent' ? "0" : "0.00"}
                    className="w-full text-xs pl-6 pr-2 py-1.5 border border-slate-200 rounded-lg bg-white font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                  />
                </div>
                {errors.discount && (
                  <p className="text-[10px] text-rose-500 mt-0.5">{errors.discount}</p>
                )}
              </div>

              {/* Dispensing Date */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Sale Date
                </label>
                <input
                  type="date"
                  value={dispensingDate}
                  onChange={(e) => setDispensingDate(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#087E80]"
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
                <span>Gross Subtotal ({totalItemCount} item{totalItemCount !== 1 ? 's' : ''})</span>
                <span className="font-semibold text-slate-800 font-mono">₹{subtotal.toFixed(2)}</span>
              </div>

              {discountVal > 0 && (
                <div className="flex justify-between text-xs text-emerald-600 font-medium">
                  <span>Medicine Discount {discountMode === 'percent' ? `(${discount}%)` : '(Flat)'}</span>
                  <span className="font-mono font-bold">- ₹{discountVal.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total Payable Amount</span>
                <span className="text-[#087E80] text-base font-mono">₹{finalTotal.toFixed(2)}</span>
              </div>
            </div>
          </form>

          {/* Footer Actions */}
          <div className="p-4 px-6 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg transition-colors border border-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="dispense-form"
              disabled={dispenseItems.length === 0}
              className={`px-5 py-2 text-xs font-semibold text-white rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer ${
                dispenseItems.length === 0
                  ? 'bg-slate-300 cursor-not-allowed text-slate-500'
                  : 'bg-[#087E80] hover:bg-[#066567]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Confirm &amp; Sell ({dispenseItems.length} item{dispenseItems.length !== 1 ? 's' : ''})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
