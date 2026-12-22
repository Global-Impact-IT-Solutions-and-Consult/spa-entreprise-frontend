import apiClient from '@/lib/api-client';
import type { Booking } from './booking.service';
import type { Staff } from './business.service';
import type { AuthResponse } from './auth.service';

export type WorkspaceStaff = Staff & {
  businessId: string;
  businessName?: string;
  userId: string | null;
  isActive: boolean;
  staffRoleType: string;
  permissions: Record<string, boolean>;
  pendingInvite?: StaffInvite | null;
};
export interface StaffInvite {
  id: string;
  email: string;
  expiresAt: string;
  createdAt: string;
}
export interface StaffInviteDetails {
  email: string;
  businessName: string;
  staffName: string;
  expiresAt: string;
  accountExists: boolean;
}
export type WorkspaceBooking = Booking & {
  channel: string;
  guestCustomer?: { fullName?: string; isAnonymous?: boolean };
  paymentState: string;
  amountPaid: number;
  balanceDue: number;
  voidReason?: string;
};
export interface CashSession {
  id: string;
  status: string;
  openingFloat: number;
  expectedCashSales: number;
  cashExpenses: number;
  expectedDrawerBalance: number;
  countedCash: number | null;
  variance: number | null;
  varianceNote: string | null;
  openedAt: string;
  closedAt: string | null;
}
export interface Sale {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: string;
  purpose: string;
  method: string;
  channel: string;
  customer: string;
  service: string;
  staff: string;
  createdAt: string;
  receiptReference: string | null;
  voidReason: string | null;
  refundAmount: number | null;
  refundReason: string | null;
  refundAdjustments?: { id?: string; amount: number; reason: string; by: string; at: string }[];
}
export interface StaffCompensation { id: string; name: string; commissionRate: number; monthlySalary: number; sales: number; estimatedCommission: number }
export interface StaffUserMatch {
  id: string;
  email: string;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  alreadyLinked: boolean;
  linkedStaffId: string | null;
  linkedBusinessId: string | null;
}
export interface BookingMetrics {
  pendingConfirmation: number;
  todaysConfirmed: number;
  requireAction: number;
  revenueToday: number;
  walkInsToday: number;
  noShowRate: number;
}
export interface AuditEvent {
  type: 'void' | 'refund';
  bookingId: string;
  paymentId: string | null;
  amount: number;
  reason: string | null;
  createdAt: string;
  actorId: string | null;
  actorName: string | null;
}
export interface Ledger {
  data: Sale[];
  total: number;
  groups: { status: string; channel: string; count: number; amount: number; grossAmount: number; refundedAmount: number }[];
  activity: { hour: number; channel: string; amount: number }[];
}
export interface WorkspaceEntry {
  id: string;
  name: string;
  category: string;
  amount: number;
  quantity: number;
  entryDate: string;
  method: string;
}
const spa = (id: string) => '/spas/' + id;
export const workspace = {
  me: async () => (await apiClient.get<WorkspaceStaff>('/spas/staff/me')).data,
  bookings: async (id: string, params: Record<string, string | number>) =>
    (
      await apiClient.get<{
        data: WorkspaceBooking[];
        meta: { total: number };
      }>(spa(id) + '/bookings', { params })
    ).data,
  sales: async (id: string, params: Record<string, string | number>) =>
    (await apiClient.get<Ledger>(spa(id) + '/workspace-sales', { params }))
      .data,
  create: async (data: object) =>
    (await apiClient.post<WorkspaceBooking>('/bookings/walk-in', data)).data,
  checkout: async (data: object) =>
    (await apiClient.post<WorkspaceBooking[]>('/bookings/quick-sale', data)).data,
  createBranch: async (id: string, data: object) => apiClient.post(spa(id) + '/branches', data),
  compensation: async (id: string, month: string) =>
    (await apiClient.get<StaffCompensation[]>(spa(id) + '/staff-compensation', {params:{month}})).data,
  saveCompensation: async (id: string, staffId: string, data: object) =>
    apiClient.put(spa(id) + '/staff-compensation/' + staffId, data),
  myCommission: async (month: string) =>
    (await apiClient.get<StaffCompensation & { businessId: string; month: string }>('/spas/staff/me/commission', { params: { month } })).data,
  lookupUser: async (id: string, params: { email?: string; phone?: string }) =>
    (await apiClient.get<StaffUserMatch>(spa(id) + '/staff/lookup', { params })).data,
  metrics: async (id: string) =>
    (await apiClient.get<BookingMetrics>(spa(id) + '/bookings/metrics')).data,
  audit: async (id: string, params: { from: string; to: string; page?: number; limit?: number }) =>
    (await apiClient.get<{ data: AuditEvent[]; meta: { total: number } }>(spa(id) + '/workspace-audit', { params })).data,
  cashExpense: async (id: string, amount: number, note?: string) =>
    (await apiClient.post<CashSession>(spa(id) + '/cash-sessions/active/expenses', { amount, note })).data,
  payment: async (id: string, data: object) =>
    (await apiClient.post('/bookings/' + id + '/record-physical-payment', data))
      .data,
  void: async (id: string, reason: string) =>
    (await apiClient.post('/bookings/' + id + '/void', { reason })).data,
  refund: async (id: string, paymentId: string, reason: string, amount: number, clientRefundId: string) =>
    apiClient.post(
      '/bookings/' + id + '/payments/' + paymentId + '/record-refund',
      { reason, amount, clientRefundId },
    ),
  active: async (id: string) =>
    (await apiClient.get<CashSession>(spa(id) + '/cash-sessions/active')).data,
  history: async (id: string, page: number) =>
    (
      await apiClient.get<{ data: CashSession[]; meta: { total: number } }>(
        spa(id) + '/cash-sessions',
        { params: { page } },
      )
    ).data,
  open: async (id: string, openingFloat: number) =>
    apiClient.post(spa(id) + '/cash-sessions/open', { openingFloat }),
  close: async (id: string, session: string, data: object) =>
    apiClient.post(spa(id) + '/cash-sessions/' + session + '/close', data),
  wallet: async (id: string) =>
    (
      await apiClient.get<{
        wallet: {
          id: string;
          businessId: string;
          commissionOwed: number;
          availableBalance: number;
          commissionCreditLimit: number;
          remainingCommissionCredit: number;
          isCommissionLimitReached: boolean;
          totalCredited: number;
          totalDebited: number;
        };
      }>(spa(id) + '/wallet')
    ).data.wallet,
  settle: async (id: string, amount?: number) =>
    apiClient.post(spa(id) + '/wallet/settle-commission', { amount }),
  staff: async (id: string) =>
    (await apiClient.get<WorkspaceStaff[]>(spa(id) + '/staff')).data,
  updateStaff: async (id: string, staff: string, data: object) =>
    apiClient.put(spa(id) + '/staff/' + staff, data),
  inviteStaff: async (id: string, staff: string, email: string) =>
    (await apiClient.post<StaffInvite>(spa(id) + '/staff/' + staff + '/invite', { email })).data,
  revokeInvite: async (id: string, staff: string) =>
    apiClient.delete(spa(id) + '/staff/' + staff + '/invite'),
  entries: async (id: string, kind: string) =>
    (
      await apiClient.get<WorkspaceEntry[]>(
        spa(id) + '/workspace-entries/' + kind,
      )
    ).data,
  saveEntry: async (id: string, kind: string, data: object, entry?: string) =>
    entry
      ? apiClient.put(
          spa(id) + '/workspace-entries/' + kind + '/' + entry,
          data,
        )
      : apiClient.post(spa(id) + '/workspace-entries/' + kind, data),
  deleteEntry: async (id: string, kind: string, entry: string) =>
    apiClient.delete(spa(id) + '/workspace-entries/' + kind + '/' + entry),
};
const invite = (token: string) => '/staff-invites/' + encodeURIComponent(token);
export const staffInvites = {
  get: async (token: string) =>
    (await apiClient.get<StaffInviteDetails>(invite(token))).data,
  acceptNew: async (token: string, data: { firstName: string; lastName: string; password: string; phone?: string }) =>
    (await apiClient.post<AuthResponse>(invite(token) + '/accept-new', data)).data,
  accept: async (token: string) =>
    (await apiClient.post<WorkspaceStaff>(invite(token) + '/accept')).data,
};
