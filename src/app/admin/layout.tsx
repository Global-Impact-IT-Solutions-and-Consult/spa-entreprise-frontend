'use client';

import { useAuthStore } from '@/store/auth.store';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DM_Sans, Manrope } from 'next/font/google';
import {
  LayoutDashboard,
  Users,
  Building2,
  ClipboardList,
  Calendar,
  CreditCard,
  Settings,
  FileText,
  LogOut,
  CheckSquare,
  Bell,
  ShieldCheck,
  Newspaper,
  Menu,
} from 'lucide-react';
import {
  AdminHeaderProvider,
  useAdminHeader,
} from '@/contexts/AdminHeaderContext';
import { useLogout } from '@/hooks/use-logout';
import styles from '@/components/dashboard/business-workspace.module.css';
import theme from './admin-theme.module.css';

const workspaceSans = DM_Sans({ subsets: ['latin'], variable: '--workspace-sans' });
const workspaceHeading = Manrope({ subsets: ['latin'], variable: '--workspace-heading' });

type NavItem = {
  icon: typeof LayoutDashboard;
  label: string;
  href: string;
  superAdminOnly?: boolean;
};

const adminNav: { group: string; items: NavItem[] }[] = [
  {
    group: 'Overview',
    items: [{ icon: LayoutDashboard, label: 'Dashboard', href: '/admin' }],
  },
  {
    group: 'Management',
    items: [
      { icon: Users, label: 'User Management', href: '/admin/users' },
      {
        icon: ShieldCheck,
        label: 'Admin Management',
        href: '/admin/admins',
        superAdminOnly: true,
      },
      { icon: Building2, label: 'Business Management', href: '/admin/businesses' },
      { icon: CheckSquare, label: 'Approval', href: '/admin/approval' },
      { icon: ClipboardList, label: 'Service Categories', href: '/admin/categories' },
      { icon: Newspaper, label: 'Blog Management', href: '/admin/blogs' },
    ],
  },
  {
    group: 'Finance',
    items: [
      { icon: Calendar, label: 'Bookings Management', href: '/admin/bookings' },
      { icon: CreditCard, label: 'Payment Management', href: '/admin/payments' },
    ],
  },
  {
    group: 'System',
    items: [
      { icon: Settings, label: 'Settings', href: '/admin/settings' },
      { icon: FileText, label: 'Activity Logs', href: '/admin/logs' },
    ],
  },
];

const isActive = (pathname: string, href: string) =>
  pathname === href || (href !== '/admin' && pathname.startsWith(href));

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (user && user.role !== 'admin') {
      router.push('/dashboard');
    }
  }, [user, router]);

  if (!user || user.role !== 'admin') {
    return null;
  }

  const groups = adminNav
    .map(({ group, items }) => ({
      group,
      items: items.filter((item) => !item.superAdminOnly || user.isSuperAdmin),
    }))
    .filter(({ items }) => items.length);
  const current =
    groups.flatMap((g) => g.items).find((item) => isActive(pathname, item.href))
      ?.label ?? 'Dashboard';
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

  return (
    <AdminHeaderProvider>
      <div
        className={`${workspaceSans.variable} ${workspaceHeading.variable} ${theme.theme} ${styles.shell}`}
      >
        <aside className={`${styles.sidebar} ${menu ? styles.expanded : ''}`}>
          <Link href="/" className={styles.brand}>
            iBookam<b>.</b>
            <small>ADMIN</small>
          </Link>
          {groups.map(({ group, items }) => (
            <div key={group}>
              <div className={styles.group}>{group}</div>
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                  className={styles.nav}
                  onClick={() => setMenu(false)}
                >
                  <item.icon size={17} />
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
          <AdminFooter name={name} isSuperAdmin={user.isSuperAdmin} />
        </aside>
        <div className={styles.main}>
          <AdminTopBar
            current={current}
            initial={(user.firstName || user.email || 'A').charAt(0)}
            isSuperAdmin={user.isSuperAdmin}
            menu={menu}
            onToggleMenu={() => setMenu((v) => !v)}
          />
          <main className="mx-auto max-w-[1400px]">{children}</main>
        </div>
      </div>
    </AdminHeaderProvider>
  );
}

function AdminFooter({
  name,
  isSuperAdmin,
}: {
  name: string;
  isSuperAdmin?: boolean;
}) {
  const { handleLogout, isLoggingOut } = useLogout();
  return (
    <div className={styles.branch}>
      <b>{name}</b>
      <small>{isSuperAdmin ? 'Super admin' : 'Admin'}</small>
      <button
        type="button"
        className={`${styles.light} mt-3 w-full`}
        disabled={isLoggingOut}
        onClick={handleLogout}
      >
        <LogOut size={16} /> {isLoggingOut ? 'Signing out…' : 'Log out'}
      </button>
    </div>
  );
}

function AdminTopBar({
  current,
  initial,
  isSuperAdmin,
  menu,
  onToggleMenu,
}: {
  current: string;
  initial: string;
  isSuperAdmin?: boolean;
  menu: boolean;
  onToggleMenu: () => void;
}) {
  const { headerActions } = useAdminHeader();
  const { handleLogout, isLoggingOut } = useLogout();
  return (
    <>
      <header className={styles.top}>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.light} ${styles.menu}`}
            onClick={onToggleMenu}
            aria-label="Toggle admin navigation"
            aria-expanded={menu}
          >
            <Menu size={18} />
          </button>
          <span>
            iBookam Admin <span aria-hidden="true">›</span> <b>{current}</b>
          </span>
        </div>
        <div className={styles.actions}>
          {headerActions && (
            <div className={`${styles.actions} ${theme.desktopActions}`}>
              {headerActions}
            </div>
          )}
          <button
            type="button"
            className={styles.light}
            aria-label="Notifications"
          >
            <Bell size={17} />
          </button>
          <span className={styles.role}>
            {isSuperAdmin ? 'Super admin' : 'Admin'}
          </span>
          <details className={styles.account}>
            <summary aria-label="Account menu">{initial.toUpperCase()}</summary>
            <div>
              <Link href="/admin/settings">Settings</Link>
              <Link href="/">Customer site</Link>
              <button disabled={isLoggingOut} onClick={handleLogout}>
                Sign out
              </button>
            </div>
          </details>
        </div>
      </header>
      {headerActions && (
        <div className={theme.mobileActions}>{headerActions}</div>
      )}
    </>
  );
}
