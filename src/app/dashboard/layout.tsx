'use client';

import { useAuthStore } from '@/store/auth.store';
import { Sidebar } from '@/components/modules/Sidebar';
import { MobileBottomNav } from '@/components/modules/MobileBottomNav';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Bell, Clock, X, Info, CheckCircle2, Loader2, Store, Settings, LogOut } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { authService, UserNotification } from '@/services/auth.service';
import { businessService } from '@/services/business.service';
import { notificationService } from '@/services/notification.service';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { isBusinessPending, businessStatusBadge } from '@/lib/dashboard-status';
import { DashboardMobileHero } from '@/components/dashboard/dashboard-mobile-hero';
import { BusinessProfileSheet } from '@/components/dashboard/business-profile-sheet';
import { useLogout } from '@/hooks/use-logout';
import { BusinessWorkspace } from '@/components/dashboard/business-workspace';
import { workspace, type WorkspaceStaff } from '@/services/workspace.service';
import { DM_Sans, Manrope } from 'next/font/google';

const workspaceSans = DM_Sans({ subsets: ['latin'], variable: '--workspace-sans' });
const workspaceHeading = Manrope({ subsets: ['latin'], variable: '--workspace-heading' });

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, updateUser } = useAuthStore();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const business = user?.businesses?.[0] ?? user?.business;
  const isPending = isBusinessPending(business?.status);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  // The navy hero + rounded content sheet are the mobile treatment for the
  // dashboard home route only; every other dashboard route keeps its existing
  // chrome untouched on all breakpoints.
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === '/dashboard';
  const [access, setAccess] = useState<{ userId: string; profile?: WorkspaceStaff; error?: boolean }>();
  const [accessAttempt, setAccessAttempt] = useState(0);
  const currentAccess = access?.userId === user?.id ? access : undefined;
  const member = currentAccess?.profile;
  const [workspaceId, setWorkspaceId] = useState('');
  const branches = (user?.businesses ?? (business ? [business] : [])).filter(row => row.status?.toLowerCase() === 'approved');
  const branch = branches.find(row => row.id === workspaceId) ?? branches[0];
  const role = user?.role;
  const userId = user?.id;
  useEffect(() => {
    if (role === 'admin') router.replace('/admin');
  }, [role, router]);

  useEffect(() => {
    if (!isHome || !isAuthenticated || !userId || role === 'admin') return;
    let active = true;
    async function loadAccess(id: string) {
      try {
        if (role === 'business') {
          const businesses = await businessService.getMyBusinesses();
          if (!active) return;
          updateUser({ businesses });
          if (businesses.some(row => row.status?.toLowerCase() === 'approved')) {
            setAccess({ userId: id });
            return;
          }
        }
        const profile = await workspace.me();
        if (active) setAccess({ userId: id, profile });
      } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        if (active) setAccess({ userId: id, error: status !== 404 && status !== 403 });
      }
    }
    void loadAccess(userId);
    return () => { active = false; };
  }, [isHome, isAuthenticated, userId, role, accessAttempt, updateUser]);
  const [isBusinessProfileOpen, setIsBusinessProfileOpen] = useState(false);

  // Desktop: the header avatar opens a dropdown instead of the mobile Sheet.
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const { handleLogout, isLoggingOut } = useLogout();
  const badge = businessStatusBadge(business?.status);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [activeTab, setActiveTab] = useState('All');
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isFetchingNotifications, setIsFetchingNotifications] = useState(false);

  useEffect(() => {
    const refreshUserData = async () => {
      if (isHome || !isAuthenticated || !business?.id) return;
      try {
        const refreshedUser = await authService.getCurrentUser();
        updateUser(refreshedUser);
      } catch (error) {
        console.error("Failed to refresh user data", error);
      }
    };

    refreshUserData();
  }, [business?.id, isHome, isAuthenticated, updateUser]);

  const fetchNotifications = async () => {
    try {
      setIsFetchingNotifications(true);
      const response = await authService.getNotifications({ limit: 50 });
      setNotifications(response.notifications);
      setUnreadCount(response.unreadCount);
    } catch (error) {
      console.error('Failed to fetch notifications', error);
    } finally {
      setIsFetchingNotifications(false);
    }
  };

  useEffect(() => {
    if (isNotificationsOpen) {
      fetchNotifications();
    }
  }, [isNotificationsOpen]);

  useEffect(() => {
    if (!isAuthenticated || !business?.id) return;

    const fetchCount = async () => {
      try {
        const response = await authService.getNotifications({ limit: 1 });
        setUnreadCount(response.unreadCount);
      } catch (error) {}
    };

    fetchCount();
    const interval = setInterval(fetchCount, 60000); // Poll every minute

    const handleRefresh = () => {
      fetchCount();
      if (isNotificationsOpen) fetchNotifications();
    };
    
    window.addEventListener('notifications:refresh', handleRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('notifications:refresh', handleRefresh);
    };
  }, [isAuthenticated, business?.id, isNotificationsOpen]);

  const [markingAll, setMarkingAll] = useState(false);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
      await notificationService.markAsRead(notificationId);
      window.dispatchEvent(new CustomEvent('notifications:refresh'));
    } catch (error) {
      console.error("Failed to mark notification as read", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('notifications:refresh'));
    } catch (error) {
      console.error("Failed to mark all notifications as read", error);
    } finally {
      setMarkingAll(false);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (activeTab === 'All') return true;
    const type = n.type?.toLowerCase() || '';
    if (activeTab === 'Bookings') return type.includes('booking');
    if (activeTab === 'System')
      return type.includes('system') || type.includes('alert');
    return true;
  });

  const currentId = branch?.id ?? member?.businessId;
  if (role === 'admin') return null;
  if (isHome && (!user || (isAuthenticated && !currentAccess))) {
    return <main className="p-8"><p role="status">Loading business workspace...</p>
      {!isAuthenticated && <Link href="/auth/login" className="mt-3 inline-block underline">Sign in</Link>}
    </main>;
  }
  if (isHome && isAuthenticated && (currentAccess?.error || (!currentId && !isPending))) {
    return <main className="mx-auto max-w-xl p-8">
      <h1 className="mb-3 text-2xl font-bold">Business workspace</h1>
      {currentAccess?.error ? <>
        <p role="alert">Could not load business access.</p>
        <Button className="mt-4" onClick={() => { setAccess(undefined); setAccessAttempt(n => n + 1); }}>Retry</Button>
      </> : <>
        <p>{business ? 'This business is not approved for workspace access.' : 'No approved business or active staff account is linked to this login.'}</p>
        {role === 'business' && !business && <Link className="mt-4 inline-block underline" href="/onboarding/business-info">Set up a business</Link>}
      </>}
      <div className="mt-6 flex gap-4">
        <Link href="/" className="underline">Back to iBookam</Link>
        <button className="underline" disabled={isLoggingOut} onClick={handleLogout}>Sign out</button>
      </div>
    </main>;
  }
  if (isHome && isAuthenticated && currentId) {
    return <div className={`${workspaceSans.variable} ${workspaceHeading.variable}`}>
      <BusinessWorkspace key={currentId} businessId={currentId} businessName={branch?.businessName ?? member?.businessName ?? 'Business workspace'} member={branch ? undefined : member} branches={branches} onBranchChange={setWorkspaceId}/>
    </div>;
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex flex-1 flex-col h-full overflow-hidden">
        {/* Header */}
        <header className="flex h-16 lg:h-20 min-h-[4rem] lg:min-h-[5rem] items-center justify-between border-b bg-white px-4 lg:px-8 shrink-0">
          <Link href="/" target="_blank" rel="noopener noreferrer" className="lg:hidden inline-block hover:opacity-80 transition-opacity">
            <Image src="/Logo.svg" alt="iBookam Logo" width={110} height={36} />
          </Link>
          <div className="hidden lg:block">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">
              Dashboard
            </h1>
            <p className="text-xs text-gray-500">
              Welcome Back {user?.firstName}!
            </p>
          </div>

          {/* Right side header content: Notification & Profile */}
          {!isPending && (
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className={cn(
                  'relative h-11 w-11 flex items-center justify-center bg-gray-50 text-[#192131] hover:text-gray-900 rounded-xl transition-all duration-200 cursor-pointer',
                  isNotificationsOpen && 'bg-amber-50 text-amber-600',
                )}
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-2 right-2 h-2 w-2 bg-[#F59E0B] rounded-full ring-2 ring-white" />
                )}
              </button>
              {/* Mobile: opens the Business Profile sheet */}
              <button
                onClick={() => setIsBusinessProfileOpen(true)}
                className="lg:hidden rounded-full transition-opacity hover:opacity-80"
              >
                <Avatar className="h-9 w-9 border-2 border-white shadow-sm ring-1 ring-[#192131]">
                  <AvatarImage src={business?.profileImage || undefined} className='object-cover'/>
                  <AvatarFallback className="bg-[#F59E0B] text-white font-bold">
                    {user?.firstName?.charAt(0) || 'D'}
                  </AvatarFallback>
                </Avatar>
              </button>

              {/* Desktop: opens a dropdown menu */}
              <div className="hidden lg:block relative" ref={profileDropdownRef}>
                <button
                  onClick={() => setIsProfileDropdownOpen((v) => !v)}
                  className="rounded-full transition-opacity hover:opacity-80"
                >
                  <Avatar className="h-9 w-9 border-2 border-white shadow-sm ring-1 ring-[#192131]">
                    <AvatarImage src={business?.profileImage || undefined} className='object-cover'/>
                    <AvatarFallback className="bg-[#F59E0B] text-white font-bold">
                      {user?.firstName?.charAt(0) || 'D'}
                    </AvatarFallback>
                  </Avatar>
                </button>

                {isProfileDropdownOpen && (
                  <div className="absolute right-0 mt-3 w-64 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-3 border-b border-gray-100">
                      <p className="text-sm font-bold text-gray-900 line-clamp-1">
                        {business?.businessName || 'Your Business'}
                      </p>
                      <span className={cn('mt-1.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold', badge.className)}>
                        {badge.label}
                      </span>
                    </div>
                    <Link
                      href="/dashboard/business"
                      onClick={() => setIsProfileDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Store className="w-4 h-4 text-gray-500" />
                      Edit Business Profile
                    </Link>
                    <Link
                      href="/dashboard/working-hours"
                      onClick={() => setIsProfileDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Clock className="w-4 h-4 text-gray-500" />
                      Working Hours
                    </Link>
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setIsProfileDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Settings className="w-4 h-4 text-gray-500" />
                      Settings
                    </Link>
                    <div className="border-t border-gray-100 my-1" />
                    <button
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="flex items-center gap-3 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors w-full text-left disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoggingOut ? <Loader2 className="w-4 h-4 text-gray-500 animate-spin" /> : <LogOut className="w-4 h-4 text-gray-500" />}
                      {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notification Popover */}
          {isNotificationsOpen && (
            <>
              <div
                className="fixed inset-0 z-40 bg-transparent"
                onClick={() => setIsNotificationsOpen(false)}
              />
              <div className="fixed inset-x-0 bottom-0 lg:absolute lg:inset-x-auto lg:bottom-auto top-auto lg:top-20 right-0 lg:right-8 w-full lg:w-[440px] max-h-[85vh] lg:max-h-[700px] bg-white rounded-t-2xl lg:rounded-md shadow-2xl shadow-black/10 border border-gray-100 z-50 flex flex-col overflow-hidden">
                <div className="p-4 sm:p-6 lg:p-8 pb-4">
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="text-xl lg:text-2xl font-bold text-gray-900">
                      Notifications
                    </h3>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllAsRead}
                          disabled={markingAll}
                          className="text-xs font-bold text-amber-600 hover:text-amber-700 transition-colors flex items-center gap-1.5 p-2 -m-2"
                        >
                          {markingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          Mark all as read
                        </button>
                      )}
                      <button
                        onClick={() => setIsNotificationsOpen(false)}
                        className="h-10 w-10 flex items-center justify-center hover:bg-gray-100 rounded-lg text-gray-400 transition-colors"
                      >
                        <X className="h-5 w-5" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="flex items-center gap-6">
                    {['All', 'Bookings', 'System'].map((tab) => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={cn(
                          'px-5 py-3 min-h-[44px] text-sm font-bold transition-all',
                          activeTab === tab
                            ? 'text-[#F59E0B] border-b-2 border-[#F59E0B]'
                            : 'text-gray-500 hover:bg-gray-50',
                        )}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-[1px] w-full bg-gray-50 mb-4" />

                <div className="flex-1 lg:max-h-[520px] overflow-y-auto px-6 py-2 custom-scrollbar">
                  <div className="space-y-4 pb-6">
                    {isFetchingNotifications ? (
                      [1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="bg-white p-5 rounded-md border border-gray-50 shadow-sm flex flex-col gap-2"
                        >
                          <Skeleton className="h-3.5 w-2/3" />
                          <Skeleton className="h-3 w-full" />
                          <Skeleton className="h-3 w-1/3 mt-1" />
                        </div>
                      ))
                    ) : filteredNotifications.length > 0 ? (
                      filteredNotifications.map((notif) => {
                        const date = new Date(notif.createdAt);
                        const dayTime = date
                          .toLocaleDateString('en-US', {
                            weekday: 'long',
                            hour: 'numeric',
                            minute: '2-digit',
                            hour12: true,
                          })
                          .replace(',', '');

                        const now = new Date();
                        const diffMs = now.getTime() - date.getTime();
                        const diffMins = Math.floor(diffMs / 60000);
                        const diffHours = Math.floor(diffMins / 60);
                        const diffDays = Math.floor(diffHours / 24);

                        let timeAgo = `${diffMins} min ago`;
                        if (diffDays > 0)
                          timeAgo = `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
                        else if (diffHours > 0)
                          timeAgo = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;

                        return (
                          <div
                            key={notif.id}
                            className="bg-white p-5 rounded-md border border-gray-50 shadow-sm hover:shadow-md transition-all group flex flex-col relative"
                          >
                            {!notif.read && (
                              <div className="absolute top-6 right-6 h-2 w-2 rounded-full bg-[#F59E0B]" />
                            )}

                            <div className="pr-6">
                              <h4 className="text-sm font-bold text-gray-500 leading-tight">
                                {notif.title}{' '} <br/>
                                <span className="text-gray-600 text-xs font-medium">
                                  {typeof notif.body === 'string'
                                    ? notif.body
                                    : (notif.body && typeof notif.body === 'object' && 'message' in notif.body && typeof notif.body.message === 'string')
                                      ? notif.body.message
                                      : ''}
                                </span>
                              </h4>
                            </div>

                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-medium text-gray-400">
                                  {dayTime}
                                </span>
                                <span className="text-[11px] font-medium text-gray-300">•</span>
                                <span className="text-[11px] font-medium text-gray-400">
                                  {timeAgo}
                                </span>
                              </div>
                              {!notif.read && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMarkAsRead(notif.id);
                                  }}
                                  className="text-[11px] font-bold text-gray-400 hover:text-gray-600 transition-colors z-10 p-2 -m-2"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center py-20 text-center">
                        <Bell className="h-12 w-12 text-gray-100 mb-4" />
                        <p className="text-sm text-gray-400 font-medium">
                          No notifications yet
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="p-4 bg-gray-50/30">
                  <Link href="/dashboard/notifications" onClick={() => setIsNotificationsOpen(false)}>
                    <Button className="w-full bg-white hover:bg-gray-50 text-gray-500 font-bold h-12 rounded-2xl text-sm transition-colors border border-gray-100 shadow-sm">
                      View All Notifications
                    </Button>
                  </Link>
                </div>
              </div>
            </>
          )}
        </header>

        {isHome && (
          <DashboardMobileHero onAvatarClick={() => setIsBusinessProfileOpen(true)} />
        )}

        {isPending && (
          <div className={cn(
            "bg-amber-50 border-b border-amber-100 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-4 lg:px-8 py-2",
            // On mobile home the hero's status badge plus the in-page
            // verification banner already say this — the strip is redundant
            // there and would push the hero's rounded sheet off-screen.
            isHome && 'max-lg:hidden',
          )}>
            <div className="flex items-center gap-2 flex-wrap">
              <Clock className="h-4 w-4 text-[#F59E0B] shrink-0" />
              <span className="text-sm font-bold text-amber-700">
                Account Pending Verification
              </span>
              <span className="text-xs text-amber-600/80 font-medium sm:ml-2">
                Some features will be available once your business is verified.
              </span>
            </div>
            <Link
              href="/dashboard/contact-support"
              className="h-8 rounded-lg border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 hover:text-amber-800 font-bold text-xs px-3 flex items-center w-fit"
            >
              Contact Support
            </Link>
          </div>
        )}

        <main className={cn(
          "flex-1 overflow-y-auto p-4 pb-24 lg:p-8 lg:pb-8",
          // Gray rounded sheet lifted over the navy hero (mobile home only).
          isHome && 'max-lg:rounded-t-2xl max-lg:-mt-4 max-lg:bg-gray-50',
        )}>{children}</main>
      </div>

      <MobileBottomNav />

      <BusinessProfileSheet
        open={isBusinessProfileOpen}
        onClose={() => setIsBusinessProfileOpen(false)}
      />
    </div>
  );
}
