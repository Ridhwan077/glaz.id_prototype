import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck,
  Calendar,
  Car,
  Tag,
  Users2,
  Wallet,
  Settings,
  LogOut,
  ChevronDown,
  BellRing,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import GlazLogo from '../ui/GlazLogo';
import { useState } from 'react';

export default function Sidebar({ isMobileOpen = false, onClose = () => {} }) {
  const { user, logout, isOwner } = useAuth();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = isOwner
    ? [
        { label: 'Dashboard', path: '/', icon: LayoutDashboard, exact: true },
        { label: 'Booking', path: '/booking', icon: CalendarCheck },
        { label: 'Kalender', path: '/calendar', icon: Calendar },
        { label: 'Pelanggan & Kendaraan', path: '/customers', icon: Car },
        { label: 'Layanan & Harga', path: '/services', icon: Tag },
        { label: 'Staf', path: '/staff', icon: Users2 },
        { label: 'Keuangan', path: '/finance', icon: Wallet },
        { label: 'Reminder', path: '/reminders', icon: BellRing },
        { label: 'Pengaturan', path: '/settings', icon: Settings },
      ]
    : [
        { label: 'Dashboard & Absensi', path: '/', icon: LayoutDashboard, exact: true },
        { label: 'Tugas Saya', path: '/my-tasks', icon: CalendarCheck },
        { label: 'Absen Saya', path: '/my-attendance', icon: Clock },
        { label: 'Jadwal Saya', path: '/my-schedule', icon: Calendar },
        { label: 'Profil & Panduan', path: '/settings', icon: Settings },
      ];

  return (
    <>
      {/* Dim backdrop for the mobile drawer */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-black/40 transition-opacity duration-200 lg:hidden ${
          isMobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-sidebar-bg border-r border-border flex flex-col h-screen select-none transform transition-transform duration-200 lg:sticky lg:bottom-auto lg:translate-x-0 lg:z-auto lg:flex-shrink-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-border">
        <GlazLogo size={38} />
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 px-2.5 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.exact}
            onClick={onClose}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2 rounded-md text-sm font-label font-medium
              transition-colors duration-150
              ${
                isActive
                  ? 'bg-text-primary text-page-bg font-semibold'
                  : 'text-text-secondary hover:text-text-primary hover:bg-card-bg-alt'
              }
            `}
          >
            <item.icon className="w-4 h-4 flex-shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User Profile Card at bottom */}
      <div className="p-3 border-t border-border relative">
        <div
          onClick={() => setShowUserMenu(!showUserMenu)}
          className="flex items-center justify-between p-2 rounded-md bg-card-bg-alt border border-border cursor-pointer transition-colors hover:border-border-light"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-text-primary flex items-center justify-center text-xs font-label font-bold text-page-bg flex-shrink-0">
              {user?.fullName
                ? user.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                : 'GL'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-label font-semibold text-text-primary truncate">
                {user?.fullName || user?.username || 'Pengguna'}
              </p>
              <p className="text-[10px] text-text-muted truncate">
                {isOwner ? 'Owner Studio' : 'Staff Studio'}
              </p>
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
        </div>

        {/* Dropdown Menu */}
        {showUserMenu && (
          <div className="absolute bottom-16 left-3 right-3 bg-card-bg border border-border rounded-md shadow-lg p-1 z-30">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-danger hover:bg-danger/18 rounded font-label transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        )}
      </div>
      </aside>
    </>
  );
}
