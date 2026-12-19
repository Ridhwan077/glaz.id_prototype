import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  Car,
  User,
  Package,
  Users2,
  DollarSign,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Check,
  Search,
} from 'lucide-react';
import { customerAPI, vehicleAPI, serviceAPI, staffAPI, bookingAPI, appSettingAPI } from '../services/api';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import { numberSetting, getLocalIsoDate } from '../utils/bookingHelpers';

// Label ramah untuk field booking -> dipakai saat menampilkan error validasi.
const BOOKING_FIELD_LABELS = {
  customerId: 'Pelanggan',
  vehicleId: 'Kendaraan',
  packageId: 'Paket layanan',
  bookingDate: 'Tanggal booking',
  startTime: 'Jam mulai',
  location: 'Lokasi layanan',
  homeServiceAddress: 'Alamat Home Service',
  distanceKm: 'Jarak (km)',
};

export default function BookingForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Travel fee rules from app settings (existing config endpoint)
  const [travelConfig, setTravelConfig] = useState({
    freeKm: 10,
    travelRate: 7000,
    basePay: 50000,
    commissionRate: 0.05,
    tripMultiplier: 1,
  });
  const [travelFeeManual, setTravelFeeManual] = useState(false);

  // Bookings already scheduled on the selected date (for clash detection)
  const [dayBookings, setDayBookings] = useState([]);

  // Searchable customer picker (contains search)
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [vehicleQuery, setVehicleQuery] = useState('');
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);

  // Reference lists from DB
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [packages, setPackages] = useState([]);
  const [staffList, setStaffList] = useState([]);

  // Mode: existing customer or new
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [isNewVehicle, setIsNewVehicle] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    // Customer
    customerId: '',
    newCustomerName: '',
    newCustomerPhone: '',
    newCustomerAddress: '',

    // Vehicle
    vehicleId: '',
    newVehicleBrand: '',
    newVehicleModel: '',
    newVehicleSize: 'M',
    newVehiclePlateNumber: '',
    newVehicleColor: '',

    // Service Package
    packageId: '',

    // Schedule
    bookingDate: getLocalIsoDate(),
    startTime: '09:00',
    estimatedDurationHours: 3.5,
    location: 'WORKSHOP',
    homeServiceAddress: '',
    serviceArea: '',
    distanceKm: '',
    travelFee: '',

    // Pricing
    standardPrice: 0,
    isCustomPrice: false,
    customPrice: '',
    customPriceReason: '',

    // Assignment & Notes
    staffIds: [],
    notes: '',
  });

  const loadedEditPackageIdRef = useRef(null);

  // Load initial dropdowns
  useEffect(() => {
    const loadData = async () => {
      try {
        const [cRes, pRes, sRes, setRes] = await Promise.all([
          customerAPI.getAll(),
          serviceAPI.getPackages(),
          staffAPI.getAll(),
          appSettingAPI.getAll().catch(() => ({ data: [] })),
        ]);
        setCustomers(cRes.data || []);
        setPackages(pRes.data || []);
        setStaffList(sRes.data || []);

        const settingsMap = Object.fromEntries((setRes.data || []).map((s) => [s.settingKey, s.settingValue]));
        const rawRate = numberSetting(settingsMap, 'commission_rate', 0.05);
        const loadedTravelCfg = {
          freeKm: numberSetting(settingsMap, 'free_km', 10),
          travelRate: numberSetting(settingsMap, 'travel_rate_per_km', 7000),
          basePay: numberSetting(settingsMap, 'base_pay_per_technician', 50000),
          commissionRate: rawRate > 1 ? rawRate / 100 : rawRate,
          tripMultiplier: numberSetting(settingsMap, 'travel_trip_multiplier', 1),
        };
        setTravelConfig(loadedTravelCfg);

        // Mode edit: muat data booking lalu isi form.
        if (editId) {
          const bRes = await bookingAPI.getById(editId);
          const b = bRes.data || {};
          const savedKm = b.distanceKm != null ? Number(b.distanceKm) : NaN;
          const autoFee =
            b.location === 'HOME_SERVICE' && Number.isFinite(savedKm) && savedKm > loadedTravelCfg.freeKm
              ? Math.round((savedKm - loadedTravelCfg.freeKm) * loadedTravelCfg.travelRate * loadedTravelCfg.tripMultiplier)
              : 0;
          if (b.location === 'HOME_SERVICE' && b.travelFee != null && Number(b.travelFee) !== autoFee) {
            setTravelFeeManual(true);
          }
          loadedEditPackageIdRef.current = b.packageId != null ? Number(b.packageId) : null;
          setFormData((prev) => ({
            ...prev,
            customerId: b.customerId,
            vehicleId: b.vehicleId,
            packageId: b.packageId,
            bookingDate: b.bookingDate || prev.bookingDate,
            startTime: b.startTime ? String(b.startTime).substring(0, 5) : prev.startTime,
            estimatedDurationHours: b.estimatedDurationHours ?? prev.estimatedDurationHours,
            location: b.location || 'WORKSHOP',
            homeServiceAddress: b.homeServiceAddress || '',
            serviceArea: b.serviceArea || '',
            distanceKm: b.distanceKm != null ? String(b.distanceKm) : '',
            travelFee: b.travelFee != null ? String(b.travelFee) : '',
            isCustomPrice: Boolean(b.isCustomPrice),
            customPrice: b.customPrice != null ? String(b.customPrice) : '',
            customPriceReason: b.customPriceReason || '',
            notes: b.notes || '',
            staffIds: (b.assignedStaff || []).map((s) => s.id),
            newVehicleSize: b.vehicleSize || prev.newVehicleSize,
            standardPrice: b.standardPrice ?? prev.standardPrice,
          }));
          if (b.customerName) setCustomerQuery(b.customerName);
          setIsNewCustomer(false);
          setIsNewVehicle(false);
          if (b.customerId) loadVehiclesForCustomer(b.customerId, b.vehicleId);
          return;
        }

        const preselectedCustomerId = location.state?.customerId;
        const preselectedVehicleId = location.state?.vehicleId;

        if (cRes.data && cRes.data.length > 0) {
          const initialCustomer =
            (preselectedCustomerId &&
              cRes.data.find((c) => c.id === Number(preselectedCustomerId))) ||
            cRes.data[0];
          setFormData((prev) => ({ ...prev, customerId: initialCustomer.id }));
          if (preselectedCustomerId) {
            setCustomerQuery(initialCustomer.name || '');
          }
          loadVehiclesForCustomer(initialCustomer.id, preselectedVehicleId);
        } else {
          setIsNewCustomer(true);
          setIsNewVehicle(true);
        }

        if (pRes.data && pRes.data.length > 0) {
          const firstP = pRes.data[0];
          setFormData((prev) => ({
            ...prev,
            packageId: firstP.id,
            estimatedDurationHours: firstP.estimatedDurationHours || 3.5,
          }));
        }
      } catch {
        showToast('Gagal memuat data master', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const loadVehiclesForCustomer = async (cid, preferredVehicleId = null) => {
    if (!cid) return;
    try {
      const res = await vehicleAPI.getByCustomer(cid);
      setVehicles(res.data || []);
      if (res.data && res.data.length > 0) {
        const chosen =
          (preferredVehicleId &&
            res.data.find((v) => v.id === Number(preferredVehicleId))) ||
          res.data[0];
        setFormData((prev) => ({
          ...prev,
          vehicleId: chosen.id,
          newVehicleSize: chosen.size,
        }));
        setIsNewVehicle(false);
      } else {
        setIsNewVehicle(true);
      }
    } catch {
      showToast('Gagal memuat daftar kendaraan pelanggan', 'error');
    }
  };

  // Recalculate price when package or vehicle size changes
  useEffect(() => {
    if (!formData.packageId) return;

    const selectedPkg = packages.find((p) => p.id === Number(formData.packageId));
    if (!selectedPkg) return;

    let size = formData.newVehicleSize;
    if (!isNewVehicle && formData.vehicleId) {
      const selectedV = vehicles.find((v) => v.id === Number(formData.vehicleId));
      if (selectedV) size = selectedV.size;
    }

    const price = selectedPkg.prices?.[size] || 0;
    const isSameLoadedEditPackage =
      loadedEditPackageIdRef.current !== null &&
      Number(formData.packageId) === loadedEditPackageIdRef.current;
    if (!isSameLoadedEditPackage) {
      loadedEditPackageIdRef.current = null;
    }
    setFormData((prev) => ({
      ...prev,
      standardPrice: price,
      estimatedDurationHours: isSameLoadedEditPackage
        ? prev.estimatedDurationHours
        : selectedPkg.estimatedDurationHours || prev.estimatedDurationHours,
    }));
  }, [formData.packageId, formData.vehicleId, formData.newVehicleSize, isNewVehicle, packages, vehicles]);

  // Auto-calculate travel fee from distance unless manually overridden
  useEffect(() => {
    if (formData.location !== 'HOME_SERVICE' || travelFeeManual) return;
    const km = parseFloat(formData.distanceKm);
    const auto =
      Number.isFinite(km) && km > travelConfig.freeKm
        ? Math.round((km - travelConfig.freeKm) * travelConfig.travelRate * travelConfig.tripMultiplier)
        : 0;
    setFormData((prev) =>
      prev.travelFee === String(auto) ? prev : { ...prev, travelFee: String(auto) }
    );
  }, [formData.distanceKm, formData.location, travelConfig, travelFeeManual]);

  // Load existing bookings for the chosen date so we can flag schedule clashes.
  useEffect(() => {
    if (!formData.bookingDate) {
      setDayBookings([]);
      return;
    }
    let active = true;
    bookingAPI
      .getAll({ date: formData.bookingDate })
      .then((res) => {
        if (active) setDayBookings(res.data || []);
      })
      .catch(() => {
        if (active) setDayBookings([]);
      });
    return () => {
      active = false;
    };
  }, [formData.bookingDate]);

  // Cari pelanggan terdaftar (logic contains) via endpoint pencarian backend.
  useEffect(() => {
    if (isNewCustomer) return;
    const q = customerQuery.trim();
    if (q === '') {
      setCustomerResults(customers);
      return;
    }
    const timer = setTimeout(() => {
      customerAPI
        .getAll({ search: q })
        .then((res) => setCustomerResults(res.data || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [customerQuery, isNewCustomer, customers]);

  // Sinkronkan tulisan pada kolom kendaraan dengan kendaraan yang terpilih.
  useEffect(() => {
    const v = vehicles.find((x) => x.id === formData.vehicleId);
    if (v) setVehicleQuery(`${v.brand} ${v.model}`);
  }, [vehicles, formData.vehicleId]);

  const handleCustomerChange = (cid) => {
    setFormData((prev) => ({ ...prev, customerId: cid }));
    loadVehiclesForCustomer(cid);
  };

  const handlePickCustomer = (c) => {
    handleCustomerChange(c.id);
    setCustomerQuery(c.name);
    setCustomerDropdownOpen(false);
  };

  const handlePickVehicle = (v) => {
    setFormData((prev) => ({ ...prev, vehicleId: v.id, newVehicleSize: v.size }));
    setVehicleQuery(`${v.brand} ${v.model}`);
    setVehicleDropdownOpen(false);
  };

  const handleStaffToggle = (id) => {
    setFormData((prev) => {
      const exists = prev.staffIds.includes(id);
      return {
        ...prev,
        staffIds: exists ? prev.staffIds.filter((sid) => sid !== id) : [...prev.staffIds, id],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      let targetCustomerId = formData.customerId;
      let targetVehicleId = formData.vehicleId;

      // 1. Create customer if new
      if (isNewCustomer) {
        const cRes = await customerAPI.create({
          name: formData.newCustomerName,
          phone: formData.newCustomerPhone,
          address: formData.newCustomerAddress,
        });
        targetCustomerId = cRes.data.id;
      }

      // 2. Create vehicle if new
      if (isNewVehicle || isNewCustomer) {
        const vRes = await vehicleAPI.create({
          customerId: targetCustomerId,
          brand: formData.newVehicleBrand,
          model: formData.newVehicleModel,
          size: formData.newVehicleSize,
          plateNumber: formData.newVehiclePlateNumber,
          color: formData.newVehicleColor,
        });
        targetVehicleId = vRes.data.id;
      }

      // 3. Create booking
      const customPriceVal = formData.isCustomPrice && formData.customPrice
        ? parseFloat(formData.customPrice)
        : null;

      const payload = {
        customerId: targetCustomerId,
        vehicleId: targetVehicleId,
        packageId: Number(formData.packageId),
        bookingDate: formData.bookingDate,
        startTime: formData.startTime.length === 5 ? formData.startTime + ':00' : formData.startTime,
        estimatedDurationHours: parseFloat(formData.estimatedDurationHours),
        location: formData.location,
        homeServiceAddress: formData.location === 'HOME_SERVICE' ? formData.homeServiceAddress : null,
        serviceArea: formData.location === 'HOME_SERVICE' ? formData.serviceArea || null : null,
        distanceKm: formData.location === 'HOME_SERVICE' ? parseFloat(formData.distanceKm) || null : null,
        travelFee:
          formData.location === 'HOME_SERVICE' && travelFeeManual && formData.travelFee !== ''
            ? parseFloat(formData.travelFee) || 0
            : null,
        customPrice: customPriceVal,
        customPriceReason: formData.isCustomPrice ? formData.customPriceReason : null,
        notes: formData.notes,
        staffIds: formData.staffIds,
      };

      if (isEdit) {
        await bookingAPI.update(editId, payload);
        showToast('Booking berhasil diperbarui!', 'success');
      } else {
        await bookingAPI.create(payload);
        showToast('Booking baru berhasil dibuat!', 'success');
      }
      navigate('/booking');
    } catch (err) {
      const data = err.response?.data;
      const fieldErrors = data?.fieldErrors;
      if (fieldErrors && Object.keys(fieldErrors).length) {
        const detail = Object.entries(fieldErrors)
          .map(([field, message]) => `• ${BOOKING_FIELD_LABELS[field] || field}: ${message}`)
          .join('\n');
        setFormError(`Data berikut belum lengkap atau tidak valid:\n${detail}`);
        showToast('Ada data yang belum lengkap — lihat detail di bagian bawah form.', 'error');
      } else {
        const msg = data?.message || 'Gagal membuat booking. Periksa kelengkapan data.';
        setFormError(msg);
        showToast(msg, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatRupiah = (val) => {
    if (!val) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm font-label text-text-muted">Memuat formulir booking...</p>
      </div>
    );
  }

  const finalCalculatedPrice = formData.isCustomPrice && formData.customPrice
    ? parseFloat(formData.customPrice)
    : formData.standardPrice;

  const isHomeService = formData.location === 'HOME_SERVICE';
  const enteredKm = parseFloat(formData.distanceKm);
  const billableKm = Number.isFinite(enteredKm) ? Math.max(0, enteredKm - travelConfig.freeKm) : 0;
  const travelFeeValue = isHomeService ? parseFloat(formData.travelFee) || 0 : 0;
  const customerTotal = (finalCalculatedPrice || 0) + travelFeeValue;
  const serviceForCommission = finalCalculatedPrice || 0;
  const assignedCount = formData.staffIds.length;

  // Each technician's own commission rate wins; blank => global default.
  const resolveCommissionRate = (staff) => {
    const raw = staff?.commissionRate;
    if (raw === null || raw === undefined || raw === '') return travelConfig.commissionRate;
    const n = Number(raw);
    if (!Number.isFinite(n)) return travelConfig.commissionRate;
    return n > 1 ? n / 100 : n;
  };
  const formatRatePct = (rate) => {
    const p = rate * 100;
    return Number.isInteger(p) ? `${p}` : p.toFixed(1);
  };
  const laborRows = formData.staffIds.map((id) => {
    const staff = staffList.find((s) => s.id === id);
    const rate = resolveCommissionRate(staff);
    const commission = serviceForCommission * rate;
    return {
      id,
      name: staff?.fullName || `Staf #${id}`,
      rate,
      commission,
      payout: travelConfig.basePay + travelFeeValue + commission,
    };
  });
  const totalLaborCost = laborRows.reduce((sum, row) => sum + row.payout, 0);

  // Client-side schedule clash detection (same staff, overlapping time).
  const toMinutes = (t) => {
    if (!t) return null;
    const [h, m] = String(t).substring(0, 5).split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };
  const conflictInfo = (() => {
    const start = toMinutes(formData.startTime);
    const dur = (parseFloat(formData.estimatedDurationHours) || 0) * 60;
    if (start == null || !formData.staffIds.length) return [];
    const end = start + dur;
    const list = [];
    formData.staffIds.forEach((sid) => {
      const staffName = staffList.find((s) => s.id === sid)?.fullName || `Staf #${sid}`;
      dayBookings.forEach((b) => {
        if (editId && b.id === Number(editId)) return;
        if (b.status === 'CANCELLED') return;
        if (!b.assignedStaff?.some((s) => s.id === sid)) return;
        const bStart = toMinutes(b.startTime);
        if (bStart == null) return;
        const bEnd = bStart + (b.estimatedDurationHours || 0) * 60;
        if (start < bEnd && bStart < end) {
          list.push({
            staffName,
            bookingId: b.id,
            bookingStart: String(b.startTime).substring(0, 5),
            customerName: b.customerName,
          });
        }
      });
    });
    return list;
  })();

  const vehicleResults = (() => {
    const q = vehicleQuery.trim().toLowerCase();
    if (q === '') return vehicles;
    return vehicles.filter((v) =>
      `${v.brand} ${v.model} ${v.plateNumber || ''}`.toLowerCase().includes(q)
    );
  })();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg bg-card-bg-alt border border-border text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            {isEdit ? 'Edit Booking Layanan' : 'Buat Booking Layanan Baru'}
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Daftarkan booking studio atau home service dengan kalkulasi harga otomatis
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION 1: PELANGGAN & KONTAK */}
        <div className="p-6 rounded-xl bg-card-bg border border-border/80 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-heading font-semibold text-text-primary">
                1. Data Pelanggan
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsNewCustomer(false)}
                className={`px-3 py-1 rounded text-xs font-label ${
                  !isNewCustomer
                    ? 'bg-primary text-white font-semibold'
                    : 'bg-card-bg-alt text-text-secondary'
                }`}
              >
                Pilih Terdaftar
              </button>
              <button
                type="button"
                onClick={() => setIsNewCustomer(true)}
                className={`px-3 py-1 rounded text-xs font-label ${
                  isNewCustomer
                    ? 'bg-primary text-white font-semibold'
                    : 'bg-card-bg-alt text-text-secondary'
                }`}
              >
                + Pelanggan Baru
              </button>
            </div>
          </div>

          {!isNewCustomer ? (
            <div className="relative">
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Cari Pelanggan Terdaftar
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerQuery}
                  onChange={(e) => {
                    setCustomerQuery(e.target.value);
                    setCustomerDropdownOpen(true);
                  }}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  placeholder="Ketik nama atau nomor HP pelanggan…"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>

              {(() => {
                const sel = customers.find((c) => c.id === formData.customerId);
                return sel ? (
                  <p className="text-[11px] text-text-muted mt-1.5">
                    Terpilih: <strong className="text-text-primary">{sel.name}</strong> — {sel.phone}
                  </p>
                ) : null;
              })()}

              {customerDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setCustomerDropdownOpen(false)} />
                  <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-lg bg-card-bg border border-border shadow-lg">
                    {customerResults.length === 0 ? (
                      <div className="px-3 py-3 text-xs text-text-muted">
                        Pelanggan tidak ditemukan. Pakai "+ Pelanggan Baru" bila belum terdaftar.
                      </div>
                    ) : (
                      customerResults.map((c) => (
                        <button
                          type="button"
                          key={c.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handlePickCustomer(c)}
                          className="w-full text-left px-3 py-2 hover:bg-card-bg-alt border-b border-border/40 last:border-0 cursor-pointer"
                        >
                          <span className="block text-xs font-medium text-text-primary">{c.name}</span>
                          <span className="block text-[11px] text-text-muted font-mono">{c.phone}</span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required={isNewCustomer}
                  value={formData.newCustomerName}
                  onChange={(e) => setFormData({ ...formData, newCustomerName: e.target.value })}
                  placeholder="Contoh: Bpk. Bambang Wijaya"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Nomor WhatsApp *
                </label>
                <input
                  type="text"
                  required={isNewCustomer}
                  value={formData.newCustomerPhone}
                  onChange={(e) => setFormData({ ...formData, newCustomerPhone: e.target.value })}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Alamat Lengkap
                </label>
                <input
                  type="text"
                  value={formData.newCustomerAddress}
                  onChange={(e) => setFormData({ ...formData, newCustomerAddress: e.target.value })}
                  placeholder="Alamat domisili pelanggan"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 2: DATA KENDARAAN */}
        <div className="p-6 rounded-xl bg-card-bg border border-border/80 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <Car className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-heading font-semibold text-text-primary">
                2. Data Kendaraan
              </h2>
            </div>
            {!isNewCustomer && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewVehicle(false)}
                  className={`px-3 py-1 rounded text-xs font-label ${
                    !isNewVehicle
                      ? 'bg-primary text-white font-semibold'
                      : 'bg-card-bg-alt text-text-secondary'
                  }`}
                >
                  Pilih Kendaraan
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewVehicle(true)}
                  className={`px-3 py-1 rounded text-xs font-label ${
                    isNewVehicle
                      ? 'bg-primary text-white font-semibold'
                      : 'bg-card-bg-alt text-text-secondary'
                  }`}
                >
                  + Tambah Mobil
                </button>
              </div>
            )}
          </div>

          {!isNewVehicle && vehicles.length > 0 ? (
            <div className="relative">
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Pilih Kendaraan Milik Pelanggan
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vehicleQuery}
                  onChange={(e) => {
                    setVehicleQuery(e.target.value);
                    setVehicleDropdownOpen(true);
                  }}
                  onFocus={() => setVehicleDropdownOpen(true)}
                  placeholder="Ketik merek, model, atau plat nomor…"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>

              {(() => {
                const sel = vehicles.find((v) => v.id === formData.vehicleId);
                return sel ? (
                  <p className="text-[11px] text-text-muted mt-1.5">
                    Terpilih: <strong className="text-text-primary">{sel.brand} {sel.model}</strong>{' '}
                    ({sel.plateNumber || 'Tanpa Plat'}) — Ukuran {sel.size}
                  </p>
                ) : null;
              })()}

              {vehicleDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setVehicleDropdownOpen(false)} />
                  <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto rounded-lg bg-card-bg border border-border shadow-lg">
                    {vehicleResults.length === 0 ? (
                      <div className="px-3 py-3 text-xs text-text-muted">
                        Kendaraan tidak ditemukan.
                      </div>
                    ) : (
                      vehicleResults.map((v) => (
                        <button
                          type="button"
                          key={v.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handlePickVehicle(v)}
                          className="w-full text-left px-3 py-2 hover:bg-card-bg-alt border-b border-border/40 last:border-0 cursor-pointer"
                        >
                          <span className="block text-xs font-medium text-text-primary">
                            {v.brand} {v.model}
                          </span>
                          <span className="block text-[11px] text-text-muted font-mono">
                            {v.plateNumber || 'Tanpa Plat'} — Ukuran {v.size}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Merek Mobil *
                </label>
                <input
                  type="text"
                  required
                  value={formData.newVehicleBrand}
                  onChange={(e) => setFormData({ ...formData, newVehicleBrand: e.target.value })}
                  placeholder="Contoh: Porsche, BMW, Toyota"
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
                  value={formData.newVehicleModel}
                  onChange={(e) => setFormData({ ...formData, newVehicleModel: e.target.value })}
                  placeholder="Contoh: Macan GTS, Alphard"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Ukuran Kendaraan (Size) *
                </label>
                <select
                  value={formData.newVehicleSize}
                  onChange={(e) => setFormData({ ...formData, newVehicleSize: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary font-semibold text-emerald-400"
                >
                  <option value="S">Size S (Small Hatchback/Sedan)</option>
                  <option value="M">Size M (Medium Sedan/Crossover)</option>
                  <option value="L">Size L (Large SUV/Estate)</option>
                  <option value="XL">Size XL (Extra Large MPV/Van)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Nomor Plat Polisi
                </label>
                <input
                  type="text"
                  value={formData.newVehiclePlateNumber}
                  onChange={(e) => setFormData({ ...formData, newVehiclePlateNumber: e.target.value })}
                  placeholder="Contoh: B 1234 GLA"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary uppercase focus:outline-none focus:border-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                  Warna Cat Kendaraan
                </label>
                <input
                  type="text"
                  value={formData.newVehicleColor}
                  onChange={(e) => setFormData({ ...formData, newVehicleColor: e.target.value })}
                  placeholder="Contoh: Chalk Grey, Obsidian Black"
                  className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}
        </div>

        {/* SECTION 3: PAKET LAYANAN & JADWAL */}
        <div className="p-6 rounded-xl bg-card-bg border border-border/80 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-border/60">
            <Package className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-heading font-semibold text-text-primary">
              3. Paket Layanan & Jadwal
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Pilih Paket Layanan *
              </label>
              <select
                value={formData.packageId}
                onChange={(e) => setFormData({ ...formData, packageId: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.categoryName}] {p.name} {p.productName ? `— ${p.productName}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Tanggal Booking *
              </label>
              <input
                type="date"
                required
                value={formData.bookingDate}
                onChange={(e) => setFormData({ ...formData, bookingDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Jam Mulai Pengerjaan *
              </label>
              <input
                type="time"
                required
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Estimasi Durasi (Jam)
              </label>
              <input
                type="number"
                min="0.25"
                max="240"
                step="0.25"
                value={formData.estimatedDurationHours}
                onChange={(e) => setFormData({ ...formData, estimatedDurationHours: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Lokasi Pengerjaan *
              </label>
              <select
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary font-medium"
              >
                <option value="WORKSHOP">Studio Workshop Utama</option>
                <option value="HOME_SERVICE">Home Service (Kunjungan ke Lokasi)</option>
              </select>
            </div>

            {formData.location === 'HOME_SERVICE' && (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                    Alamat Home Service *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.homeServiceAddress}
                    onChange={(e) => setFormData({ ...formData, homeServiceAddress: e.target.value })}
                    placeholder="Alamat lengkap lokasi garasi/rumah pelanggan"
                    className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                    Wilayah / Area Layanan
                  </label>
                  <input
                    type="text"
                    value={formData.serviceArea}
                    onChange={(e) => setFormData({ ...formData, serviceArea: e.target.value })}
                    placeholder="Contoh: Jakarta Selatan"
                    className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                    Jarak dari Studio (km)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1000"
                    step="0.5"
                    value={formData.distanceKm}
                    onChange={(e) => setFormData({ ...formData, distanceKm: e.target.value })}
                    placeholder="Contoh: 15"
                    className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="sm:col-span-2 p-3.5 rounded-lg bg-card-bg-alt border border-border/60 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-label font-medium text-text-secondary block">
                        Uang Jalan Home Service (Otomatis)
                      </span>
                      <span className="text-[11px] text-text-muted">
                        {travelConfig.freeKm} km pertama gratis, lalu {formatRupiah(travelConfig.travelRate)}/km
                        {travelConfig.tripMultiplier > 1 ? ` × ${travelConfig.tripMultiplier}` : ''} — bisa
                        disesuaikan manual
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max="100000000"
                      value={formData.travelFee}
                      onChange={(e) => {
                        setTravelFeeManual(true);
                        setFormData({ ...formData, travelFee: e.target.value });
                      }}
                      className="w-40 px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono text-right focus:outline-none focus:border-primary"
                    />
                  </div>
                  {Number.isFinite(enteredKm) && enteredKm > 0 && (
                    <p className="text-[11px] text-text-muted font-mono">
                      Perhitungan: {enteredKm} km − {travelConfig.freeKm} km gratis = {billableKm} km ×{' '}
                      {formatRupiah(travelConfig.travelRate)}
                      {travelConfig.tripMultiplier > 1 ? ` × ${travelConfig.tripMultiplier}` : ''} ={' '}
                      <strong className="text-text-primary">{formatRupiah(travelFeeValue)}</strong>
                    </p>
                  )}
                  {travelFeeManual && (
                    <button
                      type="button"
                      onClick={() => setTravelFeeManual(false)}
                      className="text-[11px] text-primary hover:underline cursor-pointer"
                    >
                      Hitung ulang otomatis dari jarak
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* SECTION 4: PENUGASAN STAF */}
        <div className="p-6 rounded-xl bg-card-bg border border-border/80 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div className="flex items-center gap-2">
              <Users2 className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-heading font-semibold text-text-primary">
                4. Penugasan Staf / Teknisi Detailer
              </h2>
            </div>
            <span className="text-xs text-text-muted">
              {formData.staffIds.length} Staf Ditugaskan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {staffList.map((staff) => {
              const selected = formData.staffIds.includes(staff.id);
              return (
                <div
                  key={staff.id}
                  onClick={() => handleStaffToggle(staff.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                    selected
                      ? 'bg-primary/26 border-primary text-text-primary font-semibold'
                      : 'bg-card-bg-alt border-border text-text-secondary hover:border-border-light'
                  }`}
                >
                  <div>
                    <p className="text-xs font-label">{staff.fullName}</p>
                    <p className="text-[10px] text-text-muted mt-0.5">{staff.position}</p>
                  </div>
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      selected ? 'bg-primary border-primary text-white' : 'border-border-light'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" />}
                  </div>
                </div>
              );
            })}
          </div>

          {conflictInfo.length > 0 && (
            <div className="p-3.5 rounded-lg bg-notice-warning-bg border border-notice-warning-border text-notice-warning-text text-xs space-y-1">
              <div className="flex items-center gap-2 font-label font-semibold text-warning">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                Kemungkinan Jadwal Bertabrakan
              </div>
              {conflictInfo.map((c, i) => (
                <p key={`${c.bookingId}-${i}`} className="leading-relaxed">
                  <strong>{c.staffName}</strong> sudah menangani booking lain pukul{' '}
                  {c.bookingStart} WIB ({c.customerName}) pada tanggal ini.
                </p>
              ))}
              <p className="text-[11px] text-notice-warning-text/80 italic">
                Periksa kembali jam pengerjaan atau pilih teknisi lain agar tidak bertabrakan.
              </p>
            </div>
          )}

          {assignedCount > 0 && (
            <div className="p-3.5 rounded-lg bg-card-bg-alt border border-border/60 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-text-secondary">
                  Estimasi biaya tenaga kerja ({assignedCount} teknisi)
                </span>
                <span className="font-mono font-semibold text-text-primary">
                  {formatRupiah(totalLaborCost)}
                </span>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-border/50">
                {laborRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] font-mono"
                  >
                    <span className="text-text-secondary font-label font-medium">
                      {row.name}{' '}
                      <span className="text-text-muted">· komisi {formatRatePct(row.rate)}%</span>
                    </span>
                    <span className="text-text-muted">
                      upah {formatRupiah(travelConfig.basePay)} + jalan{' '}
                      {formatRupiah(travelFeeValue)} + komisi {formatRupiah(row.commission)} ={' '}
                      <strong className="text-text-primary">{formatRupiah(row.payout)}</strong>
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-text-muted italic">
                Uang jalan ditanggung pelanggan sekali ({formatRupiah(travelFeeValue)}), namun tiap teknisi
                menerimanya penuh.
              </p>
            </div>
          )}
        </div>

        {/* SECTION 5: HARGA & PEMBAYARAN */}
        <div className="p-6 rounded-xl bg-card-bg border border-border/80 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-border/60">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-heading font-semibold text-text-primary">
              5. Aturan Harga & Billing
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            {/* Standard Price Display */}
            <div className="p-4 rounded-xl bg-card-bg-alt border border-border/60">
              <span className="text-xs text-text-muted block mb-1">
                Harga Standar Pricelist (Berdasarkan Size & Paket)
              </span>
              <span className="text-2xl font-heading font-bold text-text-primary">
                {formatRupiah(formData.standardPrice)}
              </span>
              <p className="text-[11px] text-text-muted mt-1">
                Sesuai matriks database paket dan ukuran kendaraan
              </p>
            </div>

            {/* Custom Price Toggle */}
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isCustomPrice}
                  onChange={(e) => setFormData({ ...formData, isCustomPrice: e.target.checked })}
                  className="rounded border-border text-primary focus:ring-primary w-4 h-4 bg-input-bg"
                />
                <span className="text-xs font-label font-medium text-text-primary">
                  Gunakan Harga Khusus / Custom Price (Owner Override)
                </span>
              </label>

              {formData.isCustomPrice && (
                <div className="space-y-2 pt-2">
                  <input
                    type="number"
                    min="0"
                    max="1000000000"
                    value={formData.customPrice}
                    onChange={(e) => setFormData({ ...formData, customPrice: e.target.value })}
                    placeholder="Nominal harga khusus (Rp)"
                    className="w-full px-3 py-2 rounded-lg bg-input-bg border border-primary text-sm text-text-primary font-mono focus:outline-none"
                  />
                  <input
                    type="text"
                    value={formData.customPriceReason}
                    onChange={(e) => setFormData({ ...formData, customPriceReason: e.target.value })}
                    placeholder="Alasan harga khusus (misal: Diskon Member VIP, Promo Launching)"
                    className="w-full px-3 py-1.5 rounded-lg bg-input-bg border border-input-border text-xs text-text-secondary focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Final Price Summary Box */}
          <div className="p-4 rounded-lg bg-highlight-bg border border-highlight-border space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-secondary">
                Nilai Layanan {formData.isCustomPrice ? '(Custom Price)' : '(Harga Matrix)'}
              </span>
              <span className="font-mono text-text-primary">{formatRupiah(finalCalculatedPrice || 0)}</span>
            </div>
            {isHomeService && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-text-secondary">Uang Jalan Home Service</span>
                <span className="font-mono text-text-primary">{formatRupiah(travelFeeValue)}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-highlight-border">
              <span className="text-xs font-label uppercase tracking-wider text-primary font-semibold">
                Total Dibayar Pelanggan
              </span>
              <span className="text-2xl font-heading font-bold text-text-primary">
                {formatRupiah(customerTotal)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Catatan Khusus Booking (Opsional)
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Contoh: Pelanggan minta serah terima sebelum jam 17:00"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {formError && (
          <div className="p-4 rounded-lg bg-danger/18 border border-danger/45 text-danger text-xs whitespace-pre-line leading-relaxed">
            {formError}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" size="md" onClick={() => navigate(-1)} disabled={submitting}>
            Batal
          </Button>
          <Button variant="primary" size="md" type="submit" loading={submitting}>
            {isEdit ? 'Simpan Perubahan' : 'Simpan & Konfirmasi Booking'}
          </Button>
        </div>
      </form>
    </div>
  );
}

