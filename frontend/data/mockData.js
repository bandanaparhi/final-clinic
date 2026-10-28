export const initialJobs = [];

export const initialStockAlerts = [];

export const initialUpcomingActivities = [];

export const revenueChartData = {
  Month: [
    { label: "Wk 1", revenue: 2900, jobs: 2 },
    { label: "Wk 2", revenue: 4100, jobs: 3 },
    { label: "Wk 3", revenue: 4100, jobs: 4 },
    { label: "Wk 4", revenue: 4100, jobs: 4 },
  ],
  Week: [
    { label: "Mon", revenue: 2900, jobs: 2 },
    { label: "Tue", revenue: 1200, jobs: 1 },
    { label: "Wed", revenue: 0, jobs: 1 },
    { label: "Thu", revenue: 4100, jobs: 4 },
    { label: "Fri", revenue: 4100, jobs: 4 },
    { label: "Sat", revenue: 4100, jobs: 4 },
    { label: "Sun", revenue: 4100, jobs: 4 },
  ],
  Day: [
    { label: "08 AM", revenue: 0, jobs: 0 },
    { label: "10 AM", revenue: 2900, jobs: 2 },
    { label: "12 PM", revenue: 4100, jobs: 3 },
    { label: "02 PM", revenue: 4100, jobs: 4 },
    { label: "04 PM", revenue: 4100, jobs: 4 },
    { label: "06 PM", revenue: 4100, jobs: 4 },
    { label: "Now", revenue: 4100, jobs: 4 },
  ],
};

export const jobDistributionData = [
  { name: "Completed", value: 1, percentage: "25%", color: "#087E80" },
  { name: "In Progress", value: 1, percentage: "25%", color: "#F59E0B" },
  { name: "Scheduled", value: 2, percentage: "50%", color: "#3B82F6" },
];

export const servicesList = [
  "Dermatology Consultation",
  "General Medicine Review",
  "Cardiology & 12-Lead ECG",
  "Pediatric Growth & Wellness Screening",
  "Chemical Peel & Glow Facial",
  "PRP Hair Restoration Session",
  "Cardiac Stress Echo Examination",
  "Infant MMR Booster Vaccination",
];

export const teamsList = [
  "Dr. jiyu",
  "Dr. Rajesh Sharma",
  "Dr. Priya Venkat",
];

export const staffMembers = [
  { id: "DOC-893", name: "Dr. jiyu", role: "Consultant Dermatologist" },
  { id: "DOC-102", name: "Dr. Rajesh Sharma", role: "Consultant Cardiologist" },
  { id: "DOC-103", name: "Dr. Priya Venkat", role: "Consultant Pediatrician" },
];

export const clientsList = [
  "Vikram Malhotra",
  "Pooja Sharma",
  "Ramesh Iyer",
  "Aarav Gupta",
  "Kavita Rao",
];
