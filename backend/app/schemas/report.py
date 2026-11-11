from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional


class FilterOption(BaseModel):
    id: str
    name: str
    specialization: Optional[str] = None


class ReportFiltersResponse(BaseModel):
    doctors: List[FilterOption]
    specialties: List[str]
    payment_methods: List[str]
    invoice_statuses: List[str]
    appointment_statuses: List[str]
    pharmacy_categories: List[str]
    date_presets: List[Dict[str, str]]


class MetricComparison(BaseModel):
    current: float
    previous: float
    change_pct: float
    is_increase: bool
    formatted_current: str
    formatted_previous: str


class OverviewReportResponse(BaseModel):
    date_range: Dict[str, str]
    kpis: Dict[str, MetricComparison]
    revenue_trend: List[Dict[str, Any]]
    appointment_trend: List[Dict[str, Any]]
    recent_invoices: List[Dict[str, Any]]
    top_doctors: List[Dict[str, Any]]
    top_medicines: List[Dict[str, Any]]

