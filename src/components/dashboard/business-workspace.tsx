'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  CalendarDays,
  TrendingUp,
  Plus,
  ClipboardList,
  Wallet,
  Receipt,
  Users,
  Package,
  BarChart3,
  Shield,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Menu,
} from 'lucide-react';
import { isAxiosError } from 'axios';
import { businessService, type Service } from '@/services/business.service';
import {
  workspace,
  type WorkspaceStaff,
  type WorkspaceBooking,
  type Ledger,
  type CashSession,
  type Sale,
  type WorkspaceEntry,
  type StaffCompensation,
  type StaffUserMatch,
  type BookingMetrics,
  type AuditEvent,
} from '@/services/workspace.service';
import { useAuthStore } from '@/store/auth.store';
import { useLogout } from '@/hooks/use-logout';
import styles from './business-workspace.module.css';

const nav = [
  ['Overview', LayoutDashboard],
  ['Appointments', CalendarDays],
  ['Sales & transactions', TrendingUp],
  ['Quick sale', Plus],
  ['Bookings', ClipboardList],
  ['Cash reconciliation', Wallet],
  ['Expenses', Receipt],
  ['Staff & commissions', Users],
  ['Inventory', Package],
  ['Reports', BarChart3],
  ['Branches & roles', Shield],
  ['Settings', Settings],
] as const;
type Page = (typeof nav)[number][0];
const channels = {
  ibookam: 'Online',
  walk_in: 'In person',
  whatsapp: 'WhatsApp',
  phone: 'Phone',
  instagram: 'Instagram',
  external_pos: 'External POS',
};
const methods = {
  cash: 'Cash',
  external_pos: 'External POS',
  card: 'Card',
  bank_transfer: 'Bank transfer',
  mobile_money: 'Mobile money',
  other: 'Other',
};
const label = (value?: string | null) =>
  value === 'successful'
    ? 'Paid'
    : channels[value as keyof typeof channels] ||
      (value || '')
        .replaceAll('_', ' ')
        .replace(/^./, (ch) => ch.toUpperCase()) ||
      '—';
const methodLabel = (value: string) =>
  methods[value as keyof typeof methods] || label(value);
const money = (n: number, currency = 'NGN') =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(n);
const day = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
const clock = () =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
const shift = (ymd: string, days: number) => {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return day(d);
};
const failure = (error: unknown) => {
  const message = isAxiosError(error)
    ? error.response?.data?.message
    : undefined;
  return Array.isArray(message)
    ? message
        .map((item) =>
          typeof item === 'string' ? item : item.messages?.join(' '),
        )
        .filter(Boolean)
        .join(' ')
    : typeof message === 'string'
      ? message
      : 'Something went wrong. Try again.';
};
const isMissing = (error: unknown) =>
  isAxiosError(error) && error.response?.status === 404;
const customer = (b: WorkspaceBooking) =>
  b.guestCustomer?.fullName ||
  b.customerName ||
  (b.guestCustomer?.isAnonymous ? 'Anonymous walk-in' : 'Guest');

function Pill({ value }: { value: string }) {
  return (
    <span className={styles.pill} data-value={value}>
      {label(value)}
    </span>
  );
}
function Stats({ items }: { items: [string, string | number, string][] }) {
  return (
    <div className={styles.stats}>
      {items.map(([title, value, note]) => (
        <div className={styles.stat} key={title}>
          <span>{title}</span>
          <strong>{value}</strong>
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}
function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Table({
  head,
  rows,
  empty = 'No records yet.',
}: {
  head: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  return (
    <div className={styles.table}>
      <table>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={head.length}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {children}
    </label>
  );
}
function Options({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values).map(([value, name]) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </>
  );
}

export function BusinessWorkspace({
  businessId,
  businessName,
  member,
  branches,
  onBranchChange,
}: {
  businessId: string;
  businessName: string;
  member?: WorkspaceStaff;
  branches: { id: string; businessName: string }[];
  onBranchChange: (id: string) => void;
}) {
  const user = useAuthStore((s) => s.user);
  const { handleLogout, isLoggingOut } = useLogout();
  const [page, setPage] = useState<Page>('Overview');
  const [menu, setMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [bookings, setBookings] = useState<WorkspaceBooking[]>([]);
  const [bookingTotal, setBookingTotal] = useState(0);
  const [ledger, setLedger] = useState<Ledger>();
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<WorkspaceStaff[]>([]);
  const [active, setActive] = useState<CashSession | null>(null);
  const [history, setHistory] = useState<CashSession[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [wallet, setWallet] =
    useState<Awaited<ReturnType<typeof workspace.wallet>>>();
  const [entries, setEntries] = useState<WorkspaceEntry[]>([]);
  const [rowPage, setRowPage] = useState(1);
  const [channel, setChannel] = useState('');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [paymentState, setPaymentState] = useState('');
  const [staffFilter, setStaffFilter] = useState('');
  const [date, setDate] = useState(day);
  const [from, setFrom] = useState(() => day().slice(0, 7) + '-01');
  const [to, setTo] = useState(day);
  const [query, setQuery] = useState('');
  const [salesSearch, setSalesSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [basket, setBasket] = useState<string[]>([]);
  const [priceOverride, setPriceOverride] = useState('');
  const [adjustment, setAdjustment] = useState('refund');
  const [compensation, setCompensation] = useState<StaffCompensation[]>([]);
  const [compMonth, setCompMonth] = useState(() => day().slice(0, 7));
  const [myCommission, setMyCommission] = useState<StaffCompensation | null>(null);
  const [metrics, setMetrics] = useState<BookingMetrics>();
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [linkLookup, setLinkLookup] = useState('');
  const [linkUser, setLinkUser] = useState<StaffUserMatch | null>(null);
  const [unlink, setUnlink] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [counted, setCounted] = useState('');
  const [modal, setModal] = useState<{
    type: string;
    booking?: WorkspaceBooking;
    sale?: Sale;
    staff?: WorkspaceStaff;
    entry?: WorkspaceEntry;
    compensation?: StaffCompensation;
  }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const transaction = useRef<string | null>(null);
  const today = day();
  const allow = (key: string) => !member || member.permissions[key] === true;
  const sections = nav.filter(([name]) => {
    if (!member) return true;
    if (name === 'Quick sale') return allow('canRecordWalkInSales');
    if (name === 'Cash reconciliation') return allow('canCloseCashSession');
    return [
      'Overview',
      'Appointments',
      'Sales & transactions',
      'Bookings',
    ].includes(name);
  });

  function go(next: Page) {
    viewport.current?.scrollTo({ top: 0, left: 0 });
    setPage(next);
    setMenu(false);
    setError('');
    setNotice('');
    setRowPage(1);
    setChannel('');
    setStatus('');
    setMethod('');
    setPaymentState('');
    setStaffFilter('');
    setQuery('');
    setSalesSearch('');
  }
  function openModal(next: NonNullable<typeof modal>) {
    setAdjustment('refund');
    setError('');
    setAnonymous(false);
    setLinkLookup('');
    setLinkUser(null);
    setUnlink(false);
    setInviteEmail('');
    transaction.current = null;
    setModal(next);
  }
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
    if (!modal && dialog.current?.open) dialog.current.close();
  }, [modal]);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      const apply =
        <T,>(setter: (value: T) => void) =>
        (value: T) => {
          if (!signal?.aborted) setter(value);
        };
      const tasks: Promise<unknown>[] = [];
      if (
        page === 'Overview' ||
        page === 'Sales & transactions' ||
        page === 'Reports'
      ) {
        tasks.push(
          workspace
            .sales(
              businessId,
              page === 'Overview'
                ? { from: today, to: today, limit: 100 }
                : {
                    from,
                    to,
                    page: rowPage,
                    ...(channel && { channel }),
                    ...(method && { method }),
                    ...(status && { status }),
                    ...(page === 'Sales & transactions' && salesSearch && { search: salesSearch }),
                  },
            )
            .then(apply(setLedger)),
        );
      }
      if (page === 'Sales & transactions')
        tasks.push(workspace.audit(businessId, { from, to, limit: 50 }).then((result) => apply(setAudit)(result.data)));
      if (page === 'Overview' && member)
        tasks.push(
          workspace
            .myCommission(today.slice(0, 7))
            .catch((error) => {
              if (isMissing(error)) return null;
              throw error;
            })
            .then(apply(setMyCommission)),
        );
      if (page === 'Bookings')
        tasks.push(workspace.metrics(businessId).then(apply(setMetrics)));
      if (['Overview', 'Appointments', 'Bookings'].includes(page)) {
        tasks.push(
          (async () => {
            if (page === 'Appointments' || page === 'Overview') {
              const dates =
                page === 'Overview'
                  ? [today]
                  : Array.from({ length: 7 }, (_, i) => shift(date, i));
              const days = await Promise.all(
                dates.map((date) =>
                  workspace.bookings(businessId, { date, limit: 100 }),
                ),
              );
              apply(setBookings)(days.flatMap((d) => d.data));
              apply(setBookingTotal)(
                days.reduce((total, d) => total + d.meta.total, 0),
              );
            } else {
              const result = await workspace.bookings(businessId, {
                page: rowPage,
                ...(channel && { channel }),
                ...(status && { status }),
                ...(paymentState && { paymentState }),
                ...(method && { paymentMethod: method }),
                ...(staffFilter && { staffId: staffFilter }),
              });
              apply(setBookings)(result.data);
              apply(setBookingTotal)(result.meta.total);
            }
          })(),
        );
      }
      if (page === 'Quick sale' || modal?.type === 'booking') {
        tasks.push(
          businessService.getServices(businessId).then(apply(setServices)),
        );
      }
      if (page === 'Quick sale' || page === 'Bookings' || modal?.type === 'booking') {
        tasks.push(
          businessService
            .getAllStaffPublic(businessId)
            .then((rows) => apply(setStaff)(rows as WorkspaceStaff[])),
        );
      }
      if (page === 'Quick sale' || modal?.type === 'payment') {
        tasks.push(
          workspace
            .wallet(businessId)
            .then(apply(setWallet))
            .catch(() => undefined),
        );
      }
      if (page === 'Cash reconciliation') {
        tasks.push(
          workspace
            .active(businessId)
            .catch((error) => {
              if (isMissing(error)) return null;
              throw error;
            })
            .then(apply(setActive)),
        );
        if (!member)
          tasks.push(
            workspace.history(businessId, rowPage).then((result) => {
              apply(setHistory)(result.data);
              apply(setHistoryTotal)(result.meta.total);
            }),
          );
      }
      if (page === 'Staff & commissions' || page === 'Branches & roles')
        tasks.push(workspace.staff(businessId).then(apply(setStaff)));
      if (page === 'Staff & commissions')
        tasks.push(workspace.wallet(businessId).then(apply(setWallet)), workspace.compensation(businessId, compMonth).then(apply(setCompensation)));
      if (page === 'Expenses' || page === 'Inventory' || page === 'Reports')
        tasks.push(
          workspace
            .entries(
              businessId,
              page === 'Inventory' ? 'inventory' : 'expenses',
            )
            .then(apply(setEntries)),
        );
      const results = await Promise.allSettled(tasks);
      if (signal?.aborted) return;
      const failed = results.find((r) => r.status === 'rejected');
      if (failed?.status === 'rejected') setError(failure(failed.reason));
      setLoading(false);
    },
    [
      businessId,
      compMonth,
      page,
      modal?.type,
      today,
      date,
      from,
      to,
      channel,
      method,
      status,
      paymentState,
      staffFilter,
      salesSearch,
      rowPage,
      member,
    ],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function mutate(
    action: () => Promise<unknown>,
    message: string,
    next?: Page,
  ) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      if (page === 'Cash reconciliation') setCounted('');
      setModal(undefined);
      transaction.current = null;
      if (next) go(next);
      else await load();
      setNotice(message);
    } catch (error) {
      setError(failure(error));
    } finally {
      setBusy(false);
    }
  }
  async function findLinkUser() {
    const value = linkLookup.trim();
    if (!value || busy) return;
    setBusy(true);
    setError('');
    setLinkUser(null);
    try {
      setLinkUser(await workspace.lookupUser(businessId, value.includes('@') ? { email: value } : { phone: value }));
      setUnlink(false);
    } catch (error) {
      setError(failure(error));
    } finally {
      setBusy(false);
    }
  }
  const submit = (
    event: FormEvent<HTMLFormElement>,
    action: (data: FormData) => void,
  ) => {
    event.preventDefault();
    action(new FormData(event.currentTarget));
  };
  const text = (data: FormData, key: string) =>
    String(data.get(key) ?? '').trim();
  function saveBooking(data: FormData, quick: boolean) {
    transaction.current ||= crypto.randomUUID();
    const amount = Number(data.get('amount'));
    const custom = text(data, 'customPrice');
    const bookingDate = quick ? today : text(data, 'date');
    const startTime = quick ? clock() : text(data, 'time');
    void mutate(
      async () => {
        const payload = {
          businessId,
          staffId: text(data, 'staff') || undefined,
          bookingDate,
          startTime,
          channel: text(data, 'channel'),
          guestCustomer: anonymous
            ? { isAnonymous: true }
            : {
                fullName: text(data, 'name') || undefined,
                phone: text(data, 'phone') || undefined,
              },
          customPrice: custom ? Number(custom) : undefined,
          initialPayment:
            quick && amount > 0
              ? {
                  amount,
                  method: text(data, 'method'),
                  receiptReference: text(data, 'reference') || undefined,
                  clientTransactionId: transaction.current,
                }
              : undefined,
        };
        if (quick) {
          await workspace.checkout({ ...payload, serviceIds: basket });
          setBasket([]);
          setPriceOverride('');
        } else {
          await workspace.create({ ...payload, serviceId:text(data,'service'), status:text(data,'status') });
        }
      },
      quick ? 'Sale recorded.' : 'Booking added.',
      quick ? 'Sales & transactions' : undefined,
    );
  }

  const service = services.find((s) => s.id === selected);
  const basketTotal = basket.reduce((sum,id)=>sum+Math.round(Number(services.find(s=>s.id===id)?.price ?? 0)*100),0)/100;
  const successful =
    ledger?.groups.filter((g) => g.status === 'successful') ?? [];
  const total = successful.reduce((sum, g) => sum + g.amount, 0);
  const paidCount = successful.reduce((sum, g) => sum + g.count, 0);
  const resultTotal = ledger?.total ?? 0;
  const cash = active;
  const cashExpenses = cash?.cashExpenses ?? 0;
  const drawer = cash
    ? cash.openingFloat + cash.expectedCashSales - cashExpenses
    : 0;
  const variance =
    counted === '' ? null : Number((Number(counted) - drawer).toFixed(2));
  const filteredBookings = bookings.filter((b) =>
    [customer(b), b.serviceName, b.id].some((v) =>
      v?.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  const buttons = (total: number) => (
    <div className={styles.actions}>
      <button
        className={styles.light}
        disabled={rowPage <= 1}
        onClick={() => setRowPage((p) => p - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={16} />
      </button>
      <span>Page {rowPage}</span>
      <button
        className={styles.light}
        disabled={rowPage * 20 >= total}
        onClick={() => setRowPage((p) => p + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
  const bookingTable = (rows: WorkspaceBooking[]) => (
    <Table
      head={[
        'Booking',
        'Customer / service',
        'Channel',
        'Staff',
        'Status',
        'Payment',
        'Balance',
        '',
      ]}
      rows={rows.map((b) => [
        <>
          <b>{b.id.slice(0, 8).toUpperCase()}</b>
          <small>
            {b.bookingDate} · {b.startTime.slice(0, 5)}
          </small>
        </>,
        <>
          {customer(b)}
          <small>{b.serviceName}</small>
        </>,
        <Pill key="channel" value={b.channel} />,
        b.staffName || 'Unassigned',
        <Pill key="status" value={b.status} />,
        <>
          {b.paymentState ? <Pill value={b.paymentState} /> : '—'}
          <small>Paid {money(b.amountPaid ?? 0)}</small>
        </>,
        money(b.balanceDue ?? 0),
        <div key="actions" className={styles.actions}>
          {b.channel !== 'ibookam' &&
            !['voided', 'cancelled', 'expired'].includes(b.status) && (
              <>
                {b.balanceDue > 0 && allow('canRecordWalkInSales') && (
                  <button
                    className={styles.light}
                    onClick={() => openModal({ type: 'payment', booking: b })}
                  >
                    Record payment
                  </button>
                )}
                {allow('canIssueRefundsOrVoids') && (
                  <button
                    className={styles.light}
                    onClick={() => openModal({ type: 'void', booking: b })}
                  >
                    Void
                  </button>
                )}
              </>
            )}
        </div>,
      ])}
    />
  );
  const saleTable = (rows: Sale[]) => (
    <Table
      head={[
        'Sale',
        'Customer / service',
        'Channel',
        'Payment method',
        'Payment status',
        'Amount',
        '',
      ]}
      rows={rows.map((s) => [
        <>
          <b>{s.id.slice(0, 8).toUpperCase()}</b>
          <small>
            {new Date(s.createdAt).toLocaleString('en-NG', {
              timeZone: 'Africa/Lagos',
            })}
          </small>
        </>,
        <div key="person" className={styles.person}>
          <span>{s.customer.slice(0, 2).toUpperCase()}</span>
          <div>
            {s.customer}
            <small>{s.service}</small>
          </div>
        </div>,
        <Pill key="channel" value={s.channel} />,
        methodLabel(s.method),
        <Pill key="status" value={s.status} />,
        money(s.amount, s.currency),
        <div key="actions" className={styles.actions}>
          <button
            className={styles.light}
            onClick={() => openModal({ type: 'receipt', sale: s })}
          >
            Receipt
          </button>
          {s.channel !== 'ibookam' &&
            s.purpose === 'booking' &&
            s.status === 'successful' &&
            allow('canIssueRefundsOrVoids') && (
              <button
                className={styles.light}
                onClick={() => openModal({ type: 'void', sale: s })}
              >
                Refund / void
              </button>
            )}
        </div>,
      ])}
    />
  );
  const limitReached = wallet?.isCommissionLimitReached === true;
  const paymentMethods = limitReached
    ? Object.fromEntries(
        Object.entries(methods).filter(
          ([m]) => m !== 'cash' && m !== 'external_pos',
        ),
      )
    : methods;
  const payments = (balance?: number, fixed = false) => (
    <>
      {limitReached && (
        <p className={styles.error} role="alert">
          Commission credit limit reached. Cash and external POS payments are
          blocked until platform commission is settled.{' '}
          {!member && (
            <button
              type="button"
              className={styles.light}
              onClick={() => {
                setModal(undefined);
                go('Staff & commissions');
              }}
            >
              Settle commission
            </button>
          )}
        </p>
      )}
      <Field label="Amount (NGN)">
        <input
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          {...(fixed ? {value: balance, readOnly: true} : {defaultValue: balance ?? service?.price})}
          key={selected}
          required
        />
      </Field>
      <Field label="Payment method">
        <select name="method" key={String(limitReached)}>
          <Options values={paymentMethods} />
        </select>
      </Field>
      <Field label="Receipt reference">
        <input name="reference" maxLength={120} />
      </Field>
    </>
  );
  const guest = () => (
    <>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
        />{' '}
        Anonymous walk-in
      </label>
      {!anonymous && (
        <>
          <Field label="Customer name">
            <input name="name" maxLength={255} />
          </Field>
          <Field label="Phone">
            <input name="phone" type="tel" maxLength={40} />
          </Field>
        </>
      )}
    </>
  );
  const saleFields = () => (
    <>
      {guest()}
      <Field label="Assigned staff">
        <select name="staff" defaultValue={member?.id || ''}>
          <option value="">Auto assign</option>
          {staff
            .filter((s) => !service || s.serviceIds?.includes(service.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Channel">
        <select name="channel">
          <Options
            values={Object.fromEntries(
              Object.entries(channels).filter(([c]) => c !== 'ibookam'),
            )}
          />
        </select>
      </Field>
    </>
  );
  const chart = () => {
    const buckets = Array.from({ length: 12 }, () => [0, 0]);
    for (const row of ledger?.activity ?? []) {
      buckets[Math.floor(row.hour / 2)][row.channel === 'ibookam' ? 0 : 1] +=
        row.amount;
    }
    const max = Math.max(1, ...buckets.flat());
    return (
      <>
        <div
          className={styles.chart}
          aria-label="Collected sales by two-hour interval"
        >
          {buckets.map(([online, local], i) => (
            <div
              className={styles.barGroup}
              key={i}
              title={
                String(i * 2).padStart(2, '0') +
                ':00 · ' +
                money(online + local)
              }
            >
              <i style={{ height: (online / max) * 100 + '%' }} />
              <i style={{ height: (local / max) * 100 + '%' }} />
            </div>
          ))}
        </div>
        <div className={styles.chartLabels}>
          {['12 am', '4 am', '8 am', '12 pm', '4 pm', '8 pm'].map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
      </>
    );
  };
  const kind = page === 'Inventory' ? 'inventory' : 'expenses';
  const title =
    page === 'Overview'
      ? `Good ${Number(clock().slice(0, 2)) < 12 ? 'morning' : Number(clock().slice(0, 2)) < 18 ? 'afternoon' : 'evening'}, ${user?.firstName || member?.name || 'there'}`
      : page === 'Bookings'
        ? 'Manual bookings'
        : page;
  const headings: Record<Page, [string, string]> = {
    Overview: [
      new Intl.DateTimeFormat('en-NG', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Africa/Lagos',
      }).format(new Date()),
      `Here’s what’s happening at ${businessName} today.`,
    ],
    Appointments: ['Schedule', 'Manage your calendar and service schedule.'],
    'Sales & transactions': [
      'Finance',
      'Online bookings, in-person sales and external POS records.',
    ],
    'Quick sale': [
      'Point of sale',
      'Record a walk-in sale or an external POS payment.',
    ],
    Bookings: [
      'Booking desk',
      'Capture appointments from WhatsApp, phone, Instagram and walk-ins.',
    ],
    'Cash reconciliation': [
      'Cash control',
      'Compare expected cash in the drawer with the amount counted.',
    ],
    Expenses: ['Costs & spending', 'Track operating costs.'],
    'Staff & commissions': [
      'Your team',
      'Manage team access and platform commission.',
    ],
    Inventory: ['Products', 'Track retail stock and unit prices.'],
    Reports: [
      'Business insights',
      'Review collected sales and operating costs.',
    ],
    'Branches & roles': [
      'Access control',
      'Manage workspace access for your team.',
    ],
    Settings: [
      'Preferences',
      'Manage your business profile, hours and account settings.',
    ],
  };
  function exportReport() {
    const values = [
      ['Channel', 'Status', 'Transactions', 'Amount (NGN)'],
      ...(ledger?.groups ?? []).map((g) => [
        label(g.channel),
        label(g.status),
        g.count,
        g.amount,
      ]),
    ];
    downloadCsv(values, `sales-summary-${from}-${to}.csv`);
  }

  function downloadCsv(values: (string | number | null)[][], filename: string) {
    const escape = (value: string | number | null) => {
      const text = String(value ?? '');
      const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const url = URL.createObjectURL(new Blob(
      [values.map(row => row.map(escape).join(',')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' },
    ));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportTransactions() {
    setExporting(true);
    setError('');
    try {
      const params = { from, to, limit: 100, ...(channel && { channel }),
        ...(method && { method }), ...(status && { status }), ...(salesSearch && { search: salesSearch }) };
      const first = await workspace.sales(businessId, { ...params, page: 1 });
      const rows = [...first.data];
      for (let page = 2; page <= Math.ceil(first.total / params.limit); page++) {
        const result = await workspace.sales(businessId, { ...params, page });
        rows.push(...result.data);
      }
      downloadCsv([
        ['Date (UTC)', 'Sale ID', 'Customer', 'Service', 'Channel', 'Payment method', 'Status', 'Amount', 'Currency', 'Receipt reference'],
        ...rows.map(s => [s.createdAt, s.id, s.customer, s.service, label(s.channel), methodLabel(s.method), label(s.status), s.amount, s.currency, s.receiptReference]),
      ], `transactions-${from}-${to}.csv`);
    } catch (error) {
      setError(failure(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar} ${menu ? styles.expanded : ''}`}>
        <Link href="/" className={styles.brand}>
          iBookam<b>.</b>
          <small>BUSINESS</small>
        </Link>
        {sections.map(([name, Icon], i) => (
          <div key={name}>
            {(i === 0 ||
              name === 'Expenses' ||
              name === 'Branches & roles') && (
              <div className={styles.group}>
                {i === 0
                  ? 'Workspace'
                  : name === 'Expenses'
                    ? 'Business'
                    : 'Admin'}
              </div>
            )}
            <button
              aria-current={page === name ? 'page' : undefined}
              className={styles.nav}
              onClick={() => go(name)}
            >
              <Icon size={17} />
              {name}
            </button>
          </div>
        ))}
        <div className={styles.branch}>
          {branches.length > 1 ? (
            <Field label="Business">
              <select
                value={businessId}
                onChange={(e) => onBranchChange(e.target.value)}
              >
                <Options
                  values={Object.fromEntries(
                    branches.map((b) => [b.id, b.businessName]),
                  )}
                />
              </select>
            </Field>
          ) : (
            <b>{businessName}</b>
          )}
          <small>
            {member ? label(member.staffRoleType) : 'Business workspace'}
          </small>
        </div>
      </aside>
      <div className={styles.main} ref={viewport}>
        <header className={styles.top}>
          <div className={styles.actions}>
            <button
              className={`${styles.light} ${styles.menu}`}
              onClick={() => setMenu((v) => !v)}
              aria-label="Toggle workspace navigation"
              aria-expanded={menu}
            >
              <Menu size={18} />
            </button>
            <span>
              iBookam Business <span aria-hidden="true">›</span> <b>{page}</b>
            </span>
          </div>
          <div className={styles.actions}>
            <span className={styles.role}>
              {member ? 'Staff view' : 'Owner view'}
            </span>
            <details className={styles.account}>
              <summary aria-label="Account menu">
                {(user?.firstName || member?.name || 'B').charAt(0)}
              </summary>
              <div>
                <Link href="/">Customer site</Link>
                <Link href="/dashboard/notifications">Notifications</Link>
                <button disabled={isLoggingOut} onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>
        <main className={styles.content}>
          <div className={styles.pageHead}>
            <div>
              <div className={styles.eyebrow}>{headings[page][0]}</div>
              <h1>{title}</h1>
              <p>{headings[page][1]}</p>
            </div>
            {(page === 'Overview' || page === 'Sales & transactions') &&
              allow('canRecordWalkInSales') && (
                <button
                  className={styles.primary}
                  onClick={() => go('Quick sale')}
                >
                  <Plus size={16} /> <span className="whitespace-nowrap">New sale</span>
                </button>
              )}
            {['Appointments', 'Bookings'].includes(page) &&
              allow('canCreateManualBookings') && (
                <button
                  className={styles.primary}
                  onClick={() => {
                    setSelected('');
                    openModal({ type: 'booking' });
                  }}
                >
                  <Plus size={16} /> Add booking
                </button>
              )}
            {['Expenses', 'Inventory'].includes(page) && (
              <button
                className={styles.primary}
                onClick={() => openModal({ type: 'entry' })}
              >
                <Plus size={16} />
                {page === 'Expenses' ? 'Add expense' : 'Add product'}
              </button>
            )}
            {page === 'Reports' && (
              <button
                className={styles.primary}
                disabled={!ledger || loading}
                onClick={exportReport}
              >
                Export sales
              </button>
            )}
          </div>
          {error && !modal && (
            <div className={styles.error} role="alert">
              {error}{' '}
              <button
                className={styles.light}
                onClick={() => {
                  setError('');
                  void load();
                }}
              >
                Retry
              </button>
            </div>
          )}
          {notice && (
            <p className={styles.notice} role="status">
              {notice}
            </p>
          )}
          {loading && (
            <p className={styles.loading} role="status">
              Loading {page.toLowerCase()}…
            </p>
          )}
          {page === 'Overview' && (
            <>
              <Stats
                items={[
                  [
                    member ? 'My sales today' : 'Revenue today',
                    money(total),
                    'Collected payments',
                  ],
                  ['Appointments', bookingTotal, 'Today'],
                  [
                    'Avg. ticket',
                    money(paidCount ? total / paidCount : 0),
                    'Per collected payment',
                  ],
                  ['Transactions', resultTotal, 'All payment statuses'],
                ]}
              />
              <div className={styles.grid}>
                <Panel
                  title={member ? 'My sales today' : 'Revenue overview'}
                  action={<small>Today</small>}
                >
                  {chart()}
                </Panel>
                <Panel
                  title="Sales by channel"
                  action={<small>Collected today</small>}
                >
                  {Object.entries(channels).map(([key, name]) => {
                    const amount = successful
                      .filter((g) => g.channel === key)
                      .reduce((n, g) => n + g.amount, 0);
                    return (
                      <div className={styles.channel} key={key}>
                        <span>{key === 'ibookam' ? 'Online bookings' : name}</span>
                        <b title={money(amount)}>{total > 0 ? Math.round(amount / total * 100) : 0}%</b>
                        <progress aria-label={name + ' share of collected sales'} value={Math.max(0, amount)} max={total || 1} />
                      </div>
                    );
                  })}
                </Panel>
              </div>
              {member && myCommission && (
                <Panel title="My commission" action={<small>This month</small>}>
                  <Stats
                    items={[
                      ['Net sales', money(myCommission.sales), 'Collected this month'],
                      ['Commission rate', myCommission.commissionRate + '%', 'Set by the owner'],
                      ['Estimated commission', money(myCommission.estimatedCommission), 'Before settlement'],
                      ['Monthly salary', money(myCommission.monthlySalary), 'Fixed pay'],
                    ]}
                  />
                </Panel>
              )}
              <Panel
                title="Recent transactions"
                action={
                  <button
                    className={styles.soft}
                    onClick={() => go('Sales & transactions')}
                  >
                    View all <ChevronRight size={14} />
                  </button>
                }
              >
                {saleTable((ledger?.data ?? []).slice(0, 5))}
              </Panel>
            </>
          )}
          {(page === 'Sales & transactions' || page === 'Reports') && (
            <>
              <div className={styles.toolbar}>
                {page === 'Sales & transactions' && (
                  <form className={styles.search} onSubmit={e => {
                    e.preventDefault();
                    setSalesSearch(String(new FormData(e.currentTarget).get('search') ?? '').trim());
                    setRowPage(1);
                  }}>
                    <Field label="Search transactions">
                      <input name="search" type="search" maxLength={120} placeholder="Customer, service or receipt" />
                    </Field>
                    <button className={styles.light} type="submit">Search</button>
                  </form>
                )}
                <Field label="From">
                  <input
                    type="date"
                    value={from}
                    max={to}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      setRowPage(1);
                    }}
                  />
                </Field>
                <Field label="To">
                  <input
                    type="date"
                    value={to}
                    min={from}
                    onChange={(e) => {
                      setTo(e.target.value);
                      setRowPage(1);
                    }}
                  />
                </Field>
                <Field label="Channel">
                  <select
                    value={channel}
                    onChange={(e) => {
                      setChannel(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All channels</option>
                    <Options values={channels} />
                  </select>
                </Field>
                <Field label="Method">
                  <select
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All methods</option>
                    <Options values={methods} />
                  </select>
                </Field>
                <Field label="Payment status">
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All statuses</option>
                    <Options
                      values={{
                        successful: 'Paid',
                        pending: 'Pending',
                        failed: 'Failed',
                        voided: 'Voided',
                        refunded: 'Refunded',
                      }}
                    />
                  </select>
                </Field>
              </div>
              <Stats
                items={[
                  ['Collected', money(total), 'Successful payments'],
                  [page === 'Reports' ? 'Transactions' : 'Gross recorded', page === 'Reports'
                    ? resultTotal
                    : money((ledger?.groups ?? []).filter(g => ['successful', 'refunded', 'pending'].includes(g.status)).reduce((n, g) => n + g.grossAmount, 0)),
                    page === 'Reports' ? 'In selected period' : 'Before refunds'],
                  [
                    page === 'Reports' ? 'Operating expenses' : 'Pending',
                    money(
                      page === 'Reports'
                        ? entries
                            .filter(
                              (e) => e.entryDate >= from && e.entryDate <= to,
                            )
                            .reduce((n, e) => n + e.amount, 0)
                        : (ledger?.groups ?? [])
                            .filter((g) => g.status === 'pending')
                            .reduce((n, g) => n + g.amount, 0),
                    ),
                    'In selected period',
                  ],
                  ...(page === 'Sales & transactions' ? [[
                    'Refunded', money((ledger?.groups ?? []).reduce((n, g) => n + (g.refundedAmount ?? 0), 0)), 'In selected period',
                  ] as [string, string, string]] : []),
                ]}
              />
              <Panel
                title={page === 'Reports' ? 'Sales report' : 'Transactions'}
                action={page === 'Sales & transactions' && <button className={styles.light} disabled={loading || exporting || !resultTotal} onClick={() => void exportTransactions()}>
                  <Download size={16} /> {exporting ? 'Exporting...' : 'Export'}
                </button>}
              >
                {saleTable(ledger?.data ?? [])}
                {buttons(resultTotal)}
              </Panel>
              {page === 'Sales & transactions' && (
                <Panel title="Refund & void audit history" action={<small>{from} – {to}</small>}>
                  <Table
                    head={['Date', 'Booking', 'Action', 'Reason', 'Amount', 'Recorded by']}
                    rows={audit.map((event) => [
                      event.createdAt ? new Date(event.createdAt).toLocaleString('en-NG') : '—',
                      event.bookingId.slice(0, 8),
                      <Pill key="action" value={event.type === 'void' ? 'voided' : 'refunded'} />,
                      event.reason || '—',
                      money(event.amount ?? 0),
                      event.actorName || '—',
                    ])}
                    empty="No voids or refunds in this period."
                  />
                </Panel>
              )}
            </>
          )}
          {page === 'Quick sale' && (
            <div className={styles.grid}>
              <Panel
                title="Choose a service"
                action={<small>{businessName}</small>}
              >
                <div className={styles.services}>
                  {services.map((s) => (
                    <div className={styles.service} key={s.id}>
                      <h3>{s.name}</h3>
                      <small>{s.duration} min</small>
                      <b>{money(s.price)}</b>
                      <button
                        type="button"
                        className={styles.soft}
                        disabled={busy || basket.length >= 12}
                        onClick={() => {
                          setBasket(items=>[...items,s.id]);
                          setPriceOverride('');
                          transaction.current = null;
                        }}
                      >
                        + Add
                      </button>
                    </div>
                  ))}
                </div>
                {!services.length && !loading && (
                  <Link href="/dashboard/services">Add a service</Link>
                )}
              </Panel>
              <Panel title="Sale details">
                <form
                  className={styles.form}
                  onSubmit={(e) => submit(e, (data) => saveBooking(data, true))}
                >
                  {basket.length === 0 && <p>Select a service</p>}
                  {basket.map((id,index)=>{
                    const item=services.find(s=>s.id===id);
                    return <div key={index} className={styles.actions}><span>{item?.name} · {money(Number(item?.price??0))}</span><button type="button" className={styles.light} disabled={busy} aria-label={'Remove ' + item?.name} onClick={()=>{setBasket(items=>items.filter((_,i)=>i!==index));setPriceOverride('');transaction.current=null;}}><X size={15}/></button></div>;
                  })}
                  {saleFields()}
                  {payments(priceOverride === '' ? basketTotal : Number(priceOverride), true)}
                  {basket.length === 1 && allow('canOverridePrices') && (
                    <Field label="Override service price (NGN)">
                      <input
                        name="customPrice"
                        type="number"
                        min="0"
                        step="0.01"
                        value={priceOverride}
                        onChange={e=>{setPriceOverride(e.target.value);transaction.current=null;}}
                        placeholder={String(basketTotal)}
                      />
                    </Field>
                  )}
                  <button
                    className={styles.primary}
                    disabled={busy || !basket.length}
                  >
                    Complete sale
                  </button>
                </form>
              </Panel>
            </div>
          )}
          {page === 'Appointments' && (
            <Panel
              title="Appointments calendar"
              action={
                <div className={styles.actions}>
                  <button
                    className={styles.light}
                    onClick={() => setDate((v) => shift(v, -7))}
                    aria-label="Previous week"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    className={styles.light}
                    onClick={() => setDate(today)}
                  >
                    Today
                  </button>
                  <button
                    className={styles.light}
                    onClick={() => setDate((v) => shift(v, 7))}
                    aria-label="Next week"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              }
            >
              <div className={styles.calendar}>
                {Array.from({ length: 7 }, (_, i) => shift(date, i)).map(
                  (d) => (
                    <div key={d} data-today={d === today}>
                      <b>
                        {new Date(d + 'T12:00:00Z').toLocaleDateString(
                          'en-NG',
                          { weekday: 'short', day: 'numeric', month: 'short' },
                        )}
                      </b>
                      {bookings
                        .filter((b) => b.bookingDate === d)
                        .map((b) => (
                          <p key={b.id}>
                            {b.startTime.slice(0, 5)} · {customer(b)}
                            <small>{b.serviceName}</small>
                          </p>
                        ))}
                    </div>
                  ),
                )}
              </div>
              {bookingTable(bookings)}
            </Panel>
          )}
          {page === 'Bookings' && (
            <>
            <Stats
              items={[
                ['Awaiting confirmation', metrics?.pendingConfirmation ?? 0, 'Pending bookings'],
                ['Confirmed today', metrics?.todaysConfirmed ?? 0, 'Today'],
                ['Walk-ins', metrics?.walkInsToday ?? 0, 'Manual bookings today'],
                ['No-show rate', (metrics?.noShowRate ?? 0) + '%', 'Today, start time passed'],
              ]}
            />
            <Panel
              title="Bookings"
              action={<small>{bookingTotal} bookings</small>}
            >
              <div className={styles.toolbar}>
                <Field label="Search this page">
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Customer or service"
                  />
                </Field>
                <Field label="Channel">
                  <select
                    value={channel}
                    onChange={(e) => {
                      setChannel(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All channels</option>
                    <Options values={channels} />
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All statuses</option>
                    <Options
                      values={{
                        confirmed: 'Confirmed',
                        in_progress: 'In progress',
                        completed: 'Completed',
                        pending_payment: 'Pending payment',
                        voided: 'Voided',
                        cancelled: 'Cancelled',
                      }}
                    />
                  </select>
                </Field>
                <Field label="Payment state">
                  <select
                    value={paymentState}
                    onChange={(e) => {
                      setPaymentState(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All payment states</option>
                    <Options
                      values={{
                        unpaid: 'Unpaid',
                        partially_paid: 'Partially paid',
                        paid: 'Paid',
                        refunded: 'Refunded',
                        voided: 'Voided',
                      }}
                    />
                  </select>
                </Field>
                <Field label="Payment method">
                  <select
                    value={method}
                    onChange={(e) => {
                      setMethod(e.target.value);
                      setRowPage(1);
                    }}
                  >
                    <option value="">All methods</option>
                    <Options values={methods} />
                  </select>
                </Field>
                {(!member || allow('canViewAllBusinessSales')) && (
                  <Field label="Staff">
                    <select
                      value={staffFilter}
                      onChange={(e) => {
                        setStaffFilter(e.target.value);
                        setRowPage(1);
                      }}
                    >
                      <option value="">All staff</option>
                      <Options
                        values={Object.fromEntries(
                          staff.map((s) => [s.id, s.name]),
                        )}
                      />
                    </select>
                  </Field>
                )}
              </div>
              {bookingTable(filteredBookings)}
              {buttons(bookingTotal)}
            </Panel>
            </>
          )}
          {page === 'Cash reconciliation' && (
            <>
              <Stats
                items={[
                  [
                    'Opening float',
                    money(cash?.openingFloat ?? 0),
                    'Entered at shift start',
                  ],
                  [
                    'Cash sales',
                    money(cash?.expectedCashSales ?? 0),
                    'Successful cash payments',
                  ],
                  ['Cash expenses', money(cashExpenses), 'Current shift'],
                  ['Expected drawer', money(drawer), 'Current shift'],
                ]}
              />
              <Panel title={cash ? 'Close cash session' : 'Open cash session'}>
                {cash ? (
                  <form
                    key="close"
                    className={styles.form}
                    onSubmit={(e) =>
                      submit(
                        e,
                        (d) =>
                          void mutate(
                            () =>
                              workspace.close(businessId, cash.id, {
                                countedCash: Number(counted),
                                varianceNote: text(d, 'note') || undefined,
                              }),
                            'Cash session closed.',
                          ),
                      )
                    }
                  >
                    <Field label="Counted cash">
                      <input
                        required
                        type="number"
                        min="0"
                        step=".01"
                        value={counted}
                        onChange={(e) => setCounted(e.target.value)}
                      />
                    </Field>
                    <Field label="Variance note">
                      <input
                        name="note"
                        required={variance !== null && variance !== 0}
                      />
                    </Field>
                    <p>Variance: {variance === null ? '—' : money(variance)}</p>
                    <button className={styles.primary} disabled={busy}>
                      Close cash session
                    </button>
                  </form>
                ) : (
                  <form
                    key="open"
                    className={styles.form}
                    onSubmit={(e) =>
                      submit(
                        e,
                        (d) =>
                          void mutate(
                            () =>
                              workspace.open(
                                businessId,
                                Number(d.get('float')),
                              ),
                            'Cash session opened.',
                          ),
                      )
                    }
                  >
                    <Field label="Opening float">
                      <input
                        name="float"
                        type="number"
                        min="0"
                        step=".01"
                        required
                        defaultValue={0}
                      />
                    </Field>
                    <button
                      className={styles.primary}
                      disabled={busy || loading}
                    >
                      Open cash session
                    </button>
                  </form>
                )}
              </Panel>
              {cash && (
                <Panel title="Record cash expense" action={<small>Paid from the open drawer</small>}>
                  <form
                    className={styles.form}
                    onSubmit={(e) => {
                      const form = e.currentTarget;
                      submit(e, (d) =>
                        void mutate(async () => {
                          await workspace.cashExpense(businessId, Number(d.get('amount')), text(d, 'note') || undefined);
                          form.reset();
                        }, 'Cash expense recorded.'),
                      );
                    }}
                  >
                    <Field label="Amount (NGN)">
                      <input name="amount" type="number" min=".01" step=".01" required />
                    </Field>
                    <Field label="Note">
                      <input name="note" maxLength={240} placeholder="e.g. Bought bottled water" />
                    </Field>
                    <button className={styles.primary} disabled={busy}>
                      Record expense
                    </button>
                  </form>
                </Panel>
              )}
              {!member && (
                <Panel title="Shift history">
                  <Table
                    head={[
                      'Opened',
                      'Status',
                      'Expected',
                      'Counted',
                      'Variance',
                      'Note',
                    ]}
                    rows={history.map((h) => [
                      new Date(h.openedAt).toLocaleString(),
                      <Pill key="status" value={h.status} />,
                      money(h.expectedDrawerBalance),
                      h.countedCash === null ? '—' : money(h.countedCash),
                      h.variance === null ? '—' : money(h.variance),
                      h.varianceNote || '—',
                    ])}
                  />
                  {buttons(historyTotal)}
                </Panel>
              )}
            </>
          )}
          {['Expenses', 'Inventory'].includes(page) && (
            <Panel title={page}>
              <Table
                head={[
                  'Name',
                  'Category',
                  kind === 'inventory' ? 'Stock on hand' : 'Date',
                  kind === 'inventory' ? 'Unit price' : 'Amount',
                  '',
                ]}
                rows={entries.map((entry) => [
                  entry.name,
                  entry.category,
                  kind === 'inventory' ? entry.quantity : entry.entryDate,
                  money(entry.amount),
                  <button key="edit"
                    className={styles.light}
                    onClick={() => openModal({ type: 'entry', entry })}
                  >
                    Edit
                  </button>,
                ])}
              />
            </Panel>
          )}
          {['Staff & commissions', 'Branches & roles'].includes(page) && (
            <>
              {page === 'Branches & roles' && <Panel title="Branches" action={<button className={styles.primary} onClick={()=>openModal({type:'branch'})}><Plus size={16}/> Add branch</button>}>
                <Table head={['Business','Status','']} rows={(user?.businesses ?? branches).map(branch=>[branch.businessName,<Pill key="status" value={'status' in branch ? String(branch.status).toLowerCase() : 'approved'}/>,branches.some(b=>b.id===branch.id)?<button className={styles.light} onClick={()=>onBranchChange(branch.id)}>Switch</button>:'Pending approval'])}/>
              </Panel>}
              {page === 'Staff & commissions' && (
                <>
                  <Stats
                    items={[
                      ['Team members', staff.length, 'Staff profiles'],
                      [
                        'Commission owed',
                        money(wallet?.commissionOwed ?? 0),
                        'Platform commission',
                      ],
                      [
                        'Wallet balance',
                        money(wallet?.availableBalance ?? 0),
                        'Available',
                      ],
                      [
                        'Credit limit',
                        money(wallet?.commissionCreditLimit ?? 0),
                        `${money(wallet?.remainingCommissionCredit ?? 0)} remaining`,
                      ],
                    ]}
                  />
                  {limitReached && (
                    <p className={styles.error} role="alert">
                      Commission credit limit reached. Cash and external POS
                      sales are blocked until commission is settled.
                    </p>
                  )}
                  <div className={styles.toolbar}>
                    {(wallet?.commissionOwed ?? 0) > 0 && (
                      <button
                        className={styles.primary}
                        onClick={() => openModal({ type: 'settle' })}
                      >
                        Settle commission
                      </button>
                    )}
                    <Link className={styles.light} href="/dashboard/staffs">
                      Manage staff profiles
                    </Link>
                  </div>
                  <Panel title="Staff compensation" action={<Field label="Month"><input type="month" value={compMonth} onChange={e=>e.target.value && setCompMonth(e.target.value)}/></Field>}>
                    <Table head={['Staff member','Commission rate','Monthly salary','Net sales','Estimated commission','']} rows={compensation.map(row=>[row.name,row.commissionRate+'%',money(row.monthlySalary),money(row.sales),money(row.estimatedCommission),<button key="edit" className={styles.light} onClick={()=>openModal({type:'compensation',compensation:row})}>Edit compensation</button>])}/>
                  </Panel>
                </>
              )}
              <Panel
                title={
                  page === 'Branches & roles' ? businessName : 'Staff access'
                }
              >
                <Table
                  head={['Staff member', 'Role', 'Access', 'Account', '']}
                  rows={staff.map((s) => [
                    s.name,
                    label(s.staffRoleType),
                    s.isActive ? 'Active' : 'Inactive',
                    s.userId ? 'Linked' : s.pendingInvite ? 'Invited' : 'Unlinked',
                    <button key="edit"
                      className={styles.light}
                      onClick={() => openModal({ type: 'staff', staff: s })}
                    >
                      Edit access
                    </button>,
                  ])}
                />
              </Panel>
            </>
          )}
          {page === 'Settings' && (
            <Panel title="Business settings">
              <div className={styles.toolbar}>
                {[
                  ['Business profile', 'business'],
                  ['Service catalogue', 'services'],
                  ['Working hours', 'working-hours'],
                  ['Account settings', 'settings'],
                  ['Support', 'contact-support'],
                ].map(([name, path]) => (
                  <Link
                    key={path}
                    className={styles.light}
                    href={'/dashboard/' + path}
                  >
                    {name}
                  </Link>
                ))}
              </div>
            </Panel>
          )}
        </main>
      </div>
      <dialog
        ref={dialog}
        className={styles.dialog}
        onClose={() => setModal(undefined)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {modal && (
          <>
            <div className={styles.panelHead}>
              <h2>
                {
                  {
                    booking: 'Add manual booking',
                    payment: 'Record physical payment',
                    void: 'Refund or void sale',
                    branch: 'Add branch',
                    compensation: 'Edit compensation',
                    receipt: 'Receipt',
                    staff: 'Edit staff access',
                    settle: 'Settle commission',
                    entry: kind === 'inventory' ? 'Product' : 'Expense',
                  }[modal.type]
                }
              </h2>
              <button
                className={styles.light}
                type="button"
                onClick={() => setModal(undefined)}
                disabled={busy}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            {modal.type === 'booking' && (
              <form
                className={styles.form}
                onSubmit={(e) => submit(e, (d) => saveBooking(d, false))}
              >
                <Field label="Service">
                  <select
                    required
                    name="service"
                    value={selected}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    <option value="">Select a service</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {money(s.price)}
                      </option>
                    ))}
                  </select>
                </Field>
                {saleFields()}
                <Field label="Date">
                  <input
                    name="date"
                    type="date"
                    min={today}
                    defaultValue={today}
                    required
                  />
                </Field>
                <Field label="Time">
                  <input name="time" type="time" required />
                </Field>
                <Field label="Status">
                  <select name="status">
                    <Options
                      values={{
                        confirmed: 'Confirmed',
                        in_progress: 'In progress',
                        completed: 'Completed',
                      }}
                    />
                  </select>
                </Field>
                {allow('canOverridePrices') && (
                  <Field label="Override price">
                    <input
                      name="customPrice"
                      type="number"
                      min="0"
                      step=".01"
                    />
                  </Field>
                )}
                <button className={styles.primary} disabled={busy}>
                  Save booking
                </button>
              </form>
            )}
            {modal.type === 'payment' && (
              <form
                className={styles.form}
                onSubmit={(e) =>
                  submit(e, (d) => {
                    transaction.current ||= crypto.randomUUID();
                    void mutate(
                      () =>
                        workspace.payment(modal.booking!.id, {
                          amount: Number(d.get('amount')),
                          method: text(d, 'method'),
                          receiptReference: text(d, 'reference') || undefined,
                          clientTransactionId: transaction.current,
                        }),
                      'Payment recorded.',
                    );
                  })
                }
              >
                {payments(modal.booking?.balanceDue)}
                <button className={styles.primary} disabled={busy}>
                  Record payment
                </button>
              </form>
            )}
            {modal.type === 'branch' && <form className={styles.form} onSubmit={e=>submit(e,d=>void mutate(async()=>{
              await workspace.createBranch(businessId,{name:text(d,'name'),city:text(d,'city'),address:text(d,'address')});
              const businesses=await businessService.getMyBusinesses();
              useAuthStore.getState().updateUser({businesses});
            },'Branch created and pending approval.'))}>
              <Field label="Branch name"><input name="name" required maxLength={255}/></Field>
              <Field label="City"><input name="city" required maxLength={100}/></Field>
              <Field label="Street address"><input name="address" required maxLength={300}/></Field>
              <button className={styles.primary} disabled={busy}>Create branch</button>
            </form>}
            {modal.compensation && <form className={styles.form} onSubmit={e=>submit(e,d=>void mutate(()=>workspace.saveCompensation(businessId,modal.compensation!.id,{commissionRate:Number(d.get('rate')),monthlySalary:Number(d.get('salary'))}),'Compensation saved.'))}>
              <Field label="Commission rate (%)"><input name="rate" type="number" step=".01" min="0" max="100" required defaultValue={modal.compensation.commissionRate}/></Field>
              <Field label="Monthly salary (NGN)"><input name="salary" type="number" step=".01" min="0" required defaultValue={modal.compensation.monthlySalary}/></Field>
              <button className={styles.primary} disabled={busy}>Save compensation</button>
            </form>}
            {modal.type === 'void' && (
              <form
                className={styles.form}
                onSubmit={(e) =>
                  submit(e, (d) => {
                    const reason = text(d, 'reason');
                    const sale = modal.sale;
                    if (sale && text(d, 'action') === 'refund') {
                      transaction.current ||= crypto.randomUUID();
                      const refundId = transaction.current;
                      void mutate(
                        () => workspace.refund(sale.bookingId, sale.id, reason, Number(d.get('refundAmount')), refundId),
                        'External refund recorded.',
                      );
                    } else {
                      void mutate(
                        () =>
                          workspace.void(
                            modal.booking?.id || sale!.bookingId,
                            reason,
                          ),
                        'Booking and payment records voided.',
                      );
                    }
                  })
                }
              >
                <p>
                  Issue any refund through the original payment method first.
                  This form updates your records.
                </p>
                {modal.sale && (
                  <Field label="Action">
                    <select name="action" value={adjustment} onChange={e=>setAdjustment(e.target.value)}>
                      <option value="refund">
                        Record external refund
                      </option>
                      <option value="void">
                        Void booking and linked payments
                      </option>
                    </select>
                  </Field>
                )}
                {modal.sale && adjustment === 'refund' && <Field label="Refund amount (NGN)"><input name="refundAmount" type="number" min=".01" step=".01" max={Number((modal.sale.amount-(modal.sale.refundAmount??0)).toFixed(2))} defaultValue={Number((modal.sale.amount-(modal.sale.refundAmount??0)).toFixed(2))} required/></Field>}
                <Field label="Reason">
                  <input name="reason" minLength={3} maxLength={500} required />
                </Field>
                <button className={styles.primary} disabled={busy}>
                  Save adjustment
                </button>
              </form>
            )}
            {modal.sale && modal.type === 'receipt' && (
              <div className={styles.receipt}>
                <h3>{businessName}</h3>
                <p>
                  {modal.sale.customer} · {modal.sale.service}
                </p>
                <strong>{money(modal.sale.amount, modal.sale.currency)}</strong>
                <p>
                  {methodLabel(modal.sale.method)} · {label(modal.sale.status)}
                </p>
                {Boolean(modal.sale.refundAmount) && <p>Refunded: {money(modal.sale.refundAmount ?? 0, modal.sale.currency)}</p>}
                {modal.sale.refundAdjustments?.map((refund,index)=><p key={refund.id ?? index}>{money(refund.amount, modal.sale!.currency)} · {refund.reason} · {new Date(refund.at).toLocaleDateString('en-NG')}</p>)}
                <p>{modal.sale.receiptReference || modal.sale.id}</p>
                <button className={styles.light} onClick={() => window.print()}>
                  <Printer size={16} /> Print receipt
                </button>
              </div>
            )}
            {modal.type === 'settle' && (
              <form
                className={styles.form}
                onSubmit={(e) =>
                  submit(
                    e,
                    (d) =>
                      void mutate(
                        () =>
                          workspace.settle(
                            businessId,
                            text(d, 'amount')
                              ? Number(d.get('amount'))
                              : undefined,
                          ),
                        'Commission settled.',
                      ),
                  )
                }
              >
                <Field label="Amount (leave blank to settle up to the available balance)">
                  <input name="amount" type="number" min=".01" step=".01" />
                </Field>
                <button className={styles.primary} disabled={busy}>
                  Settle from wallet
                </button>
              </form>
            )}
            {modal.staff && (
              <form
                className={styles.form}
                onSubmit={(e) =>
                  submit(
                    e,
                    (d) =>
                      void mutate(
                        () =>
                          workspace.updateStaff(businessId, modal.staff!.id, {
                            userId: text(d, 'userId') || null,
                            staffRoleType: text(d, 'role'),
                            isActive: d.has('active'),
                            permissions: Object.fromEntries(
                              Object.keys(permissionLabels).map((p) => [
                                p,
                                d.has(p),
                              ]),
                            ),
                          }),
                        'Staff access updated.',
                      ),
                  )
                }
              >
                <input
                  type="hidden"
                  name="userId"
                  value={linkUser?.id ?? (unlink ? '' : modal.staff.userId ?? '')}
                />
                <Field label="Link login (email or phone)">
                  <input
                    value={linkLookup}
                    onChange={(e) => setLinkLookup(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void findLinkUser();
                      }
                    }}
                    placeholder="jane@example.com or 0801 234 5678"
                  />
                </Field>
                <div className={styles.actions}>
                  <button type="button" className={styles.light} disabled={busy || !linkLookup.trim()} onClick={() => void findLinkUser()}>
                    Find account
                  </button>
                  {(linkUser || (modal.staff.userId && !unlink)) && (
                    <button type="button" className={styles.light} onClick={() => { setLinkUser(null); setUnlink(true); }}>
                      Unlink
                    </button>
                  )}
                </div>
                <p>
                  {linkUser
                    ? `Will link: ${[linkUser.firstName, linkUser.lastName].filter(Boolean).join(' ') || linkUser.email} (${linkUser.email})`
                    : unlink || !modal.staff.userId
                      ? 'No login linked.'
                      : 'A login is linked to this staff profile.'}
                </p>
                {linkUser?.alreadyLinked && linkUser.linkedStaffId !== modal.staff.id && (
                  <p className={styles.error} role="alert">This account is already linked to another staff profile.</p>
                )}
                {!modal.staff.userId && !linkUser && (
                  modal.staff.pendingInvite ? (
                    <div className={styles.field}>
                      <span>Invite</span>
                      <p>
                        Sent to {modal.staff.pendingInvite.email} · expires{' '}
                        {new Date(modal.staff.pendingInvite.expiresAt).toLocaleDateString('en-NG')}
                      </p>
                      <div className={styles.actions}>
                        <button type="button" className={styles.light} disabled={busy} onClick={() => void mutate(() => workspace.inviteStaff(businessId, modal.staff!.id, modal.staff!.pendingInvite!.email), 'Invite resent.')}>
                          Resend invite
                        </button>
                        <button type="button" className={styles.light} disabled={busy} onClick={() => void mutate(() => workspace.revokeInvite(businessId, modal.staff!.id), 'Invite revoked.')}>
                          Revoke invite
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <Field label="No account yet? Invite by email">
                        <input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="jane@example.com"
                        />
                      </Field>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.light}
                          disabled={busy || !/^\S+@\S+\.\S+$/.test(inviteEmail.trim())}
                          onClick={() => void mutate(() => workspace.inviteStaff(businessId, modal.staff!.id, inviteEmail.trim()), `Invite sent to ${inviteEmail.trim()}.`)}
                        >
                          Send invite
                        </button>
                      </div>
                    </>
                  )
                )}
                <Field label="Staff role">
                  <select name="role" defaultValue={modal.staff.staffRoleType}>
                    <Options
                      values={{
                        manager: 'Manager',
                        receptionist: 'Receptionist',
                        cashier: 'Cashier',
                        service_provider: 'Service provider',
                      }}
                    />
                  </select>
                </Field>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={modal.staff.isActive}
                  />{' '}
                  Active
                </label>
                {Object.entries(permissionLabels).map(([key, name]) => (
                  <label key={key} className={styles.check}>
                    <input
                      name={key}
                      type="checkbox"
                      defaultChecked={modal.staff?.permissions?.[key]}
                    />
                    {name}
                  </label>
                ))}
                <button className={styles.primary} disabled={busy}>
                  Save access
                </button>
              </form>
            )}
            {modal.type === 'entry' && (
              <form
                className={styles.form}
                onSubmit={(e) =>
                  submit(
                    e,
                    (d) =>
                      void mutate(
                        () =>
                          workspace.saveEntry(
                            businessId,
                            kind,
                            {
                              name: text(d, 'name'),
                              category: text(d, 'category'),
                              amount: Number(d.get('amount')),
                              quantity: Number(d.get('quantity')),
                              entryDate: text(d, 'date'),
                              method: text(d, 'method'),
                            },
                            modal.entry?.id,
                          ),
                        'Entry saved.',
                      ),
                  )
                }
              >
                <Field label="Name">
                  <input
                    name="name"
                    required
                    maxLength={160}
                    defaultValue={modal.entry?.name}
                  />
                </Field>
                <Field label="Category">
                  <input
                    name="category"
                    required
                    maxLength={80}
                    defaultValue={modal.entry?.category}
                  />
                </Field>
                <Field label={kind === 'inventory' ? 'Unit price' : 'Amount'}>
                  <input
                    name="amount"
                    required
                    min="0"
                    step=".01"
                    type="number"
                    defaultValue={modal.entry?.amount}
                  />
                </Field>
                <Field label="Date">
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={modal.entry?.entryDate ?? today}
                  />
                </Field>
                {kind === 'inventory' && (
                  <Field label="Stock on hand">
                    <input
                      name="quantity"
                      type="number"
                      min="0"
                      step="1"
                      required
                      defaultValue={modal.entry?.quantity ?? 0}
                    />
                  </Field>
                )}
                <Field label="Payment method">
                  <select
                    name="method"
                    defaultValue={modal.entry?.method || 'cash'}
                  >
                    <Options values={methods} />
                  </select>
                </Field>
                <div className={styles.actions}>
                  <button className={styles.primary} disabled={busy}>
                    Save
                  </button>
                  {modal.entry && (
                    <button
                      type="button"
                      className={styles.light}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm('Delete this entry?'))
                          void mutate(
                            () =>
                              workspace.deleteEntry(
                                businessId,
                                kind,
                                modal.entry!.id,
                              ),
                            'Entry deleted.',
                          );
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </form>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}

const permissionLabels = {
  canCreateManualBookings: 'Create manual bookings',
  canRecordWalkInSales: 'Record walk-in sales',
  canOverridePrices: 'Override prices',
  canIssueRefundsOrVoids: 'Issue refunds or voids',
  canCloseCashSession: 'Manage cash sessions',
  canViewAllBusinessSales: 'View all business sales',
};
