from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, Field
from datetime import datetime


class ServiceItem(BaseModel):
    service_id: Optional[str] = None
    name: str
    rate: float
    quantity: int = 1
    total: float


class MedicineItem(BaseModel):
    medicine_id: Optional[str] = None
    name: str
    unit_price: float
    quantity: int = 1
    discount_percent: float = 0.0
    discount_amount: float = 0.0
    net_total: float


class LineItem(BaseModel):
    id: Optional[Union[str, int]] = None
    description: str
    category: Optional[str] = "Consultation"
    quantity: int = 1
    unit_price: Optional[float] = None
    unitPrice: Optional[float] = None
    discount: Optional[float] = 0.0
    discount_percent: Optional[float] = 0.0
    discountPercent: Optional[float] = 0.0
    total: Optional[float] = None


class InvoiceBase(BaseModel):
    date: str = Field(..., example="2026-10-26")
    time: Optional[str] = "10:30 AM"
    due_date: Optional[str] = None
    dueDate: Optional[str] = None
    invoice_type: Optional[str] = "Consultation"
    invoiceType: Optional[str] = None
    type: Optional[str] = None

    patient_id: Optional[str] = None
    patientId: Optional[str] = None
    patient_name: Optional[str] = None
    patientName: Optional[str] = None
    patient_phone: Optional[str] = None
    patientPhone: Optional[str] = None

    doctor_id: Optional[str] = None
    doctorId: Optional[str] = None
    doctor_name: Optional[str] = None
    doctorName: Optional[str] = None
    doctor_specialty: Optional[str] = None
    doctorSpecialty: Optional[str] = None

    items: List[Dict[str, Any]] = []
    services: List[Any] = []
    medicines: List[Any] = []

    subtotal: Optional[float] = 0.0
    discount: Optional[float] = 0.0
    tax_percentage: Optional[float] = 0.0
    taxPercentage: Optional[float] = None
    tax: Optional[float] = 0.0
    gross_total: Optional[float] = 0.0
    tax_total: Optional[float] = 0.0
    net_payable: Optional[float] = 0.0
    total: Optional[float] = 0.0
    amount_paid: Optional[float] = 0.0
    amountPaid: Optional[float] = None
    balance_due: Optional[float] = 0.0
    balanceDue: Optional[float] = None

    payment_mode: Optional[str] = "Cash"
    paymentMethod: Optional[str] = None
    payment_method: Optional[str] = None
    payment_status: Optional[str] = "Paid"
    status: Optional[str] = None
    transaction_reference: Optional[str] = None
    transactionReference: Optional[str] = None
    payment_date: Optional[str] = None
    summary_service: Optional[str] = None
    summary_items: Optional[str] = None
    notes: Optional[str] = None
    stock_deducted: Optional[bool] = False
    received_by: Optional[str] = None
    receivedBy: Optional[str] = None
    created_by_name: Optional[str] = None
    created_by_role: Optional[str] = None
    created_by_id: Optional[str] = None


class InvoiceCreate(InvoiceBase):
    id: Optional[str] = None
    invoice_number: Optional[str] = None
    invoiceNumber: Optional[str] = None


class InvoiceUpdate(BaseModel):
    date: Optional[str] = None
    time: Optional[str] = None
    due_date: Optional[str] = None
    invoice_type: Optional[str] = None
    invoiceType: Optional[str] = None
    type: Optional[str] = None
    patient_id: Optional[str] = None
    patient_name: Optional[str] = None
    patient_phone: Optional[str] = None
    doctor_id: Optional[str] = None
    doctor_name: Optional[str] = None
    doctor_specialty: Optional[str] = None
    items: Optional[List[Dict[str, Any]]] = None
    services: Optional[List[Any]] = None
    medicines: Optional[List[Any]] = None
    subtotal: Optional[float] = None
    discount: Optional[float] = None
    tax_percentage: Optional[float] = None
    tax: Optional[float] = None
    total: Optional[float] = None
    amount_paid: Optional[float] = None
    balance_due: Optional[float] = None
    payment_mode: Optional[str] = None
    payment_method: Optional[str] = None
    payment_status: Optional[str] = None
    status: Optional[str] = None
    transaction_reference: Optional[str] = None
    notes: Optional[str] = None


class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    invoiceNumber: str
    date: str
    time: Optional[str] = "10:30 AM"
    due_date: Optional[str] = None
    dueDate: Optional[str] = None
    invoice_type: Optional[str] = "Consultation"
    invoiceType: Optional[str] = "Consultation"

    patient_id: Optional[str] = None
    patientId: Optional[str] = None
    patient_name: str
    patientName: str
    patient_phone: Optional[str] = None
    patientPhone: Optional[str] = None

    doctor_id: Optional[str] = None
    doctorId: Optional[str] = None
    doctor_name: Optional[str] = None
    doctorName: Optional[str] = None
    doctor_specialty: Optional[str] = None
    doctorSpecialty: Optional[str] = None

    items: List[Dict[str, Any]] = []
    services: List[Any] = []
    medicines: List[Any] = []

    subtotal: float = 0.0
    discount: float = 0.0
    tax_percentage: float = 0.0
    taxPercentage: float = 0.0
    tax: float = 0.0
    total: float = 0.0
    gross_total: float = 0.0
    tax_total: float = 0.0
    net_payable: float = 0.0
    amount_paid: float = 0.0
    amountPaid: float = 0.0
    balance_due: float = 0.0
    balanceDue: float = 0.0

    payment_mode: str = "Cash"
    paymentMethod: str = "Cash"
    payment_status: str = "Paid"
    status: str = "Paid"
    transaction_reference: Optional[str] = None
    transactionReference: Optional[str] = None
    payment_date: Optional[str] = None
    summary_service: Optional[str] = None
    summary_items: Optional[str] = None
    notes: Optional[str] = None
    stock_deducted: Optional[bool] = False
    received_by: Optional[str] = None
    receivedBy: Optional[str] = None
    created_by_name: Optional[str] = None
    created_by_role: Optional[str] = None
    created_by_id: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PaymentCreate(BaseModel):
    invoice_id: str
    payment_amount: float
    payment_method: str = "UPI"
    transaction_reference: Optional[str] = None
    date: Optional[str] = None
    time: Optional[str] = None
    notes: Optional[str] = None


class PaymentResponse(BaseModel):
    id: str
    invoiceId: str
    invoiceNumber: str
    patientId: Optional[str] = None
    patientName: str
    amount: float
    method: str
    transactionReference: Optional[str] = None
    date: str
    time: Optional[str] = None
    status: str = "Completed"
    timeAgo: Optional[str] = "Just now"
    notes: Optional[str] = None
    createdAt: Optional[datetime] = None

    class Config:
        from_attributes = True


class CancelInvoiceRequest(BaseModel):
    reason: str = "Patient requested cancellation"


class RefundInvoiceRequest(BaseModel):
    refund_amount: float
    refund_reason: str = "Treatment cancelled or overbilled"
    refund_mode: str = "UPI"


class BillingAnalyticsResponse(BaseModel):
    total_revenue: float
    total_revenue_month: Optional[float] = 0.0
    doctors_revenue: Optional[float] = 0.0
    doctor_earnings: Optional[float] = 0.0
    medicine_revenue: Optional[float] = 0.0
    medicine_cost: Optional[float] = 0.0
    medicine_profit: Optional[float] = 0.0
    medicine_profit_margin: Optional[float] = 0.0
    clinic_services_revenue: Optional[float] = 0.0
    clinical_service: Optional[float] = 0.0
    paid_invoices_count: int
    total_invoices_count: int
    paid_percent: int
    pending_count: int
    pending_amount: float
    cancelled_refunded_count: int
    refunded_amount: float
    payment_methods: List[Dict[str, Any]]
    receptionist_cash_today: Optional[float] = 0.0
    receptionist_cash_month: Optional[float] = 0.0
    receptionist_cash_total: Optional[float] = 0.0
    receptionist_cash_count: Optional[int] = 0
    receptionist_upi_today: Optional[float] = 0.0
    receptionist_upi_month: Optional[float] = 0.0
    receptionist_upi_total: Optional[float] = 0.0
    receptionist_upi_count: Optional[int] = 0
    cash_received_today: Optional[float] = 0.0
    cash_received_month: Optional[float] = 0.0
    cash_received_total: Optional[float] = 0.0
    cash_received_count: Optional[int] = 0
    upi_received_today: Optional[float] = 0.0
    upi_received_month: Optional[float] = 0.0
    upi_received_total: Optional[float] = 0.0
    upi_received_count: Optional[int] = 0
    receptionist_name: Optional[str] = "Kavita Sen"
    receptionist_breakdown: Optional[List[Dict[str, Any]]] = []


class InvoiceLayoutSettingBase(BaseModel):
    pharmacy_name: Optional[str] = "New Life Pharmacy"
    pharmacy_subtitle: Optional[str] = "Speciality Pharmacy & Outpatient Prescription Dispensary"
    pharmacy_heading: Optional[str] = "New Life Clinic · Pharmacy & Dispensary"
    clinic_name: Optional[str] = "Dr. Abhisek Anand"
    clinic_subheading: Optional[str] = "New Life Clinic · Pediatric Surgery"
    clinic_subtitle: Optional[str] = "Speciality Dermatology, Trichology & Family Care"
    address: Optional[str] = "14/B, Healthcare Boulevard, Sector 4, New Delhi - 110001"
    phone: Optional[str] = "+91 (800) 246-CLINIC"
    email: Optional[str] = "accounts@clinic.newlife.com"
    dl_number: Optional[str] = "DL-DL2026-9988"
    gstin: Optional[str] = "07AAAAA0000A1Z5"
    logo_url: Optional[str] = "/logo.png"
    terms_note: Optional[str] = "Computer-generated invoice. Goods once sold are not returnable without valid batch receipt."


class InvoiceLayoutSettingUpdate(InvoiceLayoutSettingBase):
    pass


class InvoiceLayoutSettingResponse(InvoiceLayoutSettingBase):
    id: str = "default"
    updated_by: Optional[str] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

