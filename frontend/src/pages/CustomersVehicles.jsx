import { useState, useEffect } from 'react';
import {
  Users,
  Car,
  Plus,
  Search,
  Phone,
  MapPin,
  Calendar,
  Eye,
  Trash2,
  FileText,
  Loader2,
  Edit,
} from 'lucide-react';
import { customerAPI, vehicleAPI } from '../services/api';
import LicensePlate from '../components/ui/LicensePlate';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function CustomersVehicles() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Selected customer for detail/view vehicles
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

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

  const fetchCustomers = async () => {
    try {
      const res = await customerAPI.getAll({ search });
      setCustomers(res.data || []);
    } catch (err) {
      showToast('Gagal memuat data pelanggan', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const handleOpenCustomerDetail = async (c) => {
    try {
      const res = await customerAPI.getById(c.id);
      setSelectedCustomer(res.data);
      setDetailModalOpen(true);
    } catch (err) {
      showToast('Gagal memuat detail pelanggan', 'error');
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
      fetchCustomers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menambahkan pelanggan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddVehicle = (customerId) => {
    setVehicleForm({
      customerId: customerId,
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
      if (selectedCustomer && selectedCustomer.id === vehicleForm.customerId) {
        handleOpenCustomerDetail(selectedCustomer);
      }
      fetchCustomers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menambahkan kendaraan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Data Pelanggan & Garasi Kendaraan
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Database profil pemilik mobil premium, kontak WhatsApp, dan unit terdaftar
          </p>
        </div>

        <button
          onClick={() => setCustomerModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pelanggan</span>
        </button>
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
        <div className="text-xs text-text-muted">
          Total {customers.length} Pelanggan
        </div>
      </div>

      {/* Customers Table */}
      <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                <th className="py-3.5 px-6">Pelanggan</th>
                <th className="py-3.5 px-6">WhatsApp</th>
                <th className="py-3.5 px-6">Domisili / Alamat</th>
                <th className="py-3.5 px-6 text-center">Unit Kendaraan</th>
                <th className="py-3.5 px-6 text-center">Total Booking</th>
                <th className="py-3.5 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    Tidak ada data pelanggan yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => handleOpenCustomerDetail(c)}
                    className="hover:bg-card-bg/60 transition-colors cursor-pointer"
                  >
                    <td className="py-4 px-6">
                      <div className="font-heading font-medium text-text-primary text-sm">
                        {c.name}
                      </div>
                      {c.notes && (
                        <div className="text-[11px] text-text-muted mt-0.5 line-clamp-1">
                          {c.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-4 px-6 font-mono text-text-secondary">
                      {c.phone}
                    </td>

                    <td className="py-4 px-6 text-text-secondary max-w-xs truncate">
                      {c.address || '-'}
                    </td>

                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/20 text-emerald-300 font-bold border border-primary/40 text-xs">
                        <Car className="w-3 h-3" />
                        {c.vehicleCount} Unit
                      </span>
                    </td>

                    <td className="py-4 px-6 text-center">
                      <span className="text-xs text-text-secondary font-mono font-medium">
                        {c.bookingCount} kali
                      </span>
                    </td>

                    <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenAddVehicle(c.id)}
                          className="px-2 py-1 rounded bg-card-bg border border-border hover:border-emerald-500/50 text-[11px] text-emerald-400 font-label flex items-center gap-1"
                          title="Tambah Mobil"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Mobil</span>
                        </button>
                        <button
                          onClick={() => handleOpenCustomerDetail(c)}
                          className="p-1.5 rounded bg-card-bg border border-border hover:border-border-light text-text-secondary hover:text-text-primary"
                          title="Lihat Garasi & Riwayat"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL MODAL: CUSTOMER GARAGE & VEHICLES */}
      {selectedCustomer && (
        <Modal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          title={`Garasi Kendaraan: ${selectedCustomer.name}`}
          subtitle={`Kontak: ${selectedCustomer.phone} • Alamat: ${selectedCustomer.address || '-'}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-heading font-semibold text-text-primary">
                Daftar Mobil Terdaftar ({selectedCustomer.vehicles?.length || 0} Unit)
              </h4>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenAddVehicle(selectedCustomer.id)}
                icon={Plus}
              >
                Tambah Unit Mobil
              </Button>
            </div>

            <div className="space-y-3">
              {(!selectedCustomer.vehicles || selectedCustomer.vehicles.length === 0) ? (
                <div className="p-6 text-center rounded-lg bg-card-bg-alt border border-border text-text-muted">
                  Belum ada mobil yang didaftarkan untuk pelanggan ini.
                </div>
              ) : (
                selectedCustomer.vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="p-4 rounded-xl bg-card-bg-alt border border-border flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-heading font-bold text-text-primary">
                          {v.brand} {v.model}
                        </span>
                        <LicensePlate plateNumber={v.plateNumber} />
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/30 text-emerald-400 border border-primary/50">
                          Size {v.size}
                        </span>
                      </div>
                      <div className="text-text-muted mt-1 text-[11px]">
                        Warna: {v.color || 'Tidak dicatat'} {v.notes ? `• ${v.notes}` : ''}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border">
              <Button variant="outline" size="sm" onClick={() => setDetailModalOpen(false)}>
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

