'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, type SelectOption } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { adminService, type ActivityLogItem } from '@/services/admin.service';
import { toaster } from '@/components/ui/toaster';
import { RotateCcw, Search } from 'lucide-react';

const PAGE_SIZE = 15;
const ACTION_OPTIONS: SelectOption[] = [
  { value: '', label: 'All Action' },
  { value: 'user_created', label: 'User Created' },
  { value: 'admin_created', label: 'Created Admin' },
  { value: 'admin_suspended', label: 'Admin Suspended' },
  { value: 'admin_unsuspended', label: 'Admin Unsuspended' },
  { value: 'admin_banned', label: 'Admin Banned' },
  { value: 'admin_unbanned', label: 'Admin Unbanned' },
  { value: 'user_suspended', label: 'User Suspended' },
  { value: 'user_unsuspended', label: 'User Unsuspended' },
  { value: 'blog_created', label: 'Blog Created' },
  { value: 'blog_updated', label: 'Blog Updated' },
  { value: 'blog_deleted', label: 'Blog Deleted' },
  { value: 'blog_image_updated', label: 'Blog Image Updated' },
  { value: 'business_approved', label: 'Business Approved' },
  { value: 'business_rejected', label: 'Business Rejected' },
  { value: 'business_suspended', label: 'Business Suspended' },
  { value: 'business_unsuspended', label: 'Business Unsuspended' },
  { value: 'business_banned', label: 'Business Banned' },
  { value: 'business_unbanned', label: 'Business Unbanned' },
  { value: 'login', label: 'Login' },
  { value: 'failed_login', label: 'Failed Login' },
];

function actionTagClass(action: string) {
  const a = (action || '').toLowerCase();
  if (a.includes('unsuspended')) return 'bg-green-100 text-green-800';
  if (a.includes('created') || a.includes('approved'))
    return 'bg-green-100 text-green-800';
  if (a.includes('suspended') || a.includes('rejected') || a.includes('failed'))
    return 'bg-red-100 text-red-800';
  if (a.includes('approval') || a.includes('business'))
    return 'bg-amber-100 text-amber-800';
  return 'bg-gray-100 text-gray-800';
}

function formatTimestamp(s: string) {
  try {
    const d = new Date(s);
    return d
      .toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' })
      .replace(',', '');
  } catch {
    return s;
  }
}

export default function AdminLogsPage() {
  const [list, setList] = useState<ActivityLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionType, setActionType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const loadActivityLogs = async () => {
      setLoading(true);
      try {
        const res = await adminService.getActivityLogs({
          page,
          limit: PAGE_SIZE,
          actionType: actionType || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          search: search.trim() || undefined,
        });
        setList(res.data || []);
        setTotal(res.pagination?.total ?? 0);
      } catch {
        setList([]);
        setTotal(0);
        toaster.create({
          title: 'Error',
          description: 'Failed to load activity logs.',
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    };

    void loadActivityLogs();
  }, [page, actionType, dateFrom, dateTo, search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const resetFilters = () => {
    setActionType('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <div className="mb-6 md:mb-8">
        <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#895208]">Audit</p>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
          Activity Logs
        </h1>
        <p className="text-gray-600 mt-1">
          Track all admin actions and system events.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <span className="text-sm font-medium text-gray-700">Action Type</span>
          <Select
            options={ACTION_OPTIONS}
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-[160px]"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <Label className="text-sm font-medium text-gray-700">Date From</Label>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full sm:w-[140px]"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <Label className="text-sm font-medium text-gray-700">Date To</Label>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full sm:w-[140px]"
          />
        </div>
        <div className="relative w-full sm:w-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 w-full sm:w-48"
          />
        </div>
        <Button variant="outline" size="sm" onClick={resetFilters} className="w-full sm:w-auto justify-center">
          <RotateCcw className="h-4 w-4 mr-2" />
          Reset Filters
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-medium">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Loading...
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    No activity logs found.
                  </td>
                </tr>
              ) : (
                list.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {formatTimestamp(row.timestamp)}
                    </td>
                    <td className="px-4 py-3 text-gray-900">{row.admin}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${actionTagClass(row.action)}`}
                      >
                        {row.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 max-w-md truncate">
                      {row.details}
                    </td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                      {row.ipAddress ?? '—'}
                    </td>
                    <td
                      className={`px-4 py-3 font-medium ${row.status === 'success' ? 'text-green-600' : 'text-red-600'}`}
                    >
                      {row.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3 border-t border-gray-200 bg-gray-50/50">
          <p className="text-sm text-gray-600">
            Showing {(page - 1) * PAGE_SIZE + 1} to{' '}
            {Math.min(page * PAGE_SIZE, total)} of {total} logs
          </p>
          <div className="flex items-center gap-1 flex-wrap">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ‹
            </Button>
            {Array.from(
              { length: Math.min(4, totalPages) },
              (_, i) => i + 1,
            ).map((p) => (
              <Button
                key={p}
                variant={page === p ? 'default' : 'outline'}
                size="icon"
                className={`h-8 w-8 ${page === p ? 'bg-[#e89d24] hover:bg-[#f3b44a]' : ''}`}
                onClick={() => setPage(p)}
              >
                {p}
              </Button>
            ))}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              ›
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
