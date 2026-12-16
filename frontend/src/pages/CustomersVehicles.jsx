import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  Plus,
  Search,
  Phone,
  MapPin,
  Calendar,
  Loader2,
  ChevronDown,
  ShieldCheck,
  ArrowRight,
  MessageCircle,
  Wrench,
  CalendarPlus,
} from 'lucide-react';
import { customerAPI, vehicleAPI, bookingAPI } from '../services/api';
import LicensePlate from '../components/ui/LicensePlate';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import ExportButtons from '../components/ui/ExportButtons';
import { useToast } from '../components/ui/Toast';
import {
  formatIndonesianDate,
  formatShortTime,
  getWhatsAppUrl,
} from '../utils/bookingHelpers';
import { exportToExcel, exportToPdf, fileStamp, tanggal } from '../utils/exportUtils';

export default function CustomersVehicles() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [exportBusy, setExportBusy] = useState('');

  // Accordion state: expanded customer IDs & cached vehicles per customer
  const [expandedIds, setExpandedIds] = useState({});
  const [vehiclesByCustomer, setVehiclesByCustomer] = useState({});
  const [loadingVehiclesMap, setLoadingVehiclesMap] = useState({});

  // Selected vehicle button modal (detail + treatment history)
  const [selectedVehicleContext, setSelectedVehicleContext] = useState(null); // { customer, vehicle }
  const [vehicleBookings, setVehicleBookings] = useState([]);
  const [loadingVehicleHistory, setLoadingVehicleHistory] = useState(false);

  // New Customer Modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState({
    name: '',
    phone: '',
    address: '',
    notes: '',
  });

  // New Vehicle Modal
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({
    customerId: '',
    brand: '',
    model: '',
    size: 'M',
    plateNumber: '',
    color: '',
    notes: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const fetchCustomers = useCallback(async (queryText = '') => {
    try {
      const res = await customerAPI.getAll({ search: queryText });
      setCustomers(res.data || []);
    } catch {
      showToast('Gagal memuat data pelanggan', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, fetchCustomers]);

  const loadVehiclesForCustomer = useCallback(async (customerId) => {
    setLoadingVehiclesMap((prev) => ({ ...prev, [customerId]: true }));
    try {
      const res = await vehicleAPI.getByCustomer(customerId);
      setVehiclesByCustomer((prev) => ({
        ...prev,
        [customerId]: res.data || [],
      }));
    } catch {
      showToast('Gagal memuat daftar kendaraan pelanggan', 'error');
    } finally {
      setLoadingVehiclesMap((prev) => ({ ...prev, [customerId]: false }));
    }
  }, [showToast]);

  const handleToggleAccordion = (customer) => {
    const cid = customer.id;
    const willExpand = !expandedIds[cid];
    setExpandedIds((prev) => ({ ...prev, [cid]: willExpand }));

    if (willExpand && !vehiclesByCustomer[cid]) {
      loadVehiclesForCustomer(cid);
    }
  };

  const handleVehicleButtonClick = async (customer, vehicle) => {
    setSelectedVehicleContext({ customer, vehicle });
    setVehicleBookings([]);
    setLoadingVehicleHistory(true);
    try {
      const res = await bookingAPI.getAll();
      const history = (res.data || []).filter((b) => b.vehicleId === vehicle.id);
      setVehicleBookings(history);
    } catch {
      showToast('Gagal memuat riwayat treatment kendaraan', 'error');
    } finally {
      setLoadingVehicleHistory(false);
    }
  };

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await customerAPI.create(customerForm);
      showToast('Pelanggan baru berhasil ditambahkan', 'success');
      setCustomerModalOpen(false);
      setCustomerForm({ name: '', phone: '', address: '', notes: '' });
      fetchCustomers(search);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menambahkan pelanggan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddVehicle = (customerId) => {
    setVehicleForm({
      customerId,
      brand: '',
      model: '',
      size: 'M',
      plateNumber: '',
      color: '',
      notes: '',
    });
    setVehicleModalOpen(true);
  };

  const handleCreateVehicle = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await vehicleAPI.create(vehicleForm);
      showToast('Kendaraan berhasil ditambahkan ke garasi pelanggan', 'success');
      setVehicleModalOpen(false);
      setExpandedIds((prev) => ({ ...prev, [vehicleForm.customerId]: true }));
      await Promise.all([
        loadVehiclesForCustomer(vehicleForm.customerId),
        fetchCustomers(search),
      ]);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menambahkan kendaraan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatRupiah = (val) => {
    if (!val && val !== 0) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  const customerColumns = [
    { header: 'Nama Pelanggan', key: 'name' },
    { header: 'No. HP / WhatsApp', value: (r) => r.phone || '-' },
    { header: 'Alamat', value: (r) => r.address || '-' },
    { header: 'Catatan', value: (r) => r.notes || '-' },
    { header: 'Jumlah Kendaraan', value: (r) => `${r.vehicleCount ?? 0} unit` },
    { header: 'Jumlah Booking', value: (r) => `${r.bookingCount ?? 0} booking` },
  ];

  const handleExport = async (type) => {
    setExportBusy(type);
    try {
      if (type === 'excel') {
        await exportToExcel({
          filename: `Data-Pelanggan-${fileStamp()}`,
          sheetName: 'Pelanggan',
          columns: customerColumns,
          rows: customers,
        });
      } else {
        await exportToPdf({
          filename: `Data-Pelanggan-${fileStamp()}`,
          title: 'Daftar Pelanggan & Kendaraan',
          subtitle: `Diekspor: ${tanggal(new Date())} · GLAZ.ID Premium Auto Detail`,
          columns: customerColumns,
          rows: customers,
        });
      }
      showToast('File laporan berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat file laporan', 'error');
    } finally {
      setExportBusy('');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm font-label text-text-muted">Memuat data pelanggan & garasi...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Data Pelanggan & Garasi Kendaraan
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Klik baris pelanggan untuk membuka garasi dan memilih unit kendaraan terdaftar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <ExportButtons
            busy={exportBusy}
            disabled={customers.length === 0}
            onExcel={() => handleExport('excel')}
            onPdf={() => handleExport('pdf')}
          />
          <button
            onClick={() => setCustomerModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pelanggan</span>
          </button>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="p-4 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelanggan atau nomor WhatsApp..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
        </div>
        <div className="text-xs text-text-muted font-label">
          Total <strong className="text-text-primary">{customers.length}</strong> Pelanggan
        </div>
      </div>

      {/* Customer Garage Accordion List */}
      <div className="space-y-3">
        {customers.length === 0 ? (
          <div className="p-12 rounded-xl bg-card-bg border border-border/80 text-center text-xs text-text-muted">
            Tidak ada data pelanggan yang sesuai pencarian.
          </div>
        ) : (
          customers.map((c) => {
            const isExpanded = Boolean(expandedIds[c.id]);
            const customerVehicles = vehiclesByCustomer[c.id] || [];
            const isLoadingVehicles = Boolean(loadingVehiclesMap[c.id]);
            const initials = (c.name || 'P')
              .split(' ')
              .map((part) => part[0])
              .slice(0, 2)
              .join('')
              .toUpperCase();
            const waUrl = getWhatsAppUrl(c.phone);

            return (
              <div
                key={c.id}
                className={`rounded-xl border transition-colors overflow-hidden ${
                  isExpanded
                    ? 'bg-card-bg border-primary/60 shadow-md'
                    : 'bg-card-bg-alt/80 border-border/80 hover:border-border-light'
                }`}
              >
                {/* Accordion Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => handleToggleAccordion(c)}
                    className="flex-1 flex items-center gap-3.5 text-left cursor-pointer group min-w-0"
                  >
                    <div
                      className={`p-1.5 rounded-lg border transition-all flex-shrink-0 ${
                        isExpanded
                          ? 'bg-primary text-white border-primary-light'
                          : 'bg-card-bg border-border text-text-secondary group-hover:text-text-primary'
                      }`}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : 'rotate-0'
                        }`}
                      />
                    </div>

                    <div className="w-9 h-9 rounded-full bg-primary/25 border border-primary-light/40 flex items-center justify-center text-xs font-heading font-bold text-secondary flex-shrink-0">
                      {initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading font-semibold text-sm text-text-primary truncate">
                          {c.name}
                        </span>
                        <span className="font-mono text-xs text-text-secondary flex items-center gap-1">
                          <Phone className="w-3 h-3 text-text-muted" />
                          {c.phone}
                        </span>
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{c.address || 'Alamat belum dicatat'}</span>
                        {c.notes && <span className="hidden md:inline">• {c.notes}</span>}
                      </div>
                    </div>
                  </button>

                  {/* Summary Badges & Quick Add Vehicle */}
                  <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-10 sm:pl-0 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleAccordion(c)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/45 text-xs cursor-pointer hover:bg-emerald-500/20 transition-colors"
                    >
                      <Car className="w-3.5 h-3.5" />
                      <span>{vehiclesByCustomer[c.id]?.length ?? c.vehicleCount} Unit</span>
                    </button>

                    <span className="px-2.5 py-1 rounded-full bg-card-bg border border-border text-[11px] font-mono text-text-secondary">
                      {c.bookingCount} Booking
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenAddVehicle(c.id);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-card-bg border border-border hover:border-emerald-500/62 text-[11px] text-emerald-400 font-label font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      title="Tambah Mobil"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Mobil</span>
                    </button>
                  </div>
                </div>

                {/* Accordion Body: Customer Garage Vehicle Buttons */}
                {isExpanded && (
                  <div className="border-t border-border/70 bg-page-bg/45 px-5 py-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs text-text-secondary flex flex-wrap items-center gap-3">
                        <span className="font-label font-semibold text-emerald-400 uppercase tracking-wider text-[11px]">
                          Garasi Kendaraan ({customerVehicles.length} Unit)
                        </span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 underline font-label"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Chat WhatsApp
                          </a>
                        )}
                      </div>
                      <span className="text-[11px] text-text-muted">
                        Klik tombol kendaraan untuk melihat detail & riwayat treatment
                      </span>
                    </div>

                    {isLoadingVehicles ? (
                      <div className="py-6 flex items-center justify-center gap-2 text-xs text-text-muted">
                        <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
                        <span>Memuat unit kendaraan...</span>
                      </div>
                    ) : customerVehicles.length === 0 ? (
                      <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <span className="text-text-muted">
                          Belum ada mobil yang didaftarkan di garasi pelanggan ini.
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Plus}
                          onClick={() => handleOpenAddVehicle(c.id)}
                        >
                          Daftarkan Unit Mobil
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {customerVehicles.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => handleVehicleButtonClick(c, v)}
                            className="p-4 rounded-xl bg-card-bg border border-border hover:border-emerald-500/70 hover:bg-emerald-500/18 text-left transition-all cursor-pointer group flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/45 flex-shrink-0">
                                    <Car className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-heading font-bold text-sm text-text-primary truncate group-hover:text-emerald-300 transition-colors">
                                      {v.brand} {v.model}
                                    </div>
                                    <div className="text-[11px] text-text-muted truncate">
                                      {v.color || 'Warna belum dicatat'}
                                    </div>
                                  </div>
                                </div>

                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/45 flex-shrink-0">
                                  Size {v.size}
                                </span>
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <LicensePlate plateNumber={v.plateNumber} />
                                <span className="inline-flex items-center gap-1 text-[11px] font-label font-semibold text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                                  <span>Detail</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* VEHICLE DETAIL & TREATMENT HISTORY MODAL */}
      {selectedVehicleContext && (
        <Modal
          isOpen={Boolean(selectedVehicleContext)}
          onClose={() => setSelectedVehicleContext(null)}
          title={`${selectedVehicleContext.vehicle.brand} ${selectedVehicleContext.vehicle.model}`}
          subtitle={`Pemilik: ${selectedVehicleContext.customer.name} • ${selectedVehicleContext.customer.phone}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            {/* Vehicle Summary Box */}
            <div className="p-4 rounded-xl bg-card-bg-alt border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <LicensePlate plateNumber={selectedVehicleContext.vehicle.plateNumber} />
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/45">
                    Size {selectedVehicleContext.vehicle.size}
                  </span>
                </div>
                <p className="text-[11px] text-text-secondary">
                  Warna: {selectedVehicleContext.vehicle.color || 'Tidak dicatat'}
                  {selectedVehicleContext.vehicle.notes
                    ? ` • ${selectedVehicleContext.vehicle.notes}`
                    : ''}
                </p>
              </div>

              <Button
                variant="primary"
                size="sm"
                icon={CalendarPlus}
                onClick={() => {
                  const cid = selectedVehicleContext.customer.id;
                  const vid = selectedVehicleContext.vehicle.id;
                  setSelectedVehicleContext(null);
                  navigate('/booking/new', { state: { customerId: cid, vehicleId: vid } });
                }}
              >
                Booking Mobil Ini
              </Button>
            </div>

            {/* Treatment History */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-heading font-semibold text-text-primary flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-emerald-400" />
                  <span>Histori Treatment & Booking ({vehicleBookings.length})</span>
                </h4>
              </div>

              {loadingVehicleHistory ? (
                <div className="py-8 flex items-center justify-center gap-2 text-text-muted">
                  <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
                  <span>Memuat histori treatment...</span>
                </div>
              ) : vehicleBookings.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-card-bg-alt border border-border text-text-muted">
                  Belum ada riwayat treatment atau booking untuk kendaraan ini.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
                  {vehicleBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-bold text-text-primary text-sm">
                            {b.packageName}
                          </span>
                          <StatusBadge status={b.status} />
                        </div>
                        <span className="font-mono font-bold text-emerald-400">
                          {formatRupiah(b.finalPrice)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-secondary">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-text-muted" />
                          {formatIndonesianDate(b.bookingDate)} ({formatShortTime(b.startTime)} WIB)
                        </span>
                        <span>
                          • {b.location === 'HOME_SERVICE' ? 'Home Service' : 'Workshop Studio'}
                        </span>
                        {b.assignedStaff && b.assignedStaff.length > 0 && (
                          <span>
                            • Teknisi: {b.assignedStaff.map((s) => s.fullName).join(', ')}
                          </span>
                        )}
                      </div>

                      {(b.warrantyDuration || b.maintenanceInterval) && (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-400/90">
                          <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
                          <span>
                            {b.warrantyDuration ? `Garansi: ${b.warrantyDuration}` : ''}
                            {b.warrantyDuration && b.maintenanceInterval ? ' • ' : ''}
                            {b.maintenanceInterval ? `Maintenance: ${b.maintenanceInterval}` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedVehicleContext(null)}
              >
                Tutup
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* CREATE CUSTOMER MODAL */}
      <Modal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title="Tambah Pelanggan Baru"
        subtitle="Simpan data pemilik kendaraan untuk booking studio atau home service"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateCustomer} className="space-y-4">
          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nama Lengkap Pelanggan *
            </label>
            <input
              type="text"
              required
              value={customerForm.name}
              onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
              placeholder="Contoh: Bpk. Hendra Wijaya"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nomor WhatsApp *
            </label>
            <input
              type="text"
              required
              value={customerForm.phone}
              onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
              placeholder="Contoh: 0811-9288-XXXX"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Alamat Domisili
            </label>
            <input
              type="text"
              value={customerForm.address}
              onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })}
              placeholder="Contoh: Pondok Indah, Jakarta Selatan"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Catatan Khusus
            </label>
            <textarea
              rows={2}
              value={customerForm.notes}
              onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })}
              placeholder="Preferensi perawatan atau info penting..."
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCustomerModalOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submitting}>
              Simpan Pelanggan
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE VEHICLE MODAL */}
      <Modal
        isOpen={vehicleModalOpen}
        onClose={() => setVehicleModalOpen(false)}
        title="Daftarkan Unit Mobil Baru"
        subtitle="Tambahkan kendaraan ke database dengan kategori ukuran S, M, L, XL"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateVehicle} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Merek Mobil *
              </label>
              <input
                type="text"
                required
                value={vehicleForm.brand}
                onChange={(e) => setVehicleForm({ ...vehicleForm, brand: e.target.value })}
                placeholder="Contoh: Porsche"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Model Mobil *
              </label>
              <input
                type="text"
                required
                value={vehicleForm.model}
                onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                placeholder="Contoh: Macan GTS"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Ukuran Kendaraan (Penentu Harga Matrix) *
            </label>
            <select
              value={vehicleForm.size}
              onChange={(e) => setVehicleForm({ ...vehicleForm, size: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-emerald-400 font-bold focus:outline-none focus:border-primary"
            >
              <option value="S">Size S (Small Hatchback/Coupe)</option>
              <option value="M">Size M (Medium Sedan/Crossover)</option>
              <option value="L">Size L (Large SUV/Mid MPV)</option>
              <option value="XL">Size XL (Extra Large Van/Alphard)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Nomor Plat Polisi
              </label>
              <input
                type="text"
                value={vehicleForm.plateNumber}
                onChange={(e) => setVehicleForm({ ...vehicleForm, plateNumber: e.target.value })}
                placeholder="B 1888 GLA"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono uppercase focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Warna Cat
              </label>
              <input
                type="text"
                value={vehicleForm.color}
                onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                placeholder="Chalk Grey"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setVehicleModalOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submitting}>
              Simpan Mobil
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
