import { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Loader2,
  Lock,
  BellRing,
  AlertTriangle,
} from 'lucide-react';
import { bookingAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/ui/StatusBadge';
import LicensePlate from '../components/ui/LicensePlate';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import StaffTaskDetailModal from '../components/staff/StaffTaskDetailModal';
import {
  formatShortTime,
  formatTimeRange,
  getLocalIsoDate,
  getMinutesUntilStart,
  hasScheduleChange,
} from '../utils/bookingHelpers';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const STATUS_BORDER = {
  PENDING: 'border-l-warning',
  SCHEDULED: 'border-l-info',
  IN_PROGRESS: 'border-l-primary',
  DONE: 'border-l-emerald-400',
  CANCELLED: 'border-l-danger',
};

/**
 * Personal read-only schedule calendar for Staff.
 * Displays ONLY bookings assigned to the logged-in staff; no pricing or schedule editing.
 */
export default function StaffSchedule() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState('WEEK'); // 'DAY', 'WEEK', 'MONTH'
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedTask, setSelectedTask] = useState(null);
  const [confirmDoneTask, setConfirmDoneTask] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const staffId = user?.staffId;

  const fetchMySchedule = useCallback(async () => {
    if (!staffId) {
      setBookings([]);
      setLoading(false);
      return;
    }
    try {
      const res = await bookingAPI.getAll({ staffId });
      setBookings(res.data || []);
    } catch {
      showToast('Gagal memuat jadwal pribadi Anda', 'error');
    } finally {
      setLoading(false);
    }
  }, [staffId, showToast]);

  useEffect(() => {
    let active = true;
    if (!staffId) {
      Promise.resolve().then(() => {
        if (active) {
          setBookings([]);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }
    bookingAPI
      .getAll({ staffId })
      .then((res) => {
        if (active) setBookings(res.data || []);
      })
      .catch(() => {
        if (active) showToast('Gagal memuat jadwal pribadi Anda', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [staffId, showToast]);

  const executeStatusUpdate = async (bookingId, newStatus) => {
    setUpdatingId(bookingId);
    try {
      await bookingAPI.updateStatus(bookingId, newStatus);
      const label = newStatus === 'IN_PROGRESS' ? 'Sedang Dikerjakan' : 'Selesai';
      showToast(`Status pekerjaan diperbarui menjadi ${label}.`, 'success');
      await fetchMySchedule();
      setSelectedTask((prev) =>
        prev && prev.id === bookingId ? { ...prev, status: newStatus } : prev
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal memperbarui status', 'error');
    } finally {
      setUpdatingId(null);
      setConfirmDoneTask(null);
    }
  };

  const handleRequestStatusUpdate = (bookingId, newStatus) => {
    if (newStatus === 'DONE') {
      const target = bookings.find((b) => b.id === bookingId) || { id: bookingId };
      setConfirmDoneTask(target);
      return;
    }
    executeStatusUpdate(bookingId, newStatus);
  };

  const handlePrev = () => {
    const d = new Date(currentDate);
    if (viewMode === 'MONTH') d.setMonth(d.getMonth() - 1);
    else if (viewMode === 'WEEK') d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const handleNext = () => {
    const d = new Date(currentDate);
    if (viewMode === 'MONTH') d.setMonth(d.getMonth() + 1);
    else if (viewMode === 'WEEK') d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    setCurrentDate(d);
  };

  const handleToday = () => setCurrentDate(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayIso = getLocalIsoDate();
  const currentIso = getLocalIsoDate(currentDate);

  const getBookingsForDate = (isoDate) =>
    bookings
      .filter((b) => b.bookingDate === isoDate)
      .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Jadwal Kerja Saya
          </h1>
          <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Kalender pribadi penugasan Anda (Target pengingat 30 menit sebelum jadwal dimulai)
          </p>
        </div>

        <div className="flex p-1 rounded-lg bg-card-bg border border-border text-xs self-start sm:self-auto">
          {[
            { key: 'DAY', label: 'Harian' },
            { key: 'WEEK', label: 'Mingguan' },
            { key: 'MONTH', label: 'Bulanan' },
          ].map((mode) => (
            <button
              key={mode.key}
              onClick={() => setViewMode(mode.key)}
              className={`px-3 py-1.5 rounded font-label font-medium transition-colors cursor-pointer ${
                viewMode === mode.key
                  ? 'bg-primary text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-card-bg border border-border/80">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={handlePrev} icon={ChevronLeft} />
          <h2 className="text-base font-heading font-bold text-text-primary min-w-[190px] text-center">
            {viewMode === 'DAY'
              ? currentDate.toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })
              : `${MONTH_NAMES[month]} ${year}`}
          </h2>
          <Button variant="outline" size="sm" onClick={handleNext} icon={ChevronRight} />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={handleToday}>
            Hari Ini
          </Button>
          <span className="text-[11px] text-text-muted hidden md:inline">
            Klik jadwal untuk melihat detail unit & lokasi
          </span>
        </div>
      </div>

      {/* Calendar Content */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
          <p className="text-xs font-label text-text-muted">Memuat kalender pribadi...</p>
        </div>
      ) : viewMode === 'MONTH' ? (
        <div className="rounded-xl bg-card-bg border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
          <div className="grid grid-cols-7 border-b border-border bg-card-bg-alt/60 text-center py-2.5">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => (
              <div key={day} className="text-[11px] font-label font-semibold uppercase text-text-muted">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 auto-rows-[minmax(115px,_auto)] divide-x divide-y divide-border/50">
            {Array.from({ length: firstDayIndex }).map((_, idx) => (
              <div key={`empty-${idx}`} className="p-2 bg-page-bg/40 opacity-50" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateIso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayTasks = getBookingsForDate(dateIso);
              const isToday = todayIso === dateIso;

              return (
                <div
                  key={dayNum}
                  className={`p-2 transition-colors hover:bg-card-bg-alt/40 ${
                    isToday ? 'bg-primary/16' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`text-xs font-mono font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday ? 'bg-primary text-white' : 'text-text-secondary'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayTasks.length > 0 && (
                      <span className="text-[10px] font-mono text-emerald-400">
                        {dayTasks.length} tugas
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayTasks.slice(0, 3).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedTask(b)}
                        className={`w-full text-left p-1.5 rounded bg-card-bg-alt border border-border/80 border-l-2 ${
                          STATUS_BORDER[b.status] || 'border-l-primary'
                        } cursor-pointer hover:border-border-light transition-all text-[10px]`}
                      >
                        <div className="font-mono font-bold text-text-primary flex items-center justify-between gap-1">
                          <span>{formatShortTime(b.startTime)}</span>
                          {hasScheduleChange(b) && (
                            <AlertTriangle className="w-2.5 h-2.5 text-warning flex-shrink-0" />
                          )}
                        </div>
                        <div className="truncate font-medium text-text-secondary">
                          {b.vehicleBrand} {b.vehicleModel}
                        </div>
                      </button>
                    ))}
                    {dayTasks.length > 3 && (
                      <div className="text-[9px] text-center text-text-muted pt-0.5">
                        +{dayTasks.length - 3} lainnya
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
            </div>
          </div>
        </div>
      ) : viewMode === 'WEEK' ? (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(currentDate);
            const diff = d.getDate() - d.getDay() + i;
            d.setDate(diff);
            const iso = getLocalIsoDate(d);
            const dayTasks = getBookingsForDate(iso);
            const isToday = iso === todayIso;

            return (
              <div
                key={iso}
                className={`rounded-xl bg-card-bg border ${
                  isToday ? 'border-primary' : 'border-border/80'
                } p-3 flex flex-col min-h-[280px]`}
              >
                <div className="pb-2 mb-2 border-b border-border/60 text-center">
                  <div className="text-[10px] text-text-muted uppercase">
                    {d.toLocaleDateString('id-ID', { weekday: 'short' })}
                  </div>
                  <div
                    className={`text-sm font-mono font-bold mt-0.5 ${
                      isToday ? 'text-emerald-400' : 'text-text-primary'
                    }`}
                  >
                    {d.getDate()} {d.toLocaleDateString('id-ID', { month: 'short' })}
                  </div>
                </div>

                <div className="space-y-2 flex-1">
                  {dayTasks.length === 0 ? (
                    <div className="text-[11px] text-text-muted text-center py-6">Kosong</div>
                  ) : (
                    dayTasks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedTask(b)}
                        className="w-full text-left p-2.5 rounded-lg bg-card-bg-alt border border-border hover:border-border-light cursor-pointer space-y-1 transition-all"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-mono text-emerald-400 font-bold">
                            {formatShortTime(b.startTime)} WIB
                          </span>
                          <StatusBadge status={b.status} />
                        </div>
                        <div className="text-xs font-semibold text-text-primary truncate">
                          {b.vehicleBrand} {b.vehicleModel}
                        </div>
                        <div className="text-[10px] text-text-secondary truncate">
                          {b.packageName}
                        </div>
                        <div className="text-[10px] text-text-muted flex items-center justify-between">
                          <span>{b.location === 'HOME_SERVICE' ? 'Home Service' : 'Workshop'}</span>
                          {hasScheduleChange(b) && (
                            <span className="text-warning font-semibold">Berubah</span>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* DAY VIEW */
        <div className="rounded-xl bg-card-bg border border-border p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Jadwal Penugasan ({currentIso})
            </h3>
            <span className="text-xs text-text-muted">
              {getBookingsForDate(currentIso).length} Penugasan
            </span>
          </div>

          <div className="space-y-3">
            {getBookingsForDate(currentIso).length === 0 ? (
              <div className="py-12 text-center text-text-muted text-xs">
                Tidak ada jadwal tugas untuk Anda pada tanggal ini.
              </div>
            ) : (
              getBookingsForDate(currentIso).map((b) => {
                const diffMin =
                  b.status === 'PENDING' || b.status === 'SCHEDULED'
                    ? getMinutesUntilStart(b.bookingDate, b.startTime)
                    : null;
                const reminderSoon = diffMin !== null && diffMin >= -10 && diffMin <= 30;

                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedTask(b)}
                    className="p-4 rounded-xl bg-card-bg-alt border border-border hover:border-border-light flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer transition-all"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-emerald-400 text-sm flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTimeRange(b.startTime, b.estimatedDurationHours)}
                        </span>
                        <StatusBadge status={b.status} />
                        {hasScheduleChange(b) && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-warning/24 text-warning border border-warning/45">
                            <AlertTriangle className="w-3 h-3" />
                            Perubahan Jadwal
                          </span>
                        )}
                        {reminderSoon && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-info/24 text-info border border-info/45">
                            <BellRing className="w-3 h-3" />
                            Pengingat 30 Menit
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading font-bold text-text-primary text-sm">
                          {b.vehicleBrand} {b.vehicleModel}
                        </span>
                        <LicensePlate plateNumber={b.vehiclePlateNumber} />
                        <span className="text-xs text-text-secondary">• {b.packageName}</span>
                      </div>

                      <div className="text-xs text-text-muted flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {b.location === 'HOME_SERVICE'
                            ? `Home Service: ${b.homeServiceAddress || b.customerAddress || '-'}`
                            : 'Studio Workshop Utama'}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs font-label text-emerald-400 font-semibold self-end md:self-center">
                      Lihat Detail →
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <StaffTaskDetailModal
        booking={selectedTask}
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        onStatusUpdate={handleRequestStatusUpdate}
        updating={Boolean(selectedTask && updatingId === selectedTask.id)}
      />

      {/* Confirm DONE Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmDoneTask)}
        onClose={() => setConfirmDoneTask(null)}
        onConfirm={() => executeStatusUpdate(confirmDoneTask.id, 'DONE')}
        title="Konfirmasi Pekerjaan Selesai"
        message={`Tandai pengerjaan ${confirmDoneTask?.vehicleBrand || 'unit'} ${confirmDoneTask?.vehicleModel || ''} (#${confirmDoneTask?.id}) sebagai SELESAI?`}
        confirmText="Ya, Tandai Selesai"
        variant="primary"
        loading={Boolean(confirmDoneTask && updatingId === confirmDoneTask.id)}
      />
    </div>
  );
}
