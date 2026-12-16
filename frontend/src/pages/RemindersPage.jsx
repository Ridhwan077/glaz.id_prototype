import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BellRing,
  Loader2,
  RefreshCw,
  MessageCircle,
  PhoneCall,
  CircleCheck,
  CircleSlash,
  CalendarClock,
  Info,
} from 'lucide-react';
import { reminderAPI } from '../services/api';
import Button from '../components/ui/Button';
import ExportButtons from '../components/ui/ExportButtons';
import { useToast } from '../components/ui/Toast';
import { getWhatsAppUrl, formatIndonesianDate } from '../utils/bookingHelpers';
import { exportToExcel, exportToPdf, fileStamp, tanggal } from '../utils/exportUtils';

const STATUS_TABS = [
  { key: 'PENDING', label: 'Menunggu' },
  { key: 'CONTACTED', label: 'Sudah Dihubungi' },
  { key: 'BOOKED', label: 'Sudah Booking' },
  { key: 'DISMISSED', label: 'Diabaikan' },
  { key: 'ALL', label: 'Semua' },
];

const STATUS_STYLE = {
  PENDING: 'bg-warning/20 text-warning border-warning/45',
  CONTACTED: 'bg-info/20 text-info border-info/45',
  BOOKED: 'bg-success/20 text-success border-success/45',
  DISMISSED: 'bg-card-bg-alt text-text-muted border-border',
};

const STATUS_LABEL = {
  PENDING: 'Menunggu',
  CONTACTED: 'Dihubungi',
  BOOKED: 'Booking',
  DISMISSED: 'Diabaikan',
};

const daysUntil = (dueDate) => {
  if (!dueDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dueDate);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
};

const dueLabel = (due) => {
  if (due === null) return '-';
  if (due < 0) return `Lewat ${Math.abs(due)} hari`;
  if (due === 0) return 'Hari ini';
  return `${due} hari lagi`;
};

const dueTone = (due) => {
  if (due === null) return 'text-text-muted';
  if (due < 0) return 'text-danger';
  if (due <= 14) return 'text-warning';
  return 'text-text-secondary';
};

export default function RemindersPage() {
  const { showToast } = useToast();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [updatingId, setUpdatingId] = useState(null);
  const [exportBusy, setExportBusy] = useState('');

  const fetchReminders = useCallback(
    async (status) => {
      setLoading(true);
      try {
        const res = await reminderAPI.getAll(status === 'ALL' ? null : status);
        setReminders(res.data || []);
      } catch {
        showToast('Gagal memuat data reminder maintenance', 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchReminders(statusFilter);
  }, [statusFilter, fetchReminders]);

  const handleStatusChange = async (reminder, newStatus) => {
    setUpdatingId(reminder.id);
    try {
      await reminderAPI.updateStatus(reminder.id, { status: newStatus });
      showToast('Status reminder diperbarui', 'success');
      fetchReminders(statusFilter);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal memperbarui reminder', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const counts = useMemo(() => {
    return reminders.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {});
  }, [reminders]);

  const buildWhatsAppLink = (r) => {
    const base = getWhatsAppUrl(r.customerPhone);
    if (!base) return null;
    const text = encodeURIComponent(
      `Halo ${r.customerName}, dari GLAZ.ID Auto Care. Mengingatkan jadwal maintenance ${r.packageName} untuk kendaraan ${r.vehicleInfo}. Apakah Anda ingin menjadwalkan kunjungan berikutnya?`
    );
    return `${base}?text=${text}`;
  };

  const reminderColumns = [
    { header: 'Jadwal Maintenance', value: (r) => formatIndonesianDate(r.dueDate) },
    { header: 'Nama Pelanggan', key: 'customerName' },
    { header: 'No. HP / WhatsApp', value: (r) => r.customerPhone || '-' },
    { header: 'Kendaraan', value: (r) => r.vehicleInfo || '-' },
    { header: 'Plat Nomor', value: (r) => r.vehiclePlateNumber || '-' },
    { header: 'Paket Terakhir', value: (r) => r.packageName || '-' },
    { header: 'Status', value: (r) => STATUS_LABEL[r.status] || r.status },
  ];

  const handleExport = async (type) => {
    setExportBusy(type);
    try {
      const filterLabel = STATUS_TABS.find((t) => t.key === statusFilter)?.label || 'Semua';
      if (type === 'excel') {
        await exportToExcel({
          filename: `Reminder-Maintenance-${fileStamp()}`,
          sheetName: 'Reminder',
          columns: reminderColumns,
          rows: reminders,
        });
      } else {
        await exportToPdf({
          filename: `Reminder-Maintenance-${fileStamp()}`,
          title: 'Daftar Reminder Maintenance Pelanggan',
          subtitle: `Kelompok: ${filterLabel} · Diekspor: ${tanggal(new Date())} · GLAZ.ID Premium Auto Detail`,
          columns: reminderColumns,
          rows: reminders,
        });
      }
      showToast('File laporan berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat file laporan', 'error');
    } finally {
      setExportBusy('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Reminder Maintenance Pelanggan
          </h1>
          <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1.5">
            <BellRing className="w-3.5 h-3.5" />
            Daftar pelanggan yang mendekati jadwal maintenance berikutnya (dibuat otomatis dari booking selesai)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <ExportButtons
            busy={exportBusy}
            disabled={reminders.length === 0}
            onExcel={() => handleExport('excel')}
            onPdf={() => handleExport('pdf')}
          />
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => fetchReminders(statusFilter)}>
            Muat Ulang
          </Button>
        </div>
      </div>

      {/* Info */}
      <div className="p-4 rounded-xl bg-card-bg border border-border flex items-start gap-3 text-xs text-text-secondary">
        <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
        <span>
          Reminder dibuat otomatis ketika booking berstatus <strong>DONE</strong> dan paketnya memiliki
          interval maintenance. Sesuai usulan, pesan disiapkan untuk <strong>ditinjau owner</strong> sebelum
          dikirim ke pelanggan.
        </span>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              statusFilter === tab.key
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg border border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab.label}
            {tab.key !== 'ALL' && counts[tab.key] != null && statusFilter === tab.key
              ? ` (${counts[tab.key]})`
              : ''}
          </button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
          <p className="text-xs font-label text-text-muted">Memuat reminder…</p>
        </div>
      ) : reminders.length === 0 ? (
        <div className="p-12 rounded-xl bg-card-bg border border-border/80 text-center space-y-2">
          <CalendarClock className="w-8 h-8 text-text-muted mx-auto opacity-60" />
          <p className="text-sm font-heading font-semibold text-text-primary">Tidak ada reminder</p>
          <p className="text-xs text-text-muted">Belum ada data pada filter ini.</p>
        </div>
      ) : (
        <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                  <th className="py-3.5 px-5">Pelanggan</th>
                  <th className="py-3.5 px-5">Kendaraan</th>
                  <th className="py-3.5 px-5">Paket Terakhir</th>
                  <th className="py-3.5 px-5">Jadwal Maintenance</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {reminders.map((r) => {
                  const due = daysUntil(r.dueDate);
                  const busy = updatingId === r.id;
                  const waLink = buildWhatsAppLink(r);
                  return (
                    <tr key={r.id} className="hover:bg-card-bg/60 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-heading font-medium text-text-primary">{r.customerName}</div>
                        <div className="text-[11px] text-text-muted font-mono">{r.customerPhone || '-'}</div>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="text-text-primary">{r.vehicleInfo}</div>
                        <div className="text-[11px] text-text-muted font-mono">{r.vehiclePlateNumber || '-'}</div>
                      </td>
                      <td className="py-3.5 px-5 text-text-secondary">{r.packageName}</td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-mono text-text-primary">{formatIndonesianDate(r.dueDate)}</div>
                        <div className={`text-[11px] font-medium ${dueTone(due)}`}>{dueLabel(due)}</div>
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-label font-medium ${
                            STATUS_STYLE[r.status] || STATUS_STYLE.DISMISSED
                          }`}
                        >
                          {STATUS_LABEL[r.status] || r.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {waLink && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noreferrer"
                              title="Siapkan pesan WhatsApp"
                              className="p-1.5 rounded bg-card-bg border border-border hover:border-emerald-500/62 text-emerald-400 hover:bg-emerald-500/18 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {r.status === 'PENDING' && (
                            <button
                              onClick={() => handleStatusChange(r, 'CONTACTED')}
                              disabled={busy}
                              title="Tandai sudah dihubungi"
                              className="p-1.5 rounded bg-card-bg border border-border hover:border-info/60 text-info hover:bg-info/18 transition-colors disabled:opacity-50"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {(r.status === 'PENDING' || r.status === 'CONTACTED') && (
                            <button
                              onClick={() => handleStatusChange(r, 'BOOKED')}
                              disabled={busy}
                              title="Tandai sudah booking ulang"
                              className="p-1.5 rounded bg-card-bg border border-border hover:border-success/60 text-success hover:bg-success/18 transition-colors disabled:opacity-50"
                            >
                              <CircleCheck className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {r.status !== 'DISMISSED' && (
                            <button
                              onClick={() => handleStatusChange(r, 'DISMISSED')}
                              disabled={busy}
                              title="Abaikan reminder"
                              className="p-1.5 rounded bg-card-bg border border-border hover:border-danger/60 text-danger hover:bg-danger/18 transition-colors disabled:opacity-50"
                            >
                              <CircleSlash className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
