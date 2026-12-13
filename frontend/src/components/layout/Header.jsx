import { Store, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import ThemeToggle from '../ui/ThemeToggle';

export default function Header() {
  const { isStaff } = useAuth();

  return (
    <header className="h-14 border-b border-border bg-page-bg px-8 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-2 text-xs font-label text-text-muted">
        {isStaff ? (
          <>
            <Wrench className="w-4 h-4 text-primary" />
            <span>Portal Operasional Staf</span>
          </>
        ) : (
          <>
            <Store className="w-4 h-4 text-primary" />
            <span>Studio Operasional Utama</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />

        <div className="flex items-center gap-2 px-3 py-1 rounded border border-border text-[11px] font-label text-text-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
          <span>Sistem Aktif</span>
        </div>
      </div>
    </header>
  );
}
