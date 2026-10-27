// Mock Payment Methods Distribution & Config
export const initialPaymentMethods = [
  { id: "upi", name: "UPI", percentage: 45, color: "#087E80", enabled: true, iconName: "QrCode" },
  { id: "cash", name: "Cash", percentage: 25, color: "#3B82F6", enabled: true, iconName: "Banknote" },
  { id: "card", name: "Card", percentage: 20, color: "#8B5CF6", enabled: true, iconName: "CreditCard" },
  { id: "bank_transfer", name: "Bank Transfer", percentage: 8, color: "#38BDF8", enabled: true, iconName: "Building" },
  { id: "others", name: "Others", percentage: 2, color: "#94A3B8", enabled: true, iconName: "MoreHorizontal" },
];
