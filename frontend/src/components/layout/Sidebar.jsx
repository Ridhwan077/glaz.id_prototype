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
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useState } from 'react';

export default function Sidebar() {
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
        { label: 'Pengaturan', path: '/settings', icon: Settings },
      ]
    : [
        { label: 'Dashboard & Absensi', path: '/', icon: LayoutDashboard, exact: true },
        { label: 'Tugas Saya', path: '/my-tasks', icon: CalendarCheck },
        { label: 'Jadwal Saya', path: '/my-schedule', icon: Calendar },
        { label: 'Profil & Panduan', path: '/settings', icon: Settings },
      ];

  return (
    <aside className="w-64 bg-sidebar-bg border-r border-border flex flex-col h-screen sticky top-0 flex-shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-6 border-b border-border/60">
        <h1 className="text-xl font-heading font-black tracking-widest text-text-primary">
          GLAZ.ID
        </h1>
        <p className="text-[10px] font-label uppercase tracking-[0.25em] text-text-muted mt-0.5">
          Automotive Studio
        </p>
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.exact}
            className={({ isActive }) => `
              flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-label font-medium
              transition-all duration-150
              ${
                isActive
                  ? 'bg-primary text-white shadow-sm font-semibold'
                  : 'text-text-secondary hover:text-text-primary hover:bg-card-bg-alt/70'
              }
            `}
          >
            <item.icon className="w-4 h-4 flex-shrink-0 opacity-80" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User Profile Card at bottom */}
      <div className="p-3 border-t border-border/60 relative">
        <div
          onClick={() => setShowUserMenu(!showUserMenu)}
          className="flex items-center justify-between p-2 rounded-lg bg-card-bg-alt/80 hover:bg-card-bg border border-border/50 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary/40 border border-primary-light/50 flex items-center justify-center text-xs font-heading font-bold text-secondary flex-shrink-0">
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
          <div className="absolute bottom-16 left-3 right-3 bg-card-bg border border-border rounded-lg shadow-xl p-1 z-30 animate-in fade-in duration-150">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-danger hover:bg-danger/10 rounded font-label transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar (Logout)</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

