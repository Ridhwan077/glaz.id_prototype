import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';

/**
 * Reusable "Unduh Excel" / "Unduh PDF" pair.
 * `busy` is '' | 'excel' | 'pdf' so only the pressed button shows a spinner.
 */
export default function ExportButtons({ onExcel, onPdf, busy = '', disabled = false, className = '' }) {
  const base =
    'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-label font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={onExcel}
        disabled={disabled || !!busy}
        className={`${base} bg-card-bg-alt border-border text-text-secondary hover:text-text-primary hover:border-border-light`}
        title="Unduh dalam format Excel (.xlsx)"
      >
        {busy === 'excel' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
        )}
        <span>Unduh Excel</span>
      </button>

      <button
        type="button"
        onClick={onPdf}
        disabled={disabled || !!busy}
        className={`${base} bg-card-bg-alt border-border text-text-secondary hover:text-text-primary hover:border-border-light`}
        title="Unduh dalam format PDF"
      >
        {busy === 'pdf' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <FileText className="w-3.5 h-3.5 text-danger" />
        )}
        <span>Unduh PDF</span>
      </button>
    </div>
  );
}
