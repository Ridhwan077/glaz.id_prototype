import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Car,
  User,
  Package,
  MapPin,
  Users2,
  DollarSign,
  AlertCircle,
  ArrowLeft,
  Loader2,
  Check,
} from 'lucide-react';
import { customerAPI, vehicleAPI, serviceAPI, staffAPI, bookingAPI } from '../services/api';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function BookingForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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
    bookingDate: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    estimatedDurationHours: 3.5,
    location: 'WORKSHOP',
    homeServiceAddress: '',

    // Pricing
    standardPrice: 0,
    isCustomPrice: false,
    customPrice: '',
    customPriceReason: '',

    // Assignment & Notes
    staffIds: [],
    notes: '',
  });

  // Load initial dropdowns
  useEffect(() => {
    const loadData = async () => {
      try {
        const [cRes, pRes, sRes] = await Promise.all([
          customerAPI.getAll(),
          serviceAPI.getPackages(),
          staffAPI.getAll(),
        ]);
        setCustomers(cRes.data || []);
        setPackages(pRes.data || []);
        setStaffList(sRes.data || []);

        const preselectedCustomerId = location.state?.customerId;
        const preselectedVehicleId = location.state?.vehicleId;

        if (cRes.data && cRes.data.length > 0) {
          const initialCustomer =
            (preselectedCustomerId &&
              cRes.data.find((c) => c.id === Number(preselectedCustomerId))) ||
            cRes.data[0];
          setFormData((prev) => ({ ...prev, customerId: initialCustomer.id }));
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
      } catch (err) {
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
    } catch (err) {
      console.error(err);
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
    setFormData((prev) => ({
      ...prev,
      standardPrice: price,
      estimatedDurationHours: selectedPkg.estimatedDurationHours || prev.estimatedDurationHours,
    }));
  }, [formData.packageId, formData.vehicleId, formData.newVehicleSize, isNewVehicle, packages, vehicles]);

  const handleCustomerChange = (cid) => {
    setFormData((prev) => ({ ...prev, customerId: cid }));
    loadVehiclesForCustomer(cid);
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
        customPrice: customPriceVal,
        customPriceReason: formData.isCustomPrice ? formData.customPriceReason : null,
        notes: formData.notes,
        staffIds: formData.staffIds,
      };

      await bookingAPI.create(payload);
      showToast('Booking baru berhasil dibuat!', 'success');
      navigate('/booking');
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal membuat booking. Periksa kelengkapan data.';
      showToast(msg, 'error');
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
            Buat Booking Layanan Baru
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
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Pilih Pelanggan Terdaftar
              </label>
              <select
                value={formData.customerId}
                onChange={(e) => handleCustomerChange(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                  </option>
                ))}
              </select>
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
                  Pilih Garasi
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
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Pilih Kendaraan Milik Pelanggan
              </label>
              <select
                value={formData.vehicleId}
                onChange={(e) => {
                  const vid = Number(e.target.value);
                  const selV = vehicles.find((v) => v.id === vid);
                  setFormData((prev) => ({
                    ...prev,
                    vehicleId: vid,
                    newVehicleSize: selV ? selV.size : prev.newVehicleSize,
                  }));
                }}
                className="w-full px-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} ({v.plateNumber || 'Tanpa Plat'}) — Ukuran {v.size}
                  </option>
                ))}
              </select>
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
                step="0.5"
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
                      ? 'bg-primary/20 border-primary text-text-primary font-semibold'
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
          <div className="p-4 rounded-lg bg-highlight-bg border border-highlight-border flex items-center justify-between">
            <div>
              <span className="text-xs font-label uppercase tracking-wider text-emerald-400 font-semibold block">
                Total Harga Final Booking
              </span>
              <span className="text-xs text-text-secondary">
                {formData.isCustomPrice
                  ? `Menggunakan Harga Khusus (${formData.customPriceReason || 'Tanpa catatan'})`
                  : 'Mengikuti Harga Standar Matrix'}
              </span>
            </div>
            <span className="text-2xl font-heading font-bold text-text-primary">
              {formatRupiah(finalCalculatedPrice)}
            </span>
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

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" size="md" onClick={() => navigate(-1)} disabled={submitting}>
            Batal
          </Button>
          <Button variant="primary" size="md" type="submit" loading={submitting}>
            Simpan & Konfirmasi Booking
          </Button>
        </div>
      </form>
    </div>
  );
}

