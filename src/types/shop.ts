export type Language = 'roman_ur' | 'en';
export type ThemeMode = 'dark' | 'light';

export type KarigarStatus = 'pending' | 'active' | 'rejected' | 'blocked';
export type WorkStatus = 'pending' | 'delivered';
export type SpecialShareStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type EditRequestStatus = 'pending' | 'approved' | 'rejected';
export type CustomerEntryType = 'credit' | 'payment';

export type FirestoreTimestampLike =
  | number
  | string
  | { seconds: number; nanoseconds?: number }
  | { toMillis: () => number }
  | null
  | undefined;

export interface ShopInfo {
  shopName: string;
  phone: string;
  location: string;
  broadcastMessage?: string;
  broadcastUpdatedAt?: FirestoreTimestampLike;
}

export interface Karigar {
  id: string;
  name: string;
  email: string;
  percentage: number;
  status: KarigarStatus;
  deleteScheduledAt?: FirestoreTimestampLike;
  createdAt?: FirestoreTimestampLike;
  requestedAt?: FirestoreTimestampLike;
}

export interface WorkItem {
  id: string;
  karigarId: string;
  title: string;
  bookedAmount: number;
  deliveredAmount: number;
  status: WorkStatus;
  karigarPercentage: number;
  karigarShare: number;
  shopShare: number;
  requestedPercentage?: number;
  specialShareStatus: SpecialShareStatus;
  specialShareNote?: string;
  photoBase64?: string;
  photoUploadedAt?: FirestoreTimestampLike;
  createdAt?: FirestoreTimestampLike;
}

export interface EditRequest {
  id: string;
  workId: string;
  karigarId: string;
  oldAmount: number;
  newAmount: number;
  status: EditRequestStatus;
  createdAt?: FirestoreTimestampLike;
}

export interface KarigarTransaction {
  id: string;
  karigarId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt?: FirestoreTimestampLike;
}

export interface ShopExpense {
  id: string;
  title: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt?: FirestoreTimestampLike;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  createdAt?: FirestoreTimestampLike;
}

export interface CustomerEntry {
  id: string;
  customerId: string;
  type: CustomerEntryType;
  amount: number;
  note?: string;
  date: string; // YYYY-MM-DD
  createdAt?: FirestoreTimestampLike;
}

export interface ToastNotice {
  id: string;
  title: string;
  body: string;
  tone: 'gold' | 'crimson' | 'emerald' | 'amber';
}
