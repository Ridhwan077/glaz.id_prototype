import { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Plus,
  Info,
} from 'lucide-react';
import { bookingAPI } from '../services/api';
import LicensePlate from '../components/ui/LicensePlate';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import { getLocalIsoDate } from '../utils/bookingHelpers';
import { Link } from 'react-router-dom';

export default function CalendarView() {
  const [viewMode, setViewMode] = useState('MONTH'); // 'DAY', 'WEEK', 'MONTH'
  const [currentDate, setCurrentDate] = useState(new Date());
  const [bookings, setBookings] = useState([]);
  const [, setLoading] = useState(true);

  // Selected Booking Modal
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('09:00');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const { showToast } = useToast();

  const fetchRangeBookings = async () => {
    setLoading(true);
    try {
      // Calculate start and end date for current view
      const y = currentDate.getFullYear();
      const m = currentDate.getMonth();

      // Month bounds +/- a few days using local timezone
      const start = getLocalIsoDate(new Date(y, m - 1, 1));
      const end = getLocalIsoDate(new Date(y, m + 2, 0));

      const res = await bookingAPI.getCalendar({ start, end });
      setBookings(res.data || []);
    } catch {
      showToast('Gagal memuat kalender booking', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRangeBookings();
  }, [currentDate]);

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

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    if (selectedBooking.status === 'DONE') {
      showToast('Booking yang sudah selesai (DONE) tidak dapat dijadwalkan ulang', 'error');
      return;
    }

    setActionLoading(true);
    try {
      await bookingAPI.reschedule(selectedBooking.id, {
        newDate: rescheduleDate,
        newStartTime: rescheduleTime.length === 5 ? rescheduleTime + ':00' : rescheduleTime,
        reason: rescheduleReason,
      });
      showToast('Jadwal booking berhasil dipindahkan!', 'success');
      setRescheduleModalOpen(false);
      setDetailModalOpen(false);
      fetchRangeBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengubah jadwal', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Month grid helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Kalender & Alokasi Jadwal
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Manajemen slot workshop & home service dengan prioritas FIFO
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View Mode Toggle */}
          <div className="flex p-1 rounded-lg bg-card-bg border border-border text-xs">
            <button
              onClick={() => setViewMode('DAY')}
              className={`px-3 py-1 rounded font-label font-medium transition-colors ${
                viewMode === 'DAY' ? 'bg-primary text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Harian
            </button>
            <button
              onClick={() => setViewMode('WEEK')}
              className={`px-3 py-1 rounded font-label font-medium transition-colors ${
                viewMode === 'WEEK' ? 'bg-primary text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Mingguan
            </button>
            <button
              onClick={() => setViewMode('MONTH')}
              className={`px-3 py-1 rounded font-label font-medium transition-colors ${
                viewMode === 'MONTH' ? 'bg-primary text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Bulanan
            </button>
          </div>

          <Link
            to="/booking/new"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Booking</span>
          </Link>
        </div>
      </div>

      {/* FIFO Info Banner */}
      <div className="p-3.5 rounded-xl bg-card-bg-alt/80 border border-border/80 flex items-center justify-between gap-4 text-xs text-text-secondary">
        <div className="flex items-center gap-2.5">
          <Info className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>
            <strong className="text-text-primary">Aturan Penjadwalan FIFO:</strong> Booking yang
            dikonfirmasi lebih dahulu mendapatkan prioritas slot berikutnya yang tersedia untuk
            menghindari bentrok staf dan bay pengerjaan.
          </span>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-warning" /> Menunggu
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary" /> Sedang Dikerjakan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Selesai
          </span>
        </div>
      </div>

      {/* Calendar Navigation Bar */}
      <div className="p-4 rounded-xl bg-card-bg border border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrev}
            className="p-1.5 rounded-lg bg-card-bg-alt border border-border hover:bg-card-bg text-text-secondary hover:text-text-primary"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            className="p-1.5 rounded-lg bg-card-bg-alt border border-border hover:bg-card-bg text-text-secondary hover:text-text-primary"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={handleToday}
            className="px-3 py-1 rounded-lg bg-card-bg-alt border border-border hover:bg-card-bg text-xs font-label text-text-secondary hover:text-text-primary"
          >
            Hari Ini
          </button>
        </div>

        <h2 className="text-base font-heading font-bold text-text-primary">
          {viewMode === 'DAY'
            ? currentDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            : viewMode === 'WEEK'
            ? (() => {
                const ws = new Date(currentDate);
                ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
                const we = new Date(ws);
                we.setDate(ws.getDate() + 6);
                return `${ws.getDate()} ${monthNames[ws.getMonth()]} - ${we.getDate()} ${monthNames[we.getMonth()]} ${we.getFullYear()}`;
              })()
            : `${monthNames[month]} ${year}`}
        </h2>

        <div className="text-xs text-text-muted">
          {(() => {
            if (viewMode === 'DAY') {
              const iso = getLocalIsoDate(currentDate);
              return bookings.filter((b) => b.bookingDate === iso).length;
            }
            if (viewMode === 'WEEK') {
              const ws = new Date(currentDate);
              ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
              const we = new Date(ws);
              we.setDate(ws.getDate() + 6);
              const startIso = getLocalIsoDate(ws);
              const endIso = getLocalIsoDate(we);
              return bookings.filter((b) => b.bookingDate >= startIso && b.bookingDate <= endIso).length;
            }
            return bookings.length;
          })()} Booking Terdata
        </div>
      </div>

      {/* MONTH VIEW */}
      {viewMode === 'MONTH' && (
        <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 border-b border-border text-center text-xs font-label font-semibold text-text-muted py-2.5 bg-card-bg-alt/50">
            <span>Minggu</span>
            <span>Senin</span>
            <span>Selasa</span>
            <span>Rabu</span>
            <span>Kamis</span>
            <span>Jumat</span>
            <span>Sabtu</span>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-border/60">
            {/* Empty cells before month start */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[110px] bg-card-bg-alt/20 p-2" />
            ))}

            {/* Days in Month */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayBookings = bookings.filter((b) => b.bookingDate === dateStr);
              const isToday = getLocalIsoDate() === dateStr;

              return (
                <div
                  key={dateStr}
                  className={`min-h-[110px] p-2 flex flex-col justify-between transition-colors ${
                    isToday ? 'bg-primary/16' : 'hover:bg-card-bg-alt/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`text-xs font-heading font-bold px-1.5 py-0.5 rounded ${
                        isToday
                          ? 'bg-primary text-white font-bold'
                          : 'text-text-secondary'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayBookings.length > 0 && (
                      <span className="text-[10px] text-text-muted">
                        {dayBookings.length} unit
                      </span>
                    )}
                  </div>

                  {/* Booking Badges in Cell */}
                  <div className="space-y-1 overflow-y-auto max-h-[85px]">
                    {dayBookings.map((b) => (
                      <div
                        key={b.id}
                        onClick={() => {
                          setSelectedBooking(b);
                          setDetailModalOpen(true);
                        }}
                        className={`px-2 py-1 rounded text-[11px] font-label font-medium truncate cursor-pointer border ${
                          b.status === 'DONE'
                            ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                            : b.status === 'IN_PROGRESS'
                            ? 'bg-primary/18 border-primary/30 text-primary'
                            : b.status === 'CANCELLED'
                            ? 'bg-danger/20 border-danger/45 text-danger'
                            : 'bg-warning/20 border-warning/45 text-warning'
                        }`}
                        title={`${b.customerName} - ${b.vehicleBrand} ${b.vehicleModel} (${b.packageName})`}
                      >
                        <span className="font-mono text-[10px] mr-1 opacity-75">
                          {b.startTime ? b.startTime.substring(0, 5) : ''}
                        </span>
                        <span>{String(b.customerName || '-').split(' ')[0]}</span>
                        <span className="text-[10px] opacity-75 ml-1">
                          • {b.vehicleBrand}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
            </div>
          </div>
        </div>
      )}

      {/* DAY & WEEK VIEW LISTING */}
      {viewMode !== 'MONTH' && (() => {
        const filteredList = bookings.filter((b) => {
          if (viewMode === 'DAY') return b.bookingDate === getLocalIsoDate(currentDate);
          const ws = new Date(currentDate);
          ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
          const we = new Date(ws);
          we.setDate(ws.getDate() + 6);
          return b.bookingDate >= getLocalIsoDate(ws) && b.bookingDate <= getLocalIsoDate(we);
        });
        return (
        <div className="rounded-xl bg-card-bg border border-border/80 p-6 space-y-4">
          <h3 className="text-sm font-heading font-semibold text-text-primary">
            Jadwal Booking Terdata ({filteredList.length} Sesi)
          </h3>
          <div className="space-y-3">
            {filteredList.length === 0 ? (
              <p className="text-xs text-text-muted py-8 text-center">
                Tidak ada jadwal booking pada rentang waktu ini.
              </p>
            ) : (
              filteredList.map((b) => (
                <div
                  key={b.id}
                  onClick={() => {
                    setSelectedBooking(b);
                    setDetailModalOpen(true);
                  }}
                  className="p-4 rounded-lg bg-card-bg-alt border border-border/80 hover:border-emerald-500/55 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-all"
                >
                  <div className="flex items-start gap-4">
                    <div className="text-center min-w-[70px] py-1 px-2 rounded bg-card-bg border border-border font-mono">
                      <span className="block text-xs font-bold text-text-primary">
                        {b.startTime ? b.startTime.substring(0, 5) : '09:00'}
                      </span>
                      <span className="block text-[10px] text-text-muted">{b.bookingDate}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-semibold text-text-primary text-sm">
                          {b.customerName}
                        </span>
                        <span className="text-xs text-text-muted">({b.customerPhone})</span>
                      </div>
                      <div className="text-xs text-text-secondary mt-1 flex items-center gap-2">
                        <span>
                          {b.vehicleBrand} {b.vehicleModel}
                        </span>
                        <LicensePlate plateNumber={b.vehiclePlateNumber} />
                        <span>• {b.packageName}</span>
                      </div>
                      <div className="text-[11px] text-text-muted mt-1">
                        Teknisi:{' '}
                        {b.assignedStaff && b.assignedStaff.length > 0
                          ? b.assignedStaff.map((s) => s.fullName).join(', ')
                          : 'Belum ada staf'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <StatusBadge status={b.status} />
                    <button
                      disabled={b.status === 'DONE'}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (b.status === 'DONE') return;
                        setSelectedBooking(b);
                        setRescheduleDate(b.bookingDate);
                        setRescheduleTime(b.startTime ? b.startTime.substring(0, 5) : '09:00');
                        setRescheduleReason('');
                        setRescheduleModalOpen(true);
                      }}
                      className="p-1.5 rounded bg-card-bg border border-border hover:border-warning/60 text-warning hover:bg-warning/18 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-card-bg"
                      title={b.status === 'DONE' ? 'Booking selesai tidak dapat dijadwalkan ulang' : 'Reschedule'}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        );
      })()}

      {/* DETAIL MODAL */}
      {selectedBooking && (
        <Modal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          title="Jadwal Booking"
          subtitle={`${selectedBooking.customerName} • ${selectedBooking.vehicleBrand} ${selectedBooking.vehicleModel}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center p-3 rounded-lg bg-card-bg-alt border border-border">
              <span className="text-text-muted">Status:</span>
              <StatusBadge status={selectedBooking.status} />
            </div>

            <div className="p-3 rounded-lg bg-card-bg-alt border border-border space-y-1">
              <div className="text-text-muted text-[10px]">Waktu & Lokasi</div>
              <div className="font-heading font-semibold text-text-primary text-sm">
                {selectedBooking.bookingDate} • {selectedBooking.startTime} WIB
              </div>
              <div className="text-text-secondary">
                {selectedBooking.location === 'WORKSHOP' ? 'Studio Workshop' : `Home Service: ${selectedBooking.homeServiceAddress || '-'}`}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-card-bg-alt border border-border space-y-1">
              <div className="text-text-muted text-[10px]">Paket & Teknisi</div>
              <div className="font-heading font-bold text-text-primary">
                {selectedBooking.packageName}
              </div>
              <div className="text-text-secondary">
                Teknisi Bertugas:{' '}
                {selectedBooking.assignedStaff && selectedBooking.assignedStaff.length > 0
                  ? selectedBooking.assignedStaff.map((s) => s.fullName).join(', ')
                  : 'Belum Ada Staf'}
              </div>
            </div>

            <div className="flex justify-between gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                disabled={selectedBooking.status === 'DONE'}
                title={selectedBooking.status === 'DONE' ? 'Booking selesai tidak dapat dijadwalkan ulang' : 'Atur Ulang Jadwal'}
                onClick={() => {
                  if (selectedBooking.status === 'DONE') return;
                  setRescheduleDate(selectedBooking.bookingDate);
                  setRescheduleTime(selectedBooking.startTime ? selectedBooking.startTime.substring(0, 5) : '09:00');
                  setRescheduleReason('');
                  setDetailModalOpen(false);
                  setRescheduleModalOpen(true);
                }}
              >
                Atur Ulang Jadwal
              </Button>
              <Button variant="primary" size="sm" onClick={() => setDetailModalOpen(false)}>
                Tutup
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* RESCHEDULE MODAL */}
      {selectedBooking && (
        <Modal
          isOpen={rescheduleModalOpen}
          onClose={() => setRescheduleModalOpen(false)}
          title="Pindahkan Jadwal"
          subtitle={`${selectedBooking.customerName} (${selectedBooking.vehicleBrand} ${selectedBooking.vehicleModel})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleRescheduleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Tanggal Baru *
              </label>
              <input
                type="date"
                required
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Jam Mulai Baru *
              </label>
              <input
                type="time"
                required
                value={rescheduleTime}
                onChange={(e) => setRescheduleTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Alasan Pemindahan Jadwal
              </label>
              <textarea
                rows={2}
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Konfirmasi dari pelanggan..."
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRescheduleModalOpen(false)}
                disabled={actionLoading}
              >
                Batal
              </Button>
              <Button variant="primary" size="sm" type="submit" loading={actionLoading}>
                Simpan Jadwal
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

