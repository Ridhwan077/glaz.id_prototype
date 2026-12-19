import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Plus,
  Receipt,
  Car,
  Wrench,
  AlertTriangle,
  Wallet,
  ArrowRight,
  Loader2,
  Clock,
  ShieldCheck,
  Check,
  Link2,
  Copy,
  MessageCircle,
  Inbox,
  X,
  RefreshCw,
} from 'lucide-react';
import { dashboardAPI, financeAPI, bookingLinkAPI, bookingRequestAPI, serviceAPI, staffAPI, appSettingAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { numberSetting, formatTimeRange, getLocalIsoDate } from '../utils/bookingHelpers';
import LicensePlate from '../components/ui/LicensePlate';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseSubmitting, setExpenseSubmitting] = useState(false);

  // Generate link booking untuk customer
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [bookingLink, setBookingLink] = useState(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Antrean customer (dari form booking publik)
  const [queue, setQueue] = useState([]);
  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [queueItem, setQueueItem] = useState(null);
  const [queueSubmitting, setQueueSubmitting] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [masterPackages, setMasterPackages] = useState([]);
  const [masterStaff, setMasterStaff] = useState([]);
  const [travelCfg, setTravelCfg] = useState({ freeKm: 10, travelRate: 7000 });
  const [queueForm, setQueueForm] = useState({
    packageId: '',
    bookingDate: '',
    startTime: '09:00',
    location: 'WORKSHOP',
    homeServiceAddress: '',
    serviceArea: '',
    distanceKm: '',
    travelFee: '',
    notes: '',
    staffIds: [],
  });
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
    } catch {
      showToast('Gagal memuat data dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchQueue = useCallback(async () => {
    try {
      const r = await bookingRequestAPI.getQueue();
      setQueue(r.data || []);
    } catch {
      showToast('Gagal memuat antrean customer', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    fetchQueue();
    Promise.all([
      serviceAPI.getPackages().catch(() => ({ data: [] })),
      staffAPI.getAll().catch(() => ({ data: [] })),
      appSettingAPI.getAll().catch(() => ({ data: [] })),
    ]).then(([p, s, cfg]) => {
      setMasterPackages(p.data || []);
      setMasterStaff(s.data || []);
      const map = Object.fromEntries((cfg.data || []).map((x) => [x.settingKey, x.settingValue]));
      setTravelCfg({
        freeKm: numberSetting(map, 'free_km', 10),
        travelRate: numberSetting(map, 'travel_rate_per_km', 7000),
      });
    });
  }, [fetchQueue]);

  // Uang jalan otomatis untuk antrean Home Service
  useEffect(() => {
    if (queueForm.location !== 'HOME_SERVICE') return;
    const km = parseFloat(queueForm.distanceKm);
    const auto =
      Number.isFinite(km) && km > travelCfg.freeKm
        ? Math.round((km - travelCfg.freeKm) * travelCfg.travelRate)
        : 0;
    setQueueForm((prev) =>
      prev.travelFee === String(auto) ? prev : { ...prev, travelFee: String(auto) }
    );
  }, [queueForm.distanceKm, queueForm.location, travelCfg]);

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
        transactionDate: getLocalIsoDate(),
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

  const openQueueModal = (item) => {
    setQueueItem(item);
    setQueueForm({
      packageId: item.packageId ? String(item.packageId) : '',
      bookingDate: item.preferredDate || '',
      startTime: item.preferredTime ? String(item.preferredTime).substring(0, 5) : '09:00',
      location: item.location || 'WORKSHOP',
      homeServiceAddress: item.homeServiceAddress || '',
      serviceArea: item.serviceArea || '',
      distanceKm: '',
      travelFee: '',
      notes: item.notes || '',
      staffIds: [],
    });
    setQueueModalOpen(true);
  };

  const handleConfirmQueue = async (e) => {
    e.preventDefault();
    if (!queueForm.packageId) {
      showToast('Pilih paket layanan resmi terlebih dahulu', 'warning');
      return;
    }
    setQueueSubmitting(true);
    try {
      const km = parseFloat(queueForm.distanceKm);
      const isHome = queueForm.location === 'HOME_SERVICE';
      const payload = {
        packageId: Number(queueForm.packageId),
        bookingDate: queueForm.bookingDate || undefined,
        startTime: queueForm.startTime
          ? queueForm.startTime.length === 5
            ? queueForm.startTime + ':00'
            : queueForm.startTime
          : undefined,
        location: queueForm.location,
        homeServiceAddress: isHome ? queueForm.homeServiceAddress : undefined,
        serviceArea: isHome ? queueForm.serviceArea : undefined,
        distanceKm: isHome && Number.isFinite(km) ? km : undefined,
        travelFee: isHome && queueForm.travelFee !== '' ? parseFloat(queueForm.travelFee) : undefined,
        notes: queueForm.notes || undefined,
        staffIds: queueForm.staffIds,
      };
      await bookingRequestAPI.confirm(queueItem.id, payload);
      showToast('Antrean dikonfirmasi — booking berhasil dibuat', 'success');
      setQueueModalOpen(false);
      fetchQueue();
      fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengonfirmasi antrean', 'error');
    } finally {
      setQueueSubmitting(false);
    }
  };

  const handleRejectQueue = async () => {
    if (!rejectTarget) return;
    setQueueSubmitting(true);
    try {
      await bookingRequestAPI.reject(rejectTarget.id);
      showToast('Antrean diabaikan', 'success');
      setRejectTarget(null);
      fetchQueue();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengabaikan antrean', 'error');
    } finally {
      setQueueSubmitting(false);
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
            {user?.fullName ? `Halo, ${user.fullName}` : greeting || 'Halo'}
          </h1>
          <div className="flex items-center gap-2 mt-1.5 text-xs font-label text-text-secondary">
            <CalendarIcon className="w-3.5 h-3.5 opacity-70" />
            <span>
              {currentDateFormatted ||
                new Date().toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
            </span>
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

      {/* 2. OPERATIONAL SUMMARY (4 CARDS) — horizontal scroll di HP agar panel penting tetap tinggi di layar */}
      <div className="flex gap-4 overflow-x-auto pb-2 snap-x [&>*]:min-w-[260px] [&>*]:snap-start sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:pb-0 sm:[&>*]:min-w-0">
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
              {summary?.todayBookingsTotal ?? 0}
            </span>
          </div>
          <div className="text-xs text-text-muted">
            <span>{summary?.todayBookingsStudio ?? 0} Studio</span>
            <span className="mx-1.5">•</span>
            <span>{summary?.todayBookingsHomeService ?? 0} Home Service</span>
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
              {summary?.inProgressCount ?? 0}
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
              {summary?.doneTodayCount ?? 0}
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
              {summary?.followUpCount ?? 0}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-label font-medium bg-warning/24 text-warning border border-warning/45">
              Perhatian
            </span>
          </div>
          <div className="text-xs text-text-muted">
            <span>{summary?.unassignedStaffCount ?? 0} Belum ada staf</span>
            <span className="mx-1.5">•</span>
            <span>{summary?.rescheduledCount ?? 0} Reschedule</span>
          </div>
        </div>
      </div>

      {/* 2b. ANTREAN CUSTOMER (dari form booking publik) */}
      <div className="rounded-xl bg-card-bg border border-primary/30 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-border/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Inbox className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-base font-heading font-semibold text-text-primary">
                Antrean Customer
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                Permintaan booking dari link publik — tinjau, edit, lalu konfirmasi
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className={`px-3 py-1 rounded text-xs font-label border ${
                queue.length > 0
                  ? 'bg-warning/24 text-warning border-warning/45'
                  : 'bg-card-bg-alt text-text-muted border-border'
              }`}
            >
              {queue.length} menunggu
            </span>
            <button
              onClick={fetchQueue}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border bg-card-bg text-xs font-label text-text-secondary hover:text-text-primary cursor-pointer"
              title="Muat ulang antrean"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang
            </button>
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-text-muted">
            Belum ada permintaan dari form publik.
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {queue.map((q) => (
              <div
                key={q.id}
                className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-heading font-semibold text-text-primary">
                    {q.customerName}{' '}
                    <span className="text-text-muted font-mono text-xs">• {q.customerPhone}</span>
                  </div>
                  <div className="text-xs text-text-secondary">
                    {q.vehicleBrand} {q.vehicleModel} ({q.vehicleSize})
                    {q.vehiclePlateNumber && ` • ${q.vehiclePlateNumber}`}
                  </div>
                  <div className="text-xs">
                    <span className="text-text-muted">Paket dipilih: </span>
                    <strong className="text-text-primary">
                      {q.packageName ||
                        masterPackages.find((p) => p.id === q.packageId)?.name ||
                        'Belum dipilih'}
                    </strong>
                  </div>
                  <div className="text-[11px] text-text-muted">
                    {q.preferredDate || '-'}
                    {q.preferredTime ? ` ${String(q.preferredTime).substring(0, 5)}` : ''} •{' '}
                    {q.location === 'HOME_SERVICE' ? 'Home Service' : 'Studio'}
                    {q.serviceRequest && ` • ${q.serviceRequest}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => openQueueModal(q)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-light text-white text-xs font-label font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Edit & Konfirmasi
                  </button>
                  <button
                    onClick={() => setRejectTarget(q)}
                    className="p-1.5 rounded bg-card-bg border border-border text-danger hover:bg-danger/18 cursor-pointer"
                    title="Abaikan antrean"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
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
              {todaySchedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-text-muted">
                    Tidak ada jadwal layanan untuk hari ini.
                  </td>
                </tr>
              ) : (
              todaySchedules.map((schedule) => {
                const hasStaff = schedule.assignedStaff && schedule.assignedStaff.length > 0;
                const staffNames = hasStaff
                  ? schedule.assignedStaff.map((s) => s.fullName).join(' & ')
                  : null;

                const timeRange = formatTimeRange(
                  schedule.startTime,
                  schedule.estimatedDurationHours || 3
                );

                return (
                  <tr
                    key={schedule.id}
                    onClick={() => navigate(`/booking/${schedule.id}`)}
                    className="hover:bg-card-bg/60 transition-colors cursor-pointer"
                  >
                    {/* Jam Layanan */}
                    <td className="py-4 px-6 font-mono text-xs text-text-primary whitespace-nowrap">
                      {timeRange}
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
              }))}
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
              min="1"
              max="10000000000"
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

      {/* KONFIRMASI ANTREAN CUSTOMER */}
      <Modal
        isOpen={queueModalOpen}
        onClose={() => setQueueModalOpen(false)}
        title="Konfirmasi Antrean Customer"
        subtitle={
          queueItem
            ? `${queueItem.customerName} • ${queueItem.vehicleBrand} ${queueItem.vehicleModel}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConfirmQueue} className="space-y-4">
          <div className="p-3 rounded-lg bg-card-bg-alt border border-border text-xs space-y-0.5">
            <div className="text-text-muted">Permintaan dari pelanggan:</div>
            <div className="text-text-primary font-medium">
              {queueItem?.vehicleBrand} {queueItem?.vehicleModel} ({queueItem?.vehicleSize})
              {queueItem?.vehiclePlateNumber ? ` • ${queueItem.vehiclePlateNumber}` : ''}
            </div>
            <div className="text-text-secondary">
              Paket pilihan customer:{' '}
              <strong className="text-text-primary">
                {queueItem?.packageName ||
                  masterPackages.find((p) => p.id === queueItem?.packageId)?.name ||
                  '—'}
              </strong>
            </div>
            <div className="text-text-secondary">
              {queueItem?.preferredDate || '-'}
              {queueItem?.preferredTime ? ` ${String(queueItem.preferredTime).substring(0, 5)}` : ''}
              {queueItem?.serviceRequest ? ` • ${queueItem.serviceRequest}` : ''}
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Paket Layanan Resmi *
            </label>
            <select
              required
              value={queueForm.packageId}
              onChange={(e) => setQueueForm({ ...queueForm, packageId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="">— Pilih paket —</option>
              {masterPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.categoryName ? ` (${p.categoryName})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Tanggal
              </label>
              <input
                type="date"
                value={queueForm.bookingDate}
                onChange={(e) => setQueueForm({ ...queueForm, bookingDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Jam
              </label>
              <input
                type="time"
                value={queueForm.startTime}
                onChange={(e) => setQueueForm({ ...queueForm, startTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Tempat Pengerjaan
            </label>
            <div className="flex gap-2">
              {[
                { v: 'WORKSHOP', l: 'Di Studio' },
                { v: 'HOME_SERVICE', l: 'Home Service' },
              ].map((o) => (
                <button
                  type="button"
                  key={o.v}
                  onClick={() => setQueueForm({ ...queueForm, location: o.v })}
                  className={`flex-1 px-3 py-2 rounded-lg border text-xs font-label font-semibold cursor-pointer ${
                    queueForm.location === o.v
                      ? 'bg-primary text-white border-primary'
                      : 'bg-card-bg-alt text-text-secondary border-border'
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>

          {queueForm.location === 'HOME_SERVICE' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Alamat
                </label>
                <input
                  type="text"
                  value={queueForm.homeServiceAddress}
                  onChange={(e) => setQueueForm({ ...queueForm, homeServiceAddress: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Wilayah
                </label>
                <input
                  type="text"
                  value={queueForm.serviceArea}
                  onChange={(e) => setQueueForm({ ...queueForm, serviceArea: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Jarak (km)
                </label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={queueForm.distanceKm}
                  onChange={(e) => setQueueForm({ ...queueForm, distanceKm: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Uang Jalan (otomatis, bisa diubah)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100000000"
                  value={queueForm.travelFee}
                  onChange={(e) => setQueueForm({ ...queueForm, travelFee: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Penugasan Teknisi (opsional)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {masterStaff.map((s) => {
                const sel = queueForm.staffIds.includes(s.id);
                return (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() =>
                      setQueueForm({
                        ...queueForm,
                        staffIds: sel
                          ? queueForm.staffIds.filter((x) => x !== s.id)
                          : [...queueForm.staffIds, s.id],
                      })
                    }
                    className={`px-3 py-2 rounded-lg border text-xs text-left cursor-pointer ${
                      sel
                        ? 'bg-primary/16 border-primary text-text-primary'
                        : 'bg-card-bg-alt border-border text-text-secondary'
                    }`}
                  >
                    {s.fullName}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-text-muted mt-1.5">
              Biarkan kosong bila ingin staff mengambil sendiri nanti.
            </p>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Catatan
            </label>
            <textarea
              rows={2}
              value={queueForm.notes}
              onChange={(e) => setQueueForm({ ...queueForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setQueueModalOpen(false)}
              disabled={queueSubmitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={queueSubmitting} icon={Check}>
              Konfirmasi &amp; Buat Booking
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleRejectQueue}
        title="Abaikan Antrean"
        message={`Abaikan permintaan dari ${rejectTarget?.customerName}? Data antrean akan dihapus dan booking tidak dibuat.`}
        confirmText="Abaikan"
        variant="danger"
        loading={queueSubmitting}
      />
    </div>
  );
}

