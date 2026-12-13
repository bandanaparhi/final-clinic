'use client';

import React, { useState, useMemo, useEffect, useCallback, useDeferredValue, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AppContext';
import {
  Plus,
  PackagePlus,
  ShoppingBag,
  Download,
  AlertTriangle,
  ArrowDownRight,
  Filter,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import PharmacyStats from '@/components/pharmacy/PharmacyStats';
import PharmacyTabs from '@/components/pharmacy/PharmacyTabs';
import InventoryToolbar from '@/components/pharmacy/InventoryToolbar';
import MedicineTable from '@/components/pharmacy/MedicineTable';
import PharmacyAlerts from '@/components/pharmacy/PharmacyAlerts';
import DeleteMedicineDialog from '@/components/pharmacy/DeleteMedicineDialog';
import PrescriptionTable from '@/components/pharmacy/PrescriptionTable';
import DispensingHistoryTable from '@/components/pharmacy/DispensingHistoryTable';
import StockMovementsTable from '@/components/pharmacy/StockMovementsTable';
import SupplierTable from '@/components/pharmacy/SupplierTable';

import {
  getMedicines,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  receiveStockIn,
  dispenseMedicines,
  getStockMovements,
  getDispensingHistory,
  getCachedData,
} from '@/services/api';
import { initialSuppliers } from '@/data/mockSuppliers';
import { onClinicDataChange } from '@/services/realtime';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const AddMedicineDrawer = dynamic(() => import('@/components/pharmacy/AddMedicineDrawer'), { ssr: false, loading: () => null });
const StockInDrawer = dynamic(() => import('@/components/pharmacy/StockInDrawer'), { ssr: false, loading: () => null });
const DispenseMedicineDrawer = dynamic(() => import('@/components/pharmacy/DispenseMedicineDrawer'), { ssr: false, loading: () => null });
const MedicineDetailsDrawer = dynamic(() => import('@/components/pharmacy/MedicineDetailsDrawer'), { ssr: false, loading: () => null });

// API sections whose writes can change what this screen shows.
const PHARMACY_SOURCES = ['pharmacy', 'billing', 'invoices', 'patients'];

export default function PharmacyPage() {
  const router = useRouter();
  const { user, hasPermission } = useAuth();
  const canAddStock = hasPermission('pharmacy:create');

  useEffect(() => {
    if (user && (user.role || '').toLowerCase() === 'doctor') {
      router.replace('/prescriptions');
    }
  }, [user, router]);

  // Database-backed State
  const [medicines, setMedicines] = useState(() => (typeof window !== 'undefined' ? getCachedData('medicines:{}') : null) || []);
  const [prescriptions, setPrescriptions] = useState([]);
  const [dispensingHistory, setDispensingHistory] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const medicinesRef = useRef(medicines);
  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('medicines:{}') : true));
  const [toastMessage, setToastMessage] = useState(null);

  // Main Section Tab & Sub-filters
  const [mainTab, setMainTab] = useState('inventory'); // 'inventory' | 'prescriptions' | 'history' | 'movements' | 'suppliers'
  const [inventorySubTab, setInventorySubTab] = useState('all'); // 'all' | 'low-stock' | 'expiring' | 'expired' | 'categories'

  // Inventory Filter Controls
  const [searchQuery, setSearchQuery] = useState('');
  // Filtering may lag typing by a frame, so the input never stutters on long lists.
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [manufacturerFilter, setManufacturerFilter] = useState('ALL');

  // Drawers and Dialogs State
  const [isAddMedicineOpen, setIsAddMedicineOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [isStockInOpen, setIsStockInOpen] = useState(false);
  const [stockInTargetMedId, setStockInTargetMedId] = useState(null);
  const [isDispenseOpen, setIsDispenseOpen] = useState(false);
  const [dispenseTargetMedId, setDispenseTargetMedId] = useState(null);
  const [dispensePrescriptionData, setDispensePrescriptionData] = useState(null);
  const [detailsMedicine, setDetailsMedicine] = useState(null);
  const [deleteTargetMedicine, setDeleteTargetMedicine] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Handle sidebar navigation queries (tab=dispense, near-expiry, low-stock)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'dispense') {
        setIsDispenseOpen(true);
      } else if (tab === 'near-expiry') {
        setMainTab('inventory');
        setInventorySubTab('expiring');
      } else if (tab === 'low-stock') {
        setMainTab('inventory');
        setInventorySubTab('low-stock');
      }
    }
  }, []);

  // Fetch all data directly from PostgreSQL backend
  const loadInFlightRef = useRef(null);
  const loadPharmacyData = useCallback(async () => {
    // A save triggers both its own reload and a data-change event: share one request set.
    if (loadInFlightRef.current) return loadInFlightRef.current;
    const run = (async () => {
    setIsLoading((current) => current || medicinesRef.current.length === 0);
    try {
      const [meds, movements, dispensing] = await Promise.all([
        getMedicines(),
        getStockMovements(),
        getDispensingHistory(),
      ]);
      setMedicines(meds || []);
      medicinesRef.current = meds || [];
      setStockMovements(movements || []);
      setDispensingHistory(dispensing || []);
    } catch (err) {
      console.error('Failed to load pharmacy data from database:', err);
    } finally {
      setIsLoading(false);
    }
    })();
    loadInFlightRef.current = run;
    try {
      await run;
    } finally {
      loadInFlightRef.current = null;
    }
  }, []);

  useEffect(() => {
    loadPharmacyData();
    // Sales and stock changes from this or any other counter refresh the screen (no polling).
    // Only writes that can change stock or sales do: pharmacy, billing (bills deduct and
    // return stock) and patients (deleting one removes their sales). A booking elsewhere
    // no longer reloads the whole medicine list.
    return onClinicDataChange(() => loadPharmacyData(), 300, { resources: PHARMACY_SOURCES });
  }, [loadPharmacyData]);

  /**
   * Take a finished sale off the batches on screen at once, from the server's own record
   * of what it deducted (deducted_batches), so the next sale starts from the right stock
   * without waiting for the reload that follows every write.
   */
  const applySaleToStock = useCallback((sale) => {
    const taken = new Map();
    (sale?.items || []).forEach((it) =>
      (it.deducted_batches || []).forEach((d) => taken.set(String(d.batch_id), (taken.get(String(d.batch_id)) || 0) + (Number(d.quantity) || 0)))
    );
    if (taken.size === 0) return;
    setMedicines((prev) => {
      const next = prev.map((m) => {
        const batches = m.batches || [];
        if (!batches.some((b) => taken.has(String(b.id)))) return m;
        let units = 0;
        const updated = batches.map((b) => {
          const t = taken.get(String(b.id));
          if (!t) return b;
          units += t;
          const left = Math.max(0, (Number(b.batch_quantity) || 0) - t);
          return { ...b, batch_quantity: left, total_quantity: left + (Number(b.free_quantity) || 0) };
        });
        const stock = Math.max(0, (Number(m.stockQuantity ?? m.stock_qty) || 0) - units);
        return { ...m, batches: updated, stockQuantity: stock, stock_qty: stock };
      });
      medicinesRef.current = next;
      return next;
    });
  }, []);

  // Filtered Medicines calculation based on live database items
  const filteredMedicines = useMemo(() => {
    const today = new Date();
    return medicines.filter((med) => {
      const stock = Number(med.stockQuantity ?? med.stock_qty ?? 0);
      const reorder = Number(med.minimumStock ?? med.reorder_level ?? 20);

      // 1. Sub-tab filter
      if (inventorySubTab === 'low-stock') {
        if (stock > reorder && stock > 0) return false;
      } else if (inventorySubTab === 'expiring') {
        if (!med.expiryDate && !med.expiry_date) return false;
        const expDate = new Date(med.expiryDate || med.expiry_date);
        const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 90) return false;
      } else if (inventorySubTab === 'expired') {
        if (!med.expiryDate && !med.expiry_date) return false;
        const expDate = new Date(med.expiryDate || med.expiry_date);
        if (expDate >= today && med.status !== 'Expired') return false;
      }

      // 2. Search query (name, generic, brand, sku, manufacturer)
      if (deferredSearchQuery.trim()) {
        const q = deferredSearchQuery.toLowerCase();
        const matchesName = med.name?.toLowerCase().includes(q);
        const matchesGeneric = med.genericName?.toLowerCase().includes(q);
        const matchesBrand = med.brandName?.toLowerCase().includes(q);
        const matchesSku = med.sku?.toLowerCase().includes(q) || med.id?.toLowerCase().includes(q);
        const matchesMfg = med.manufacturer?.toLowerCase().includes(q);
        if (!matchesName && !matchesGeneric && !matchesBrand && !matchesSku && !matchesMfg) {
          return false;
        }
      }

      // 3. Category filter
      if (categoryFilter !== 'ALL' && med.category !== categoryFilter) {
        return false;
      }

      // 4. Status filter
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Expired' && med.status !== 'Expired') return false;
        if (statusFilter === 'Out of Stock' && (stock > 0 || med.status === 'Expired')) return false;
        if (statusFilter === 'Low Stock' && (stock > reorder || stock === 0)) return false;
        if (statusFilter === 'In Stock' && (stock <= reorder || med.status === 'Expired')) return false;
      }

      // 5. Manufacturer filter
      if (manufacturerFilter !== 'ALL' && med.manufacturer !== manufacturerFilter) {
        return false;
      }

      return true;
    });
  }, [medicines, inventorySubTab, deferredSearchQuery, categoryFilter, statusFilter, manufacturerFilter]);

  const manufacturerOptions = useMemo(
    () => [...new Set(medicines.map((m) => (m.manufacturer || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [medicines]
  );

  // Add / Edit Medicine. Errors propagate to the drawer, which stays open and shows them.
  const handleSaveMedicine = async (medicineRecord) => {
    if (editingMedicine) {
      await updateMedicine(medicineRecord.id, medicineRecord);
      showToast(`Updated medicine ${medicineRecord.name} in database.`);
    } else {
      await createMedicine(medicineRecord);
      showToast(`Added new medicine ${medicineRecord.name} to database.`);
    }
    loadPharmacyData(); // in the background: the screen stays usable meanwhile
  };

  // Stock In. Errors propagate to the drawer.
  const handleConfirmStockIn = async (stockInData) => {
    const units = (stockInData.quantity || 0) + (stockInData.freeQuantity || 0);
    await receiveStockIn(stockInData);
    showToast(`Received ${units} units for ${stockInData.medicineName}. Stored in database.`);
    loadPharmacyData();
  };

  // Handler for Dispense Submission (Persists to PostgreSQL).
  // Throws on failure so the drawer keeps the cart and shows the server's message.
  const handleConfirmDispense = async (dispenseData) => {
    const sale = await dispenseMedicines(dispenseData);
    const net = Number(sale?.net_paid ?? 0);
    const expected = Number(dispenseData.expectedTotal ?? net);
    const name = dispenseData.patientName || 'Walk-in Customer';
    showToast(
      Math.abs(net - expected) > 0.009
        ? `Sale ${sale.id} recorded for ₹${net.toFixed(2)} (screen showed ₹${expected.toFixed(2)}; the server price applies). Stock updated.`
        : `Sale ${sale.id}: ₹${net.toFixed(2)} from ${name}. Stock updated.`
    );
    setIsDispenseOpen(false);
    setDispenseTargetMedId(null);
    setDispensePrescriptionData(null);
    applySaleToStock(sale);
    // Medicines, movements and history then reload in the background through the
    // data-change subscription above (no loader: the list stays on screen).
    return sale;
  };

  // Handler for Deleting Medicine (Persists to PostgreSQL)
  const handleConfirmDelete = async (id) => {
    try {
      await deleteMedicine(id);
      showToast('Medicine removed from database.');
      setDeleteTargetMedicine(null);
      loadPharmacyData(); // in the background: the screen stays usable meanwhile
    } catch (err) {
      console.error('Error deleting medicine:', err);
      alert(`Could not delete medicine: ${err.message}`);
    }
  };

  // Quick Action triggers
  const handleQuickAction = (action, payload = null) => {
    if ((action === 'add' || action === 'stock-in') && !canAddStock) {
      showToast("You don't have permission to add stock.");
      return;
    }
    if (action === 'add') {
      setEditingMedicine(null);
      setIsAddMedicineOpen(true);
    } else if (action === 'stock-in') {
      setStockInTargetMedId(null);
      setIsStockInOpen(true);
    } else if (action === 'dispense') {
      setDispenseTargetMedId(null);
      setDispensePrescriptionData(null);
      setIsDispenseOpen(true);
    } else if (action === 'history' || action === 'dispensing') {
      setMainTab('history');
    } else if (action === 'movements') {
      setMainTab('movements');
    } else if (action === 'prescriptions') {
      setMainTab('prescriptions');
    } else if (action === 'expiring') {
      setMainTab('inventory');
      setInventorySubTab('expiring');
    } else if (action === 'low-stock') {
      setMainTab('inventory');
      setInventorySubTab('low-stock');
    } else if (action === 'category') {
      setMainTab('inventory');
      setCategoryFilter(payload === 'All Categories' ? 'ALL' : payload);
    }
  };

  // Direct Dispense from Prescription
  const handleDispenseFromPrescription = (rx) => {
    setDispensePrescriptionData(rx);
    setIsDispenseOpen(true);
  };

  // Direct Stock In from Table or Expiry Alert
  const handleStockInMedicine = (med) => {
    if (!canAddStock) {
      showToast("You don't have permission to add stock.");
      return;
    }
    setStockInTargetMedId(med.id);
    setIsStockInOpen(true);
  };

  // Direct Dispense from Table
  const handleDispenseMedicine = (med) => {
    setDispenseTargetMedId(med.id);
    setDispensePrescriptionData(null);
    setIsDispenseOpen(true);
  };

  // Clear filters
  const handleClearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setManufacturerFilter('ALL');
  };

  // Export CSV function
  const handleExportCSV = () => {
    const headers = ['Medicine Name,Generic Name,Category,SKU,Batch No,Stock,Unit Price,Expiry Date,Status'];
    const rows = filteredMedicines.map(
      (m) =>
        `"${m.name}","${m.genericName || ''}","${m.category}","${m.sku || m.id}","${m.batchNumber || m.batch_no || ''}",${m.stockQuantity || m.stock_qty || 0},${m.unitPrice || m.unit_price || 0},"${m.expiryDate || m.expiry_date || ''}","${m.status}"`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `pharmacy_inventory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Header Actions Button Group
  const headerActionButtons = (
    <div className="flex items-center gap-2">
      {canAddStock && (
      <button
        onClick={() => {
          setStockInTargetMedId(null);
          setIsStockInOpen(true);
        }}
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-2xs transition-colors shrink-0"
      >
        <PackagePlus className="w-3.5 h-3.5 text-emerald-600" />
        <span>Stock In (GRN)</span>
      </button>
      )}

      <button
        onClick={() => {
          setDispenseTargetMedId(null);
          setDispensePrescriptionData(null);
          setIsDispenseOpen(true);
        }}
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-2xs transition-colors shrink-0"
      >
        <ShoppingBag className="w-3.5 h-3.5 text-[#087E80]" />
        <span>Dispense (POS)</span>
      </button>

      {canAddStock && (
      <button
        onClick={() => {
          setEditingMedicine(null);
          setIsAddMedicineOpen(true);
        }}
        className="flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>+ Add Medicine</span>
      </button>
      )}
    </div>
  );

  return (
    <DashboardLayout
      title="Pharmacy & Inventory Management"
      subtitle="Live database tracking of drug catalogue, batch stock, dispensing POS, and movement audit."
      searchPlaceholder="Search medicines by name, generic, brand, or SKU..."
      actionButton={headerActionButtons}
    >
      <div className="w-full min-w-0 space-y-4">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}

        {/* 1. Summary Cards */}
        <PharmacyStats medicines={medicines} />

        {/* 2. Navigation Tabs (Inventory, Prescriptions, Dispensing History, Stock Movements, Suppliers) */}
        <PharmacyTabs
          activeTab={mainTab}
          onTabChange={setMainTab}
          subTab={inventorySubTab}
          onSubTabChange={setInventorySubTab}
          counts={{
            totalMedicines: medicines.length,
            pendingPrescriptions: (prescriptions || []).filter((p) => p.status === 'Pending').length,
          }}
        />

        {/* Loading Spinner only on cold initial fetch */}
        {isLoading && medicines.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-[#087E80]" />
            <span className="text-xs font-medium">Loading inventory...</span>
          </div>
        ) : (
          <>
            {/* 3. Conditional Content Based on Active Main Tab */}
            {mainTab === 'inventory' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Area (Table & Toolbar) */}
                <div className="lg:col-span-8 xl:col-span-9 space-y-3.5 min-w-0">
                  {/* Inventory Filter Toolbar */}
                  <InventoryToolbar
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    categoryFilter={categoryFilter}
                    onCategoryChange={setCategoryFilter}
                    statusFilter={statusFilter}
                    onStatusChange={setStatusFilter}
                    manufacturerFilter={manufacturerFilter}
                    manufacturers={manufacturerOptions}
                    onManufacturerChange={setManufacturerFilter}
                    onClearFilters={handleClearFilters}
                    onExport={handleExportCSV}
                    resultCount={filteredMedicines.length}
                  />

                  {/* Medicine Inventory Table */}
                  <MedicineTable
                    medicines={filteredMedicines}
                    onViewDetails={setDetailsMedicine}
                    onEditMedicine={(med) => {
                      setEditingMedicine(med);
                      setIsAddMedicineOpen(true);
                    }}
                    onStockIn={handleStockInMedicine}
                    onDispense={handleDispenseMedicine}
                    onDeleteMedicine={setDeleteTargetMedicine}
                  />
                </div>

                {/* Right Area (Quick Actions, Expiry Alerts) */}
                <div className="lg:col-span-4 xl:col-span-3 space-y-4">
                  <PharmacyAlerts
                    medicines={medicines}
                    onQuickAction={handleQuickAction}
                    onOpenAddMedicine={() => handleQuickAction('add')}
                    onOpenStockIn={() => handleQuickAction('stock-in')}
                    onOpenDispense={() => handleQuickAction('dispense')}
                    onViewExpiryAlerts={() => {
                      setMainTab('inventory');
                      setInventorySubTab('expiring');
                    }}
                    onSelectCategory={(catName) => {
                      setMainTab('inventory');
                      setCategoryFilter(catName === 'All Categories' ? 'ALL' : catName);
                    }}
                    onStockInMedicine={handleStockInMedicine}
                  />
                </div>
              </div>
            )}

            {mainTab === 'prescriptions' && (
              <PrescriptionTable
                prescriptions={prescriptions}
                onDispensePrescription={handleDispenseFromPrescription}
                onViewPrescription={(rx) => {
                  handleDispenseFromPrescription(rx);
                }}
              />
            )}

            {(mainTab === 'history' || mainTab === 'dispensing') && (
              <DispensingHistoryTable dispensingList={dispensingHistory} />
            )}

            {mainTab === 'movements' && (
              <StockMovementsTable movements={stockMovements} />
            )}

            {mainTab === 'suppliers' && (
              <SupplierTable
                suppliers={suppliers}
                onAddSupplier={(newSup) => setSuppliers((prev) => [newSup, ...prev])}
                onUpdateSupplier={(updatedSup) =>
                  setSuppliers((prev) =>
                    prev.map((s) => (s.id === updatedSup.id ? updatedSup : s))
                  )
                }
              />
            )}
          </>
        )}

        {/* 4. Slide-over Drawers and Dialogs */}
        <AddMedicineDrawer
          isOpen={isAddMedicineOpen}
          onClose={() => {
            setIsAddMedicineOpen(false);
            setEditingMedicine(null);
          }}
          initialData={editingMedicine}
          onSave={handleSaveMedicine}
          medicines={medicines}
          onUseExisting={(med) => {
            setIsAddMedicineOpen(false);
            handleStockInMedicine(med);
          }}
        />

        <StockInDrawer
          isOpen={isStockInOpen}
          onClose={() => {
            setIsStockInOpen(false);
            setStockInTargetMedId(null);
          }}
          medicines={medicines}
          selectedMedicineId={stockInTargetMedId}
          onSubmitStockIn={handleConfirmStockIn}
        />

        <DispenseMedicineDrawer
          isOpen={isDispenseOpen}
          onClose={() => {
            setIsDispenseOpen(false);
            setDispenseTargetMedId(null);
            setDispensePrescriptionData(null);
          }}
          medicines={medicines}
          selectedMedicineId={dispenseTargetMedId}
          prescriptionData={dispensePrescriptionData}
          onSubmitDispense={handleConfirmDispense}
        />

        <MedicineDetailsDrawer
          isOpen={!!detailsMedicine}
          onClose={() => setDetailsMedicine(null)}
          medicine={detailsMedicine}
          onEdit={(med) => {
            setEditingMedicine(med);
            setIsAddMedicineOpen(true);
          }}
          onStockIn={handleStockInMedicine}
          onDispense={handleDispenseMedicine}
        />

        <DeleteMedicineDialog
          isOpen={!!deleteTargetMedicine}
          onClose={() => setDeleteTargetMedicine(null)}
          medicine={deleteTargetMedicine}
          onConfirmDelete={handleConfirmDelete}
        />
      </div>
    </DashboardLayout>
  );
}
