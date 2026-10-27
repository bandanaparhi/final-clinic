export const initialJobs = [
  {
    id: "APT-101",
    time: "09:00 AM",
    client: "Anita Sharma",
    clientEmail: "anita.s@gmail.com",
    clientAvatar: "AS",
    location: "Cabin OPD-101",
    team: "Dr. Rohan Deshpande",
    service: "Dermatology Consultation",
    status: "Completed",
    price: "₹800",
    date: "2026-10-26",
    notes: "Follow-up for atopic dermatitis flare-up. Topical emollient prescribed.",
  },
  {
    id: "APT-102",
    time: "10:00 AM",
    client: "Vikram Malhotra",
    clientEmail: "vikram@malhotragroup.in",
    clientAvatar: "VM",
    location: "Cabin OPD-102",
    team: "Dr. Meera Iyer",
    service: "General Medicine Review",
    status: "In Progress",
    price: "₹700",
    date: "2026-10-26",
    notes: "Routine hypertension and HbA1c screening. Vitals recorded.",
  },
  {
    id: "APT-103",
    time: "11:30 AM",
    client: "Rahul Verma",
    clientEmail: "rahul.v@techcorp.io",
    clientAvatar: "RV",
    location: "Minor OT Room 1",
    team: "Dr. Rohan Deshpande",
    service: "Laser Skin Resurfacing",
    status: "In Progress",
    price: "₹3,500",
    date: "2026-10-26",
    notes: "Session 2 of 4. Pre-op topical numbing cream applied.",
  },
  {
    id: "APT-104",
    time: "02:00 PM",
    client: "Pooja Hegde",
    clientEmail: "pooja.h@outlook.com",
    clientAvatar: "PH",
    location: "Cabin OPD-103",
    team: "Dr. Amit Kumar",
    service: "Cardiology Consultation",
    status: "Scheduled",
    price: "₹1,200",
    date: "2026-10-26",
    notes: "ECG review and post-medication pulse rate evaluation.",
  },
  {
    id: "APT-105",
    time: "04:15 PM",
    client: "Suresh Menon",
    clientEmail: "suresh.m@gmail.com",
    clientAvatar: "SM",
    location: "Cabin OPD-104",
    team: "Dr. Priya Sharma",
    service: "Gynecology Follow-up",
    status: "Scheduled",
    price: "₹900",
    date: "2026-10-26",
    notes: "Ultrasound scan review and routine prenatal consultation.",
  },
];

export const initialStockAlerts = [
  { id: 1, name: "Examination Gloves (M)", current: 2, min: 10, unit: "Boxes", severity: "critical" },
  { id: 2, name: "Sterile Syringes (5ml)", current: 5, min: 50, unit: "Packs", severity: "critical" },
  { id: 3, name: "Antiseptic Betadine (500ml)", current: 1, min: 8, unit: "Bottles", severity: "critical" },
  { id: 4, name: "Surgical Gauze & Bandages", current: 4, min: 20, unit: "Rolls", severity: "warning" },
  { id: 5, name: "Lignocaine 2% Vials", current: 2, min: 15, unit: "Vials", severity: "critical" },
];

export const initialUpcomingActivities = [
  {
    id: 1,
    time: "Tomorrow, 09:00 AM",
    title: "OPD Clinical Grand Rounds",
    subtitle: "Lead: Dr. Rohan Deshpande · OPD Wing A",
    status: "Rounds",
  },
  {
    id: 2,
    time: "Tomorrow, 02:30 PM",
    title: "Post-Op Suture Removal Session",
    subtitle: "Minor OT · Room 105 (Dr. Vikram Singh)",
    status: "Clinical",
  },
  {
    id: 3,
    time: "Wed, 28 Oct · 11:00 AM",
    title: "Pharmacy Cold-Chain & Vaccine Audit",
    subtitle: "Central Pharmacy Depot · Temperature logs",
    status: "Audit",
  },
];

export const revenueChartData = {
  Month: [
    { label: "Wk 1", revenue: 48000, jobs: 62 },
    { label: "Wk 2", revenue: 62000, jobs: 84 },
    { label: "Wk 3", revenue: 75500, jobs: 96 },
    { label: "Wk 4", revenue: 84500, jobs: 108 },
  ],
  Week: [
    { label: "Mon", revenue: 9800, jobs: 12 },
    { label: "Tue", revenue: 13200, jobs: 16 },
    { label: "Wed", revenue: 12400, jobs: 15 },
    { label: "Thu", revenue: 15800, jobs: 20 },
    { label: "Fri", revenue: 17100, jobs: 22 },
    { label: "Sat", revenue: 21500, jobs: 28 },
    { label: "Sun", revenue: 18500, jobs: 24 },
  ],
  Day: [
    { label: "08 AM", revenue: 1800, jobs: 2 },
    { label: "10 AM", revenue: 4200, jobs: 5 },
    { label: "12 PM", revenue: 7900, jobs: 10 },
    { label: "02 PM", revenue: 11400, jobs: 15 },
    { label: "04 PM", revenue: 14800, jobs: 19 },
    { label: "06 PM", revenue: 17200, jobs: 22 },
    { label: "Now", revenue: 18500, jobs: 24 },
  ],
};

export const jobDistributionData = [
  { name: "Completed", value: 16, percentage: "66.7%", color: "#087E80" },
  { name: "In Progress", value: 6, percentage: "25.0%", color: "#F59E0B" },
  { name: "Scheduled", value: 2, percentage: "8.3%", color: "#3B82F6" },
];

export const servicesList = [
  "Dermatology Consultation",
  "Laser Skin Resurfacing",
  "PRP Hair Restoration Therapy",
  "Chemical Peels & Skin Rejuvenation",
  "Wart & Skin Tag Removal",
  "Minor Dermato-Surgery & Biopsy",
  "Acne Scar Subcision",
  "Allergy Patch Testing",
];

export const teamsList = [
  "Dr. Rohan Deshpande (Dermatology)",
  "Dr. Meera Iyer (General Medicine)",
  "Dr. Amit Kumar (Cardiology)",
  "Dr. Priya Sharma (Gynecology)",
  "Dr. Vikram Singh (Orthopedics)",
  "Dr. Ananya Patel (Pediatrics)",
];

export const staffMembers = [
  { id: 1, name: "Dr. Rohan Deshpande", role: "Senior Dermatologist", status: "On Duty", assignedJobs: 5, avatar: "RD", rating: 4.9 },
  { id: 2, name: "Dr. Meera Iyer", role: "Consultant Physician", status: "On Duty", assignedJobs: 4, avatar: "MI", rating: 4.8 },
  { id: 3, name: "Dr. Amit Kumar", role: "Cardiologist", status: "On Duty", assignedJobs: 3, avatar: "AK", rating: 5.0 },
  { id: 4, name: "Dr. Priya Sharma", role: "Gynecologist", status: "On Duty", assignedJobs: 4, avatar: "PS", rating: 4.9 },
  { id: 5, name: "Sister Sunita Roy", role: "Senior Nursing Lead", status: "On Duty", assignedJobs: 6, avatar: "SR", rating: 4.9 },
  { id: 6, name: "Arun Nair", role: "Clinical Pharmacist", status: "Available", assignedJobs: 0, avatar: "AN", rating: 4.8 },
  { id: 7, name: "Pooja Verma", role: "OPD Triage Nurse", status: "Available", assignedJobs: 2, avatar: "PV", rating: 4.7 },
  { id: 8, name: "David Kim", role: "Medical Lab Technologist", status: "Available", assignedJobs: 0, avatar: "DK", rating: 4.9 },
];

export const clientsList = [
  { id: 1, name: "Anita Sharma", company: "UHID-2026-0041", email: "anita.s@gmail.com", phone: "+91 98452 11092", totalJobs: 5, spent: "₹4,200", type: "Regular" },
  { id: 2, name: "Vikram Malhotra", company: "UHID-2026-0042", email: "vikram@malhotragroup.in", phone: "+91 98110 44521", totalJobs: 3, spent: "₹2,800", type: "Corporate" },
  { id: 3, name: "Rahul Verma", company: "UHID-2026-0043", email: "rahul.v@techcorp.io", phone: "+91 80412 88900", totalJobs: 6, spent: "₹18,500", type: "Procedure" },
  { id: 4, name: "Pooja Hegde", company: "UHID-2026-0044", email: "pooja.h@outlook.com", phone: "+91 97401 22845", totalJobs: 2, spent: "₹2,100", type: "Regular" },
  { id: 5, name: "Suresh Menon", company: "UHID-2026-0045", email: "suresh.m@gmail.com", phone: "+91 80234 56789", totalJobs: 4, spent: "₹3,900", type: "Senior" },
];
