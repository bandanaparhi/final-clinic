'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  PackagePlus,
  ShoppingBag,
  Download,
  AlertTriangle,
  ArrowDownRight,
  Filter,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import PharmacyStats from '@/components/pharmacy/PharmacyStats';
import PharmacyTabs from '@/components/pharmacy/PharmacyTabs';
import InventoryToolbar from '@/components/pharmacy/InventoryToolbar';
import MedicineTable from '@/components/pharmacy/MedicineTable';
import PharmacyAlerts from '@/components/pharmacy/PharmacyAlerts';
import AddMedicineDrawer from '@/components/pharmacy/AddMedicineDrawer';
import StockInDrawer from '@/components/pharmacy/StockInDrawer';
import DispenseMedicineDrawer from '@/components/pharmacy/DispenseMedicineDrawer';
import MedicineDetailsDrawer from '@/components/pharmacy/MedicineDetailsDrawer';
import DeleteMedicineDialog from '@/components/pharmacy/DeleteMedicineDialog';
import PrescriptionTable from '@/components/pharmacy/PrescriptionTable';
import DispensingHistoryTable from '@/components/pharmacy/DispensingHistoryTable';
import StockMovementsTable from '@/components/pharmacy/StockMovementsTable';
import SupplierTable from '@/components/pharmacy/SupplierTable';

import { initialMedicines } from '@/data/mockMedicines';
import { initialPrescriptions } from '@/data/mockPrescriptions';
import { initialDispensing } from '@/data/mockDispensing';
import { initialStockMovements } from '@/data/mockStockMovements';
import { initialSuppliers } from '@/data/mockSuppliers';

export default function PharmacyPage() {
  // Core State
  const [medicines, setMedicines] = useState(initialMedicines);
  const [prescriptions, setPrescriptions] = useState(initialPrescriptions);
  const [dispensingHistory, setDispensingHistory] = useState(initialDispensing);
  const [stockMovements, setStockMovements] = useState(initialStockMovements);
  const [suppliers, setSuppliers] = useState(initialSuppliers);

  // Main Section Tab & Sub-filters
  const [mainTab, setMainTab] = useState('inventory'); // 'inventory' | 'prescriptions' | 'history' | 'movements' | 'suppliers'
  const [inventorySubTab, setInventorySubTab] = useState('all'); // 'all' | 'low-stock' | 'expiring' | 'expired' | 'categories'

  // Inventory Filter Controls
  const [searchQuery, setSearchQuery] = useState('');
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

  // Filtered Medicines calculation
  const filteredMedicines = useMemo(() => {
    return medicines.filter((med) => {
      // 1. Sub-tab filter
      if (inventorySubTab === 'low-stock') {
        if (med.stockQuantity > med.minimumStock && med.stockQuantity > 0) return false;
      } else if (inventorySubTab === 'expiring') {
        const expDate = new Date(med.expiryDate);
        const today = new Date('2026-10-26');
        const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 90) return false;
      } else if (inventorySubTab === 'expired') {
        const expDate = new Date(med.expiryDate);
        const today = new Date('2026-10-26');
        if (expDate >= today && med.status !== 'Expired') return false;
      }

      // 2. Search query (name, generic, brand, sku, manufacturer)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = med.name.toLowerCase().includes(q);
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
        if (statusFilter === 'Out of Stock' && (med.stockQuantity > 0 || med.status === 'Expired')) return false;
        if (statusFilter === 'Low Stock' && (med.stockQuantity > med.minimumStock || med.stockQuantity === 0)) return false;
        if (statusFilter === 'In Stock' && (med.stockQuantity <= med.minimumStock || med.status === 'Expired')) return false;
      }

      // 5. Manufacturer filter
      if (manufacturerFilter !== 'ALL' && med.manufacturer !== manufacturerFilter) {
        return false;
      }

      return true;
    });
  }, [medicines, inventorySubTab, searchQuery, categoryFilter, statusFilter, manufacturerFilter]);

  // Handlers for Add / Edit Medicine
  const handleSaveMedicine = (medicineRecord) => {
    if (editingMedicine) {
      setMedicines((prev) =>
        prev.map((m) => (m.id === medicineRecord.id ? medicineRecord : m))
      );
      setEditingMedicine(null);
    } else {
      setMedicines((prev) => [medicineRecord, ...prev]);
      // Add Stock In movement
      const newMovement = {
        id: `MOV-${Date.now().toString().slice(-4)}`,
        medicineId: medicineRecord.id,
        medicineName: medicineRecord.name,
        batchNumber: medicineRecord.batchNumber,
        type: 'Stock In',
        quantity: medicineRecord.stockQuantity,
        date: '2026-10-26',
        reference: medicineRecord.invoiceNumber || 'Initial Stock Registration',
        performedBy: 'Pharmacy Store In-charge',
      };
      setStockMovements((prev) => [newMovement, ...prev]);
    }
  };

  // Handler for Stock In Submission
  const handleConfirmStockIn = (stockInData) => {
    setMedicines((prev) =>
      prev.map((med) => {
        if (med.id === stockInData.medicineId) {
          const newStock = med.stockQuantity + stockInData.quantity;
          let newStatus = 'In Stock';
          if (newStock <= med.minimumStock) {
            newStatus = 'Low Stock';
          }
          return {
            ...med,
            stockQuantity: newStock,
            batchNumber: stockInData.batchNumber || med.batchNumber,
            purchasePrice: stockInData.purchasePrice || med.purchasePrice,
            status: newStatus,
          };
        }
        return med;
      })
    );

    // Create Movement Log
    const newMovement = {
      id: `MOV-${Date.now().toString().slice(-4)}`,
      medicineId: stockInData.medicineId,
      medicineName: stockInData.medicineName,
      batchNumber: stockInData.batchNumber,
      type: 'Stock In',
      quantity: stockInData.quantity,
      date: stockInData.date,
      reference: stockInData.invoiceNumber,
      performedBy: 'Pharmacy Store In-charge',
    };
    setStockMovements((prev) => [newMovement, ...prev]);
  };

  // Handler for Dispense Submission
  const handleConfirmDispense = (dispenseData) => {
    // 1. Decrement medicine stock
    setMedicines((prev) =>
      prev.map((med) => {
        if (med.id === dispenseData.medicineId) {
          const newStock = Math.max(0, med.stockQuantity - dispenseData.quantity);
          let newStatus = 'In Stock';
          if (newStock === 0) {
            newStatus = 'Out of Stock';
          } else if (newStock <= med.minimumStock) {
            newStatus = 'Low Stock';
          }
          return {
            ...med,
            stockQuantity: newStock,
            status: newStatus,
          };
        }
        return med;
      })
    );

    // 2. Add to Dispensing History
    const newDispensingRecord = {
      id: `DSP-2026-${Math.floor(100 + Math.random() * 900)}`,
      patientId: dispenseData.patientId,
      patientName: dispenseData.patientName,
      medicineId: dispenseData.medicineId,
      medicineName: dispenseData.medicineName,
      batchNumber: dispenseData.batchNumber,
      quantity: dispenseData.quantity,
      unitPrice: dispenseData.unitPrice,
      total: dispenseData.total,
      date: dispenseData.date,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dispensedBy: dispenseData.dispensedBy,
      status: 'Completed',
    };
    setDispensingHistory((prev) => [newDispensingRecord, ...prev]);

    // 3. Add to Stock Movements
    const newMovement = {
      id: `MOV-${Date.now().toString().slice(-4)}`,
      medicineId: dispenseData.medicineId,
      medicineName: dispenseData.medicineName,
      batchNumber: dispenseData.batchNumber,
      type: 'Dispensed',
      quantity: -dispenseData.quantity,
      date: dispenseData.date,
      reference: `Outpatient Slip (${dispenseData.patientName})`,
      performedBy: dispenseData.dispensedBy,
    };
    setStockMovements((prev) => [newMovement, ...prev]);

    // 4. If linked to prescription, mark prescription as Dispensed
    if (dispenseData.prescriptionId) {
      setPrescriptions((prev) =>
        prev.map((p) =>
          p.id === dispenseData.prescriptionId ? { ...p, status: 'Dispensed' } : p
        )
      );
    }
  };

  // Handler for Deleting Medicine
  const handleConfirmDelete = (id) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
  };

  // Handler for Quick Actions in PharmacyAlerts
  const handleQuickAction = (action) => {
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
    } else if (action === 'history') {
      setMainTab('history');
    }
  };

  // Direct Dispense from Prescription
  const handleDispenseFromPrescription = (rx) => {
    setDispensePrescriptionData(rx);
    setIsDispenseOpen(true);
  };

  // Direct Stock In from Expiry Alert or Table
  const handleStockInMedicine = (med) => {
    setStockInTargetMedId(med.id);
    setIsStockInOpen(true);
  };

  // Direct Dispense from Medicine Table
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
    const headers = ['Medicine Name,Brand,Category,SKU,Batch No,Stock,Unit Price,Expiry Date,Status'];
    const rows = filteredMedicines.map(
      (m) =>
        `"${m.name}","${m.brandName || ''}","${m.category}","${m.sku || m.id}","${m.batchNumber}",${m.stockQuantity},${m.sellingPrice},"${m.expiryDate}","${m.status}"`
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
      <button
        onClick={() => {
          setStockInTargetMedId(null);
          setIsStockInOpen(true);
        }}
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-2xs transition-colors shrink-0"
      >
        <PackagePlus className="w-3.5 h-3.5 text-emerald-600" />
        <span>Stock In</span>
      </button>

      <button
        onClick={() => {
          setDispenseTargetMedId(null);
          setDispensePrescriptionData(null);
          setIsDispenseOpen(true);
        }}
        className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-2xs transition-colors shrink-0"
      >
        <ShoppingBag className="w-3.5 h-3.5 text-[#087E80]" />
        <span>Dispense Medicine</span>
      </button>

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
    </div>
  );

  return (
    <DashboardLayout
      title="Pharmacy Management"
      subtitle="Manage medicines, inventory, prescriptions, dispensing, and stock alerts."
      searchPlaceholder="Search medicines by name, brand, or SKU..."
      actionButton={headerActionButtons}
    >
      <div className="w-full min-w-0 max-w-[1536px] mx-auto space-y-4">
        {/* 1. Summary Cards */}
        <PharmacyStats medicines={medicines} />

        {/* 2. Navigation Tabs (Inventory, Prescriptions, Dispensing History, Stock Movements, Suppliers) */}
        <PharmacyTabs
          activeTab={mainTab}
          onTabChange={setMainTab}
          subTab={inventorySubTab}
          onSubTabChange={setInventorySubTab}
        />

        {/* 3. Conditional Content Based on Active Main Tab */}
        {mainTab === 'inventory' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Area (Table & Toolbar) - 8 or 9 Cols */}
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

            {/* Right Area (Quick Actions, Expiry Alerts, Medicine Categories) - 4 or 3 Cols */}
            <div className="lg:col-span-4 xl:col-span-3 space-y-4">
              <PharmacyAlerts
                medicines={medicines}
                onQuickAction={handleQuickAction}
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

        {mainTab === 'history' && (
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

        {/* 4. Slide-over Drawers and Dialogs */}
        <AddMedicineDrawer
          isOpen={isAddMedicineOpen}
          onClose={() => {
            setIsAddMedicineOpen(false);
            setEditingMedicine(null);
          }}
          initialData={editingMedicine}
          onSave={handleSaveMedicine}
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
