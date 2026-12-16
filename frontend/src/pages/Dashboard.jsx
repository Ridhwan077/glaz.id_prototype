import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Plus,
  Receipt,
  Car,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  ArrowRight,
  Loader2,
  Clock,
  MapPin,
  ShieldCheck,
  Check,
  Link2,
  Copy,
  MessageCircle,
} from 'lucide-react';
import { dashboardAPI, financeAPI, bookingLinkAPI } from '../services/api';
import LicensePlate from '../components/ui/LicensePlate';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseSubmitting, setExpenseSubmitting] = useState(false);

  // Generate link booking untuk customer
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [bookingLink, setBookingLink] = useState(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: '',
    category: 'Operasional',
    description: '',
    notes: '',
  });

  const navigate = useNavigate();
  const { showToast } = useToast();

  const fetchDashboard = async () => {
    try {
      const res = await dashboardAPI.getOwnerDashboard();
      setData(res.data);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!expenseForm.amount || !expenseForm.description) {
      showToast('Nominal dan deskripsi pengeluaran wajib diisi', 'warning');
      return;
    }

    setExpenseSubmitting(true);
    try {
      await financeAPI.createExpense({
        type: 'CASH_OUT',
        amount: parseFloat(expenseForm.amount),
        category: expenseForm.category,
        description: expenseForm.description,
        notes: expenseForm.notes,
        transactionDate: new Date().toISOString().split('T')[0],
      });
      showToast('Pengeluaran berhasil dicatat', 'success');
      setExpenseModalOpen(false);
      setExpenseForm({ amount: '', category: 'Operasional', description: '', notes: '' });
      fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mencatat pengeluaran', 'error');
    } finally {
      setExpenseSubmitting(false);
    }
  };

  const handleGenerateLink = async () => {
    setLinkBusy(true);
    try {
      const res = await bookingLinkAPI.create();
      const link = res.data || {};
      const url =
        link.publicUrl ||
        `${window.location.origin}${link.publicPath || `/booking/publik?token=${link.token || ''}`}`;
      setBookingLink({ ...link, url });
      setLinkCopied(false);
      setLinkModalOpen(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal membuat link booking', 'error');
    } finally {
      setLinkBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!bookingLink?.url) return;
    try {
      await navigator.clipboard.writeText(bookingLink.url);
      setLinkCopied(true);
      showToast('Link disalin ke clipboard', 'success');
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      showToast('Gagal menyalin otomatis — silakan salin manual.', 'warning');
    }
  };

  const formatRupiah = (val) => {
    if (val === undefined || val === null) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm font-label text-text-muted">Memuat data operasional studio...</p>
      </div>
    );
  }

  const {
    greeting,
    currentDateFormatted,
    summary,
    todaySchedules = [],
    activeSchedulesCount,
    financeSummary,
    importantNotes = [],
    operationalStatus,
    workshopReadiness,
  } = data || {};

  return (
    <div className="space-y-7">
      {/* 1. TOP HEADER & QUICK ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-heading font-bold text-text-primary tracking-tight">
            {greeting || 'Halo, Mas Jovanca & Mas Deandre'}
          </h1>
          <div className="flex items-center gap-2 mt-1.5 text-xs font-label text-text-secondary">
            <CalendarIcon className="w-3.5 h-3.5 opacity-70" />
            <span>{currentDateFormatted || 'Sabtu, 24 Oktober 2026'}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setExpenseModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-card-bg-alt hover:bg-card-bg border border-border-light text-xs font-label font-semibold text-text-primary transition-colors cursor-pointer"
          >
            <Receipt className="w-4 h-4 text-text-secondary" />
            <span>Catat Pengeluaran</span>
          </button>

          <button
            onClick={handleGenerateLink}
            disabled={linkBusy}
            title="Buat link formulir booking untuk customer"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-card-bg-alt hover:bg-card-bg border border-border-light text-xs font-label font-semibold text-text-primary transition-colors cursor-pointer disabled:opacity-50"
          >
            {linkBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Link2 className="w-4 h-4 text-text-secondary" />
            )}
            <span>Link Booking</span>
          </button>

          <Link
            to="/booking/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Booking Baru</span>
          </Link>
        </div>
      </div>

      {/* 2. OPERATIONAL SUMMARY (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: BOOKING HARI INI */}
        <div className="p-5 rounded-xl bg-card-bg-alt/90 border border-border/80 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-label font-semibold tracking-wider text-text-secondary uppercase">
              Booking Hari Ini
            </span>
            <Car className="w-4 h-4 text-text-muted" />
          </div>
          <div className="my-3">
            <span className="text-3xl font-heading font-bold text-text-primary">
              {summary?.todayBookingsTotal ?? 8}
            </span>
          </div>
          <div className="text-xs text-text-muted">
            <span>{summary?.todayBookingsStudio ?? 6} Studio</span>
            <span className="mx-1.5">•</span>
            <span>{summary?.todayBookingsHomeService ?? 2} Home Service</span>
          </div>
        </div>

        {/* Card 2: SEDANG DIKERJAKAN */}
        <div className="p-5 rounded-xl bg-card-bg-alt/90 border border-border/80 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-label font-semibold tracking-wider text-text-secondary uppercase">
              Sedang Dikerjakan
            </span>
            <Wrench className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="my-3">
            <span className="text-3xl font-heading font-bold text-text-primary">
              {summary?.inProgressCount ?? 4}
            </span>
          </div>
          <div className="text-xs text-text-muted">
            {summary?.inProgressNote || 'Dalam proses treatment'}
          </div>
        </div>

        {/* Card 3: SELESAI HARI INI */}
        <div className="p-5 rounded-xl bg-card-bg-alt/90 border border-border/80 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-label font-semibold tracking-wider text-text-secondary uppercase">
              Selesai Hari Ini
            </span>
            <ShieldCheck className="w-4 h-4 text-text-muted" />
          </div>
          <div className="my-3">
            <span className="text-3xl font-heading font-bold text-text-primary">
              {summary?.doneTodayCount ?? 5}
            </span>
          </div>
          <div className="text-xs text-text-muted">
            {summary?.doneTodayNote || 'Siap serah terima unit'}
          </div>
        </div>

        {/* Card 4: PERLU TINDAK LANJUT */}
        <div className="p-5 rounded-xl bg-card-bg-alt/90 border border-border/80 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-label font-semibold tracking-wider text-text-secondary uppercase">
              Perlu Tindak Lanjut
            </span>
            <AlertTriangle className="w-4 h-4 text-warning" />
          </div>
          <div className="my-3 flex items-center gap-3">
            <span className="text-3xl font-heading font-bold text-text-primary">
              {summary?.followUpCount ?? 2}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-label font-medium bg-warning/24 text-warning border border-warning/45">
              Perhatian
            </span>
          </div>
          <div className="text-xs text-text-muted">
            <span>{summary?.unassignedStaffCount ?? 1} Belum ada staf</span>
            <span className="mx-1.5">•</span>
            <span>{summary?.rescheduledCount ?? 1} Reschedule</span>
          </div>
        </div>
      </div>

      {/* 3. JADWAL LAYANAN HARI INI TABLE */}
      <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden shadow-sm">
        {/* Table Title Bar */}
        <div className="px-6 py-4 border-b border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-heading font-semibold text-text-primary">
              Jadwal Layanan Hari Ini
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Pantauan alokasi pengerjaan unit aktif & kunjungan pelanggan
            </p>
          </div>
          <div>
            <span className="px-3 py-1 rounded bg-card-bg border border-border text-xs font-label text-text-secondary">
              Total {activeSchedulesCount || todaySchedules.length} Jadwal Aktif
            </span>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                <th className="py-3.5 px-6">Jam Layanan</th>
                <th className="py-3.5 px-6">Pelanggan & Kontak</th>
                <th className="py-3.5 px-6">Kendaraan</th>
                <th className="py-3.5 px-6">Paket Layanan</th>
                <th className="py-3.5 px-6">Staf Bertugas</th>
                <th className="py-3.5 px-6">Lokasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50 text-sm">
              {todaySchedules.map((schedule) => {
                const hasStaff = schedule.assignedStaff && schedule.assignedStaff.length > 0;
                const staffNames = hasStaff
                  ? schedule.assignedStaff.map((s) => s.fullName).join(' & ')
                  : null;

                const timeStart = schedule.startTime ? schedule.startTime.substring(0, 5) : '09:00';
                // Calculate end time
                const [h, m] = timeStart.split(':').map(Number);
                const durHours = schedule.estimatedDurationHours || 3;
                const endH = Math.floor(h + durHours) % 24;
                const endM = Math.floor(m + (durHours % 1) * 60) % 60;
                const timeEnd = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

                return (
                  <tr
                    key={schedule.id}
                    onClick={() => navigate(`/booking/${schedule.id}`)}
                    className="hover:bg-card-bg/60 transition-colors cursor-pointer"
                  >
                    {/* Jam Layanan */}
                    <td className="py-4 px-6 font-mono text-xs text-text-primary whitespace-nowrap">
                      {timeStart} – {timeEnd}
                    </td>

                    {/* Pelanggan & Kontak */}
                    <td className="py-4 px-6">
                      <div className="font-heading font-medium text-text-primary">
                        {schedule.customerName}
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">
                        {schedule.customerPhone}
                      </div>
                    </td>

                    {/* Kendaraan */}
                    <td className="py-4 px-6">
                      <div className="font-heading font-medium text-text-primary">
                        {schedule.vehicleBrand} {schedule.vehicleModel}
                      </div>
                      <div className="mt-1">
                        <LicensePlate plateNumber={schedule.vehiclePlateNumber} />
                      </div>
                    </td>

                    {/* Paket Layanan */}
                    <td className="py-4 px-6 max-w-xs">
                      <div className="font-heading font-medium text-text-primary text-xs leading-snug">
                        {schedule.packageName}
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        {schedule.warrantyDuration
                          ? `Garansi ${schedule.warrantyDuration}`
                          : schedule.notes || 'Treatment Detail'}
                      </div>
                    </td>

                    {/* Staf Bertugas */}
                    <td className="py-4 px-6 whitespace-nowrap">
                      {hasStaff ? (
                        <span className="text-xs text-text-secondary font-medium">
                          {staffNames}
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-label font-medium bg-notice-badge-bg text-notice-badge-text border border-notice-badge-border">
                          Belum Ada Staf
                        </span>
                      )}
                    </td>

                    {/* Lokasi */}
                    <td className="py-4 px-6 text-xs text-text-secondary whitespace-nowrap">
                      {schedule.location === 'WORKSHOP'
                        ? 'Studio'
                        : schedule.homeServiceAddress || 'Home Service'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. BOTTOM DUAL PANELS: KEUANGAN & CATATAN PENTING */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel Kiri: Ringkasan Keuangan Hari Ini */}
        <div className="p-6 rounded-xl bg-card-bg-alt/70 border border-border/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-border/60">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-heading font-semibold text-text-primary">
                  Ringkasan Keuangan Hari Ini
                </h3>
              </div>
              <span className="text-xs font-label text-text-muted">Kas & Bank Masuk</span>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-5">
              <div className="p-4 rounded-lg bg-card-bg border border-border/60">
                <span className="text-[11px] font-label text-text-muted block mb-1">
                  Pemasukan Hari Ini
                </span>
                <span className="text-xl font-heading font-bold text-emerald-400">
                  {formatRupiah(financeSummary?.incomeToday ?? 0)}
                </span>
              </div>

              <div className="p-4 rounded-lg bg-card-bg border border-border/60">
                <span className="text-[11px] font-label text-text-muted block mb-1">
                  Pengeluaran Hari Ini
                </span>
                <span className="text-xl font-heading font-bold text-text-primary">
                  {formatRupiah(financeSummary?.expenseToday ?? 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-4 border-t border-border/40">
            <Link
              to="/finance"
              className="inline-flex items-center gap-1.5 text-xs font-label font-semibold text-text-secondary hover:text-emerald-400 transition-colors"
            >
              <span>Lihat Keuangan Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Panel Kanan: Catatan Penting Hari Ini */}
        <div className="p-6 rounded-xl bg-card-bg-alt/70 border border-border/80 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-border/60">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-warning" />
                <h3 className="text-sm font-heading font-semibold text-text-primary">
                  Catatan Penting Hari Ini
                </h3>
              </div>
              <span className="text-xs font-label text-text-muted">Pembaruan Terbaru</span>
            </div>

            <div className="space-y-3 mt-5">
              {importantNotes.map((note, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-lg bg-notice-warning-bg border border-notice-warning-border flex items-start gap-3"
                >
                  <CalendarIcon className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-heading font-semibold text-notice-warning-text leading-snug">
                      {note.title}
                    </h4>
                    <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">
                      {note.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-5 mt-4 border-t border-border/40 flex items-center justify-between text-[11px] text-text-muted font-label">
            <span>{operationalStatus || 'Semua operasional studio berjalan sesuai jadwal'}</span>
            <span className="font-semibold text-text-secondary">
              {workshopReadiness || 'Kesiapan Workshop 100%'}
            </span>
          </div>
        </div>
      </div>

      {/* MODAL: CATAT PENGELUARAN */}
      <Modal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Catat Pengeluaran Studio"
        subtitle="Mencatat cash out operasional secara akurat ke buku kas"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleExpenseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nominal Pengeluaran (Rp) *
            </label>
            <input
              type="number"
              required
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
              placeholder="Contoh: 450000"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Kategori Pengeluaran
            </label>
            <select
              value={expenseForm.category}
              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="Operasional">Operasional Studio</option>
              <option value="Bahan Baku & Chemical">Bahan Baku & Chemical (Polishing, Pad, Towel)</option>
              <option value="Uang Jalan & Transport">Uang Jalan & Transport (Home Service)</option>
              <option value="Konsumsi & Logistik">Konsumsi & Logistik Tim</option>
              <option value="Listrik, Air & Utilitas">Listrik, Air & Utilitas</option>
              <option value="Maintenance Alat">Perbaikan & Maintenance Alat</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Deskripsi Pengeluaran *
            </label>
            <input
              type="text"
              required
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
              placeholder="Contoh: Pembelian pad polishing & masking tape 3M"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Catatan Tambahan
            </label>
            <textarea
              rows={2}
              value={expenseForm.notes}
              onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
              placeholder="Opsional: Toko tempat beli, nomor bon, dsb"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExpenseModalOpen(false)}
              disabled={expenseSubmitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={expenseSubmitting}>
              Simpan Pengeluaran
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Link Booking untuk Customer"
        subtitle="Kirim link ini ke customer agar mereka mengisi form booking sendiri."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-lg bg-card-bg-alt border border-border space-y-1.5">
            <span className="text-text-muted text-[11px] block">Tautan formulir:</span>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                readOnly
                value={bookingLink?.url || ''}
                onFocus={(e) => e.target.select()}
                className="flex-1 px-3 py-2 rounded-lg bg-input-bg border border-input-border text-[11px] font-mono text-text-primary focus:outline-none"
              />
              <Button
                variant="outline"
                size="sm"
                icon={linkCopied ? Check : Copy}
                onClick={handleCopyLink}
              >
                {linkCopied ? 'Tersalin' : 'Salin'}
              </Button>
            </div>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-text-muted leading-relaxed">
            <Clock className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            <span>
              Berlaku {bookingLink?.expiresInMinutes || 0} menit dan hanya bisa dipakai sekali.
              {bookingLink?.expiresAt && (
                <> Kedaluwarsa: {new Date(bookingLink.expiresAt).toLocaleString('id-ID')}.</>
              )}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-3 border-t border-border">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Halo! Silakan isi formulir booking GLAZ.ID melalui tautan berikut: ${bookingLink?.url || ''}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/45 text-emerald-500 hover:bg-emerald-500/16 text-xs font-label font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Bagikan via WhatsApp
            </a>
            <Button variant="outline" size="sm" onClick={() => setLinkModalOpen(false)}>
              Tutup
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

