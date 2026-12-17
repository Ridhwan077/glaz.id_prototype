import { Store, Wrench, Menu } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import ThemeToggle from '../ui/ThemeToggle';

export default function Header({ onMenuClick = () => {} }) {
  const { isStaff } = useAuth();

  return (
    <header className="h-14 border-b border-border bg-page-bg px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sticky top-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Buka menu"
          title="Buka menu"
          className="lg:hidden p-2 -ml-1 rounded-md border border-border text-text-secondary hover:text-text-primary hover:bg-card-bg-alt transition-colors cursor-pointer flex-shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-label text-text-muted min-w-0">
          {isStaff ? (
            <>
              <Wrench className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="truncate">Portal Operasional Staf</span>
            </>
          ) : (
            <>
              <Store className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="truncate">Studio Operasional Utama</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <ThemeToggle />

        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded border border-border text-[11px] font-label text-text-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          <span>Sistem Aktif</span>
        </div>
      </div>
    </header>
  );
}
