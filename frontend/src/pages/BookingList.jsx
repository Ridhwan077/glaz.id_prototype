import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  RefreshCw,
  FileText,
  Receipt,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { bookingAPI, staffAPI } from '../services/api';
import LicensePlate from '../components/ui/LicensePlate';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Button from '../components/ui/Button';
import ExportButtons from '../components/ui/ExportButtons';
import { useToast } from '../components/ui/Toast';
import { exportToExcel, exportToPdf, generateBookingInvoice, fileStamp, tanggal, jam, rupiah } from '../utils/exportUtils';

const STATUS_LABEL = {
  PENDING: 'Menunggu',
  SCHEDULED: 'Terjadwal',
  IN_PROGRESS: 'Sedang Dikerjakan',
  DONE: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

const STATUS_ORDER = { PENDING: 0, SCHEDULED: 1, IN_PROGRESS: 2, DONE: 3, CANCELLED: 4 };

export default function BookingList() {
  const [bookings, setBookings] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [staffFilter, setStaffFilter] = useState('');

  // Modals
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Reschedule Form
  const [rescheduleForm, setRescheduleForm] = useState({
    newDate: '',
    newStartTime: '09:00',
    reason: '',
  });

  // Pagination (keeps the table short instead of one very long scroll)
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [exportBusy, setExportBusy] = useState('');
  const [invoiceBusy, setInvoiceBusy] = useState(null);
  const [sortBy, setSortBy] = useState('status');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [doneConfirmTarget, setDoneConfirmTarget] = useState(null);

  const { showToast } = useToast();
  const navigate = useNavigate();
  const { id: routeBookingId } = useParams();

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (dateFilter) params.date = dateFilter;
      if (staffFilter) params.staffId = staffFilter;

      const res = await bookingAPI.getAll(params);
      setBookings(res.data || []);
    } catch {
      showToast('Gagal memuat daftar booking', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    staffAPI.getAll().then((res) => setStaffList(res.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBookings();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter, dateFilter, staffFilter]);

  // Reset to the first page and clear stale selections whenever the filters change.
  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [search, statusFilter, dateFilter, staffFilter]);

  // Open detail modal when navigating directly to /booking/:id.
  useEffect(() => {
    if (!routeBookingId) return;
    bookingAPI
      .getById(routeBookingId)
      .then((res) => {
        if (res.data) {
          setSelectedBooking(res.data);
          setDetailModalOpen(true);
        }
      })
      .catch(() => {
        showToast('Detail booking tidak ditemukan', 'error');
      });
  }, [routeBookingId, showToast]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      await bookingAPI.updateStatus(id, newStatus);
      showToast(
        newStatus === 'DONE'
          ? 'Status berhasil diubah ke SELESAI. Transaksi Cash In otomatis tercatat!'
          : `Status booking berhasil diperbarui ke ${STATUS_LABEL[newStatus] || newStatus}`,
        'success'
      );
      fetchBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengubah status', 'error');
    }
  };

  const handleConfirmMarkDone = async () => {
    if (!doneConfirmTarget) return;
    setActionLoading(true);
    try {
      await handleStatusChange(doneConfirmTarget.id, 'DONE');
      setDoneConfirmTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenReschedule = (b) => {
    if (b.status === 'DONE') {
      showToast('Booking yang sudah selesai (DONE) tidak dapat dijadwalkan ulang', 'error');
      return;
    }
    setSelectedBooking(b);
    setRescheduleForm({
      newDate: b.bookingDate,
      newStartTime: b.startTime ? b.startTime.substring(0, 5) : '09:00',
      reason: '',
    });
    setRescheduleModalOpen(true);
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;

    setActionLoading(true);
    try {
      await bookingAPI.reschedule(selectedBooking.id, {
        newDate: rescheduleForm.newDate,
        newStartTime: rescheduleForm.newStartTime.length === 5 ? rescheduleForm.newStartTime + ':00' : rescheduleForm.newStartTime,
        reason: rescheduleForm.reason,
      });
      showToast('Jadwal booking berhasil diubah (Rescheduled)', 'success');
      setRescheduleModalOpen(false);
      fetchBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengatur ulang jadwal', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBooking = async () => {
    if (!selectedBooking) return;
    setActionLoading(true);
    try {
      await bookingAPI.delete(selectedBooking.id);
      showToast('Booking berhasil dihapus', 'success');
      setDeleteModalOpen(false);
      fetchBookings();
    } catch (err) {
      showToast(
        err.response?.data?.message ||
          'Booking berstatus "Selesai" tidak dapat dihapus. Hanya booking yang belum selesai yang bisa dihapus.',
        'error'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setActionLoading(true);
    try {
      const results = await Promise.allSettled(selectedIds.map((id) => bookingAPI.delete(id)));
      const ok = results.filter((r) => r.status === 'fulfilled').length;
      const fail = results.length - ok;

      if (fail === 0) {
        showToast(`${ok} booking berhasil dihapus.`, 'success');
      } else if (ok === 0) {
        showToast('Tidak ada yang dihapus — booking berstatus "Selesai" tidak dapat dihapus.', 'error');
      } else {
        showToast(
          `${ok} booking berhasil dihapus. ${fail} booking berstatus "Selesai" tidak dapat dihapus.`,
          'warning'
        );
      }

      setSelectedIds([]);
      setBulkDeleteOpen(false);
      fetchBookings();
    } catch {
      showToast('Gagal menghapus booking terpilih', 'error');
      fetchBookings();
    } finally {
      setActionLoading(false);
    }
  };

  const formatRupiah = (val) => {
    if (!val) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  // Urutkan berdasarkan status (default), lalu slicing per halaman.
  const sortedBookings = [...bookings].sort((a, b) => {
    if (sortBy === 'status') {
      const pa = STATUS_ORDER[a.status] ?? 99;
      const pb = STATUS_ORDER[b.status] ?? 99;
      if (pa !== pb) return pa - pb;
      return String(a.bookingDate).localeCompare(String(b.bookingDate));
    }
    if (sortBy === 'date_desc') return String(b.bookingDate).localeCompare(String(a.bookingDate));
    if (sortBy === 'date_asc') return String(a.bookingDate).localeCompare(String(b.bookingDate));
    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(sortedBookings.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = sortedBookings.slice(startIndex, startIndex + pageSize);
  const pageIds = pageRows.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])]
    );
  };

  const bookingColumns = [
    { header: 'Tanggal', value: (r) => tanggal(r.bookingDate) },
    { header: 'Jam Mulai', value: (r) => jam(r.startTime) },
    { header: 'Nama Pelanggan', key: 'customerName' },
    { header: 'No. HP', key: 'customerPhone' },
    { header: 'Kendaraan', value: (r) => `${r.vehicleBrand || ''} ${r.vehicleModel || ''}`.trim() },
    { header: 'Plat Nomor', key: 'vehiclePlateNumber' },
    { header: 'Ukuran', key: 'vehicleSize' },
    { header: 'Paket Layanan', key: 'packageName' },
    { header: 'Lokasi', value: (r) => (r.location === 'HOME_SERVICE' ? 'Home Service' : 'Workshop') },
    {
      header: 'Staf Teknisi',
      value: (r) =>
        r.assignedStaff?.length
          ? r.assignedStaff.map((s) => s.fullName).join(', ')
          : 'Belum ada staf',
    },
    { header: 'Harga Final', value: (r) => rupiah(r.finalPrice) },
    { header: 'Pembayaran', value: (r) => (r.isPaid ? 'Lunas' : 'Belum Lunas') },
    { header: 'Status', value: (r) => STATUS_LABEL[r.status] || r.status },
  ];

  const handleExport = async (type) => {
    setExportBusy(type);
    try {
      if (type === 'excel') {
        await exportToExcel({
          filename: `Daftar-Booking-${fileStamp()}`,
          sheetName: 'Booking',
          columns: bookingColumns,
          rows: sortedBookings,
        });
      } else {
        await exportToPdf({
          filename: `Daftar-Booking-${fileStamp()}`,
          title: 'Daftar Booking Pelanggan',
          subtitle: `Diekspor: ${tanggal(new Date())} · GLAZ.ID Premium Auto Detail`,
          columns: bookingColumns,
          rows: sortedBookings,
        });
      }
      showToast('File laporan berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat file laporan', 'error');
    } finally {
      setExportBusy('');
    }
  };

  const handleDownloadInvoice = async (booking) => {
    setInvoiceBusy(booking.id);
    try {
      await generateBookingInvoice(booking);
      showToast('Invoice berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat invoice', 'error');
    } finally {
      setInvoiceBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Manajemen Booking Pelanggan
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Kelola penjadwalan pengerjaan, alokasi teknisi, dan status pengerjaan studio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <ExportButtons
            busy={exportBusy}
            disabled={bookings.length === 0}
            onExcel={() => handleExport('excel')}
            onPdf={() => handleExport('pdf')}
          />
          <Link
            to="/booking/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Booking Baru</span>
          </Link>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="p-4 rounded-xl bg-card-bg border border-border/80 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pelanggan, plat, mobil..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="ALL">Semua Status Pengerjaan</option>
              <option value="PENDING">Menunggu (Pending)</option>
              <option value="SCHEDULED">Terjadwal (Scheduled)</option>
              <option value="IN_PROGRESS">Sedang Dikerjakan (In Progress)</option>
              <option value="DONE">Selesai (Done)</option>
              <option value="CANCELLED">Dibatalkan (Cancelled)</option>
            </select>
          </div>

          {/* Date Filter */}
          <div className="relative">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          {/* Staff Filter */}
          <div>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="">Semua Staf / Teknisi</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.position})
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="status">Urutkan: Status Pengerjaan</option>
              <option value="date_desc">Urutkan: Tanggal Terbaru</option>
              <option value="date_asc">Urutkan: Tanggal Terlama</option>
            </select>
          </div>
        </div>

        {(search || statusFilter !== 'ALL' || dateFilter || staffFilter) && (
          <div className="flex items-center justify-between pt-2 border-t border-border/50 text-[11px] text-text-muted">
            <span>Ditemukan {bookings.length} booking sesuai filter</span>
            <button
              onClick={() => {
                setSearch('');
                setStatusFilter('ALL');
                setDateFilter('');
                setStaffFilter('');
              }}
              className="text-emerald-400 hover:underline"
            >
              Reset Semua Filter
            </button>
          </div>
        )}
      </div>

      {/* Bookings Table */}
      <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden">
        {selectedIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border/60 bg-danger/10 text-xs">
            <span className="text-text-secondary">{selectedIds.length} booking dipilih</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1 rounded border border-border bg-card-bg text-text-secondary hover:text-text-primary cursor-pointer"
              >
                Batal Pilih
              </button>
              <button
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-danger hover:bg-danger-dark text-white font-label font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Terpilih
              </button>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                <th className="py-3 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-border text-primary focus:ring-primary w-3.5 h-3.5 bg-input-bg cursor-pointer"
                    title="Pilih semua di halaman ini"
                  />
                </th>
                <th className="py-3 px-4">Tanggal &amp; Jam</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Kendaraan</th>
                <th className="py-3 px-4">Layanan & Garansi</th>
                <th className="py-3 px-4">Staf Teknisi</th>
                <th className="py-3 px-4">Harga Final</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-text-muted">
                    Tidak ada data booking yang sesuai dengan kriteria.
                  </td>
                </tr>
              ) : (
                pageRows.map((b) => {
                  const hasStaff = b.assignedStaff && b.assignedStaff.length > 0;
                  const timeStart = b.startTime ? b.startTime.substring(0, 5) : '09:00';

                  return (
                    <tr key={b.id} className="hover:bg-card-bg/60 transition-colors">
                      {/* Pilih */}
                      <td className="py-3.5 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(b.id)}
                          onChange={() => toggleSelect(b.id)}
                          className="rounded border-border text-primary focus:ring-primary w-3.5 h-3.5 bg-input-bg cursor-pointer"
                        />
                      </td>

                      {/* Tanggal & Jam */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-heading font-semibold text-text-primary">
                          {b.bookingDate}
                        </div>
                        <div className="text-[11px] text-text-secondary mt-0.5">
                          Pukul {timeStart} WIB
                        </div>
                      </td>

                      {/* Pelanggan */}
                      <td className="py-3.5 px-4">
                        <div className="font-heading font-medium text-text-primary">
                          {b.customerName}
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          {b.customerPhone}
                        </div>
                      </td>

                      {/* Kendaraan */}
                      <td className="py-3.5 px-4">
                        <div className="font-heading font-medium text-text-primary">
                          {b.vehicleBrand} {b.vehicleModel}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <LicensePlate plateNumber={b.vehiclePlateNumber} />
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-card-bg border border-border text-emerald-400 font-bold">
                            {b.vehicleSize}
                          </span>
                        </div>
                      </td>

                      {/* Layanan */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-heading font-medium text-text-primary leading-snug">
                          {b.packageName}
                        </div>
                        <div className="text-[10px] text-text-muted mt-0.5">
                          {b.location === 'HOME_SERVICE' ? 'Home Service' : 'Workshop'}
                          {b.warrantyDuration && ` • Garansi ${b.warrantyDuration}`}
                        </div>
                      </td>

                      {/* Staf */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {hasStaff ? (
                          <div className="text-text-secondary font-medium text-[11px]">
                            {b.assignedStaff.map((s) => s.fullName).join(', ')}
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-label font-medium bg-notice-badge-bg text-notice-badge-text border border-notice-badge-border">
                            Belum Ada Staf
                          </span>
                        )}
                      </td>

                      {/* Harga Final */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-text-primary">
                          {formatRupiah(b.finalPrice)}
                        </div>
                        {b.isCustomPrice && (
                          <span className="text-[10px] text-warning block">
                            Custom Price
                          </span>
                        )}
                        <span
                          className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-label font-semibold border ${
                            b.isPaid
                              ? 'bg-success/20 text-success border-success/45'
                              : 'bg-card-bg-alt text-text-muted border-border'
                          }`}
                        >
                          {b.isPaid ? 'Lunas' : 'Belum Lunas'}
                        </span>
                      </td>

                      {/* Status Dropdown */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={b.status} />
                          <select
                            value={b.status}
                            disabled={b.status === 'DONE'}
                            onChange={(e) => {
                              const next = e.target.value;
                              if (next === 'DONE' && b.status !== 'DONE') {
                                setDoneConfirmTarget(b);
                                return;
                              }
                              handleStatusChange(b.id, next);
                            }}
                            className="bg-card-bg border border-border rounded px-1.5 py-0.5 text-[10px] text-text-muted hover:text-text-primary focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                            title={b.status === 'DONE' ? 'Booking selesai tidak dapat diubah statusnya' : 'Ubah Status'}
                          >
                            <option value="PENDING">Menunggu</option>
                            <option value="SCHEDULED">Terjadwal</option>
                            <option value="IN_PROGRESS">Sedang Dikerjakan</option>
                            <option value="DONE">Selesai</option>
                            <option value="CANCELLED">Dibatalkan</option>
                          </select>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleDownloadInvoice(b)}
                            disabled={invoiceBusy === b.id}
                            className="p-1.5 rounded bg-card-bg border border-border hover:border-primary/60 text-primary hover:bg-primary/16 transition-colors cursor-pointer disabled:opacity-50"
                            title="Unduh Invoice (PDF)"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => navigate(`/booking/${b.id}/edit`)}
                            disabled={b.status === 'DONE'}
                            className="p-1.5 rounded bg-card-bg border border-border hover:border-border-light text-text-secondary hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border"
                            title={b.status === 'DONE' ? 'Booking selesai tidak dapat diedit' : 'Edit Booking'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleOpenReschedule(b)}
                            disabled={b.status === 'DONE'}
                            className="p-1.5 rounded bg-card-bg border border-border hover:border-warning/60 text-warning hover:bg-warning/18 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-card-bg"
                            title={b.status === 'DONE' ? 'Booking selesai tidak dapat dijadwalkan ulang' : 'Atur Ulang Jadwal (Reschedule)'}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setDetailModalOpen(true);
                            }}
                            className="p-1.5 rounded bg-card-bg border border-border hover:border-border-light text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                            title="Detail Lengkap"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setDeleteModalOpen(true);
                            }}
                            className="p-1.5 rounded bg-card-bg border border-border hover:border-danger/60 text-danger hover:bg-danger/18 transition-colors cursor-pointer"
                            title="Hapus Booking"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-border/60 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-text-muted">
            <span>
              Menampilkan{' '}
              {sortedBookings.length === 0 ? 0 : startIndex + 1}–
              {Math.min(startIndex + pageSize, sortedBookings.length)} dari {sortedBookings.length} booking
            </span>
            <label className="flex items-center gap-1.5">
              <span>Baris per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 rounded bg-input-bg border border-input-border text-text-primary focus:outline-none focus:border-primary"
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="p-1.5 rounded bg-card-bg border border-border text-text-secondary hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-label text-text-secondary">
              Halaman {safePage} dari {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="p-1.5 rounded bg-card-bg border border-border text-text-secondary hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* DETAIL MODAL */}
      {selectedBooking && (
        <Modal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          title="Detail Booking"
          subtitle={`${selectedBooking.customerName} • ${selectedBooking.vehicleBrand} ${selectedBooking.vehicleModel}`}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center p-3 rounded-lg bg-card-bg-alt border border-border">
              <span className="text-text-muted">Status Pengerjaan</span>
              <StatusBadge status={selectedBooking.status} size="md" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-card-bg-alt border border-border">
                <span className="text-text-muted block text-[10px]">Jadwal Layanan</span>
                <span className="font-heading font-semibold text-text-primary text-sm mt-0.5 block">
                  {selectedBooking.bookingDate}
                </span>
                <span className="text-text-secondary">Pukul {selectedBooking.startTime} WIB</span>
              </div>
              <div className="p-3 rounded-lg bg-card-bg-alt border border-border">
                <span className="text-text-muted block text-[10px]">Lokasi</span>
                <span className="font-heading font-semibold text-text-primary text-sm mt-0.5 block">
                  {selectedBooking.location === 'WORKSHOP' ? 'Studio Workshop' : 'Home Service'}
                </span>
                <span className="text-text-secondary truncate block">
                  {selectedBooking.homeServiceAddress || 'Studio Utama'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-card-bg-alt border border-border space-y-2">
              <span className="text-text-muted block text-[10px]">Paket & Produk</span>
              <div className="font-heading font-bold text-text-primary text-sm">
                {selectedBooking.packageName} ({selectedBooking.categoryName})
              </div>
              {selectedBooking.productName && (
                <div className="text-emerald-400">Produk: {selectedBooking.productName}</div>
              )}
              {selectedBooking.warrantyDuration && (
                <div className="text-text-muted">
                  Garansi: {selectedBooking.warrantyDuration}
                  {selectedBooking.warrantyDescription ? ` (${selectedBooking.warrantyDescription})` : ''}
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg bg-card-bg-alt border border-border space-y-1">
              <div className="flex justify-between">
                <span className="text-text-muted">Harga Standar Matrix:</span>
                <span className="font-mono text-text-secondary">
                  {formatRupiah(selectedBooking.standardPrice)}
                </span>
              </div>
              {selectedBooking.isCustomPrice && (
                <div className="flex justify-between text-warning">
                  <span>Custom Price ({selectedBooking.customPriceReason || 'Override'}):</span>
                  <span className="font-mono">{formatRupiah(selectedBooking.customPrice)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-border font-bold text-sm text-text-primary">
                <span>Harga Final:</span>
                <span className="font-mono text-emerald-400">
                  {formatRupiah(selectedBooking.finalPrice)}
                </span>
              </div>
            </div>

            {selectedBooking.notes && (
              <div className="p-3 rounded-lg bg-notice-warning-bg border border-notice-warning-border text-notice-warning-text">
                <span className="text-warning font-semibold block text-[11px] mb-1">
                  Catatan Booking:
                </span>
                {selectedBooking.notes}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                icon={Receipt}
                onClick={() => handleDownloadInvoice(selectedBooking)}
                loading={invoiceBusy === selectedBooking.id}
              >
                Unduh Invoice
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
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
          title="Atur Ulang Jadwal (Reschedule)"
          subtitle={`Unit: ${selectedBooking.vehicleBrand} ${selectedBooking.vehicleModel} (${selectedBooking.customerName})`}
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
                value={rescheduleForm.newDate}
                onChange={(e) => setRescheduleForm({ ...rescheduleForm, newDate: e.target.value })}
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
                value={rescheduleForm.newStartTime}
                onChange={(e) =>
                  setRescheduleForm({ ...rescheduleForm, newStartTime: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Alasan Perubahan Jadwal
              </label>
              <textarea
                rows={2}
                value={rescheduleForm.reason}
                onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                placeholder="Contoh: Pelanggan mendadak keluar kota / konfirmasi via WA"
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
                Simpan Perubahan Jadwal
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* DELETE CONFIRM DIALOG */}
      <ConfirmDialog
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteBooking}
        title="Hapus Data Booking"
        message={`Hapus booking atas nama ${selectedBooking?.customerName || 'pelanggan ini'}? Booking berstatus "Selesai" tidak dapat dihapus.`}
        confirmText="Hapus Booking"
        variant="danger"
        loading={actionLoading}
      />

      <ConfirmDialog
        isOpen={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDelete}
        title="Hapus Booking Terpilih"
        message={`Hapus ${selectedIds.length} booking yang dipilih? Booking berstatus "Selesai" tidak dapat dihapus (data keuangan & pengingat ikut terdampak).`}
        confirmText="Hapus Terpilih"
        variant="danger"
        loading={actionLoading}
      />

      <ConfirmDialog
        isOpen={Boolean(doneConfirmTarget)}
        onClose={() => setDoneConfirmTarget(null)}
        onConfirm={handleConfirmMarkDone}
        title="Tandai Booking Selesai?"
        message={`Booking atas nama ${doneConfirmTarget?.customerName || 'pelanggan ini'} akan dikunci permanen sebagai Selesai, transaksi Cash In otomatis dicatat, dan upah/komisi teknisi dibekukan. Perubahan ini tidak dapat dikembalikan.`}
        confirmText="Ya, Tandai Selesai"
        variant="primary"
        loading={actionLoading}
      />
    </div>
  );
}

