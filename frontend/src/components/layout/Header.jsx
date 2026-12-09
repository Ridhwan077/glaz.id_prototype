import { Store, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function Header() {
  const { isStaff } = useAuth();

  return (
    <header className="h-14 border-b border-border/70 bg-page-bg/80 backdrop-blur-md px-8 flex items-center justify-between sticky top-0 z-20">
      <div className="flex items-center gap-2 text-xs font-label text-text-secondary">
        {isStaff ? (
          <>
            <Wrench className="w-4 h-4 text-emerald-400/80" />
            <span>Portal Operasional Staf</span>
          </>
        ) : (
          <>
            <Store className="w-4 h-4 text-emerald-400/80" />
            <span>Studio Operasional Utama</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-card-bg-alt border border-border text-[11px] font-label text-text-secondary">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Sistem Aktif</span>
        </div>
      </div>
    </header>
  );
}

