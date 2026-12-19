import { useState, useEffect } from 'react';
import {
  Plus,
  ShieldCheck,
  Clock,
  Edit2,
  Sparkles,
} from 'lucide-react';
import { serviceAPI } from '../services/api';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function ServicesPricing() {
  const [categories, setCategories] = useState([]);
  const [packages, setPackages] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [, setLoading] = useState(true);

  // Edit / Create Package Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [packageForm, setPackageForm] = useState({
    categoryId: '',
    name: '',
    description: '',
    productName: '',
    warrantyDuration: '',
    warrantyDescription: '',
    maintenanceInterval: '',
    estimatedDurationHours: 4.0,
    isActive: true,
    prices: {
      S: 2000000,
      M: 2300000,
      L: 2600000,
      XL: 3000000,
    },
  });

  const { showToast } = useToast();

  const loadData = async () => {
    try {
      const [catRes, pkgRes] = await Promise.all([
        serviceAPI.getCategories(),
        serviceAPI.getPackages(),
      ]);
      setCategories(catRes.data || []);
      setPackages(pkgRes.data || []);
      if (catRes.data && catRes.data.length > 0 && !selectedCategory) {
        setSelectedCategory(catRes.data[0].id);
      }
    } catch {
      showToast('Gagal memuat katalog layanan', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenCreate = () => {
    setEditingPackage(null);
    setPackageForm({
      categoryId: selectedCategory || (categories[0]?.id ?? 1),
      name: '',
      description: '',
      productName: '',
      warrantyDuration: '',
      warrantyDescription: '',
      maintenanceInterval: '',
      estimatedDurationHours: 4.0,
      isActive: true,
      prices: { S: 2000000, M: 2300000, L: 2600000, XL: 3000000 },
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (pkg) => {
    setEditingPackage(pkg);
    setPackageForm({
      categoryId: pkg.categoryId,
      name: pkg.name,
      description: pkg.description || '',
      productName: pkg.productName || '',
      warrantyDuration: pkg.warrantyDuration || '',
      warrantyDescription: pkg.warrantyDescription || '',
      maintenanceInterval: pkg.maintenanceInterval || '',
      estimatedDurationHours: pkg.estimatedDurationHours || 4.0,
      isActive: pkg.isActive,
      prices: {
        S: pkg.prices?.S || 0,
        M: pkg.prices?.M || 0,
        L: pkg.prices?.L || 0,
        XL: pkg.prices?.XL || 0,
      },
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const dur = Number(packageForm.estimatedDurationHours);
    if (packageForm.estimatedDurationHours !== '' && (!Number.isFinite(dur) || dur < 0.25 || dur > 240)) {
      showToast('Estimasi durasi paket harus antara 0,25 sampai 240 jam', 'warning');
      return;
    }
    for (const sz of ['S', 'M', 'L', 'XL']) {
      const p = Number(packageForm.prices[sz]);
      if (!Number.isFinite(p) || p < 0 || p > 500000000) {
        showToast(`Harga paket ukuran ${sz} harus antara Rp 0 dan Rp 500.000.000`, 'warning');
        return;
      }
    }
    setSubmitting(true);
    try {
      if (editingPackage) {
        await serviceAPI.updatePackage(editingPackage.id, packageForm);
        showToast('Paket layanan dan harga berhasil diperbarui', 'success');
      } else {
        await serviceAPI.createPackage(packageForm);
        showToast('Paket layanan baru berhasil ditambahkan', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menyimpan paket layanan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatRupiah = (val) => {
    if (!val) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  const filteredPackages = selectedCategory
    ? packages.filter((p) => p.categoryId === selectedCategory)
    : packages;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Layanan & Matriks Pricelist
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Daftar paket detailing, coating, PPF, kaca film, serta penentuan harga berdasarkan ukuran mobil (S, M, L, XL)
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Paket</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-border">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 rounded-lg text-xs font-label font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === cat.id
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPackages.map((pkg) => (
          <div
            key={pkg.id}
            className={`rounded-xl bg-card-bg border border-border/80 p-6 flex flex-col justify-between hover:border-emerald-500/55 transition-colors shadow-sm ${
              pkg.isActive === false ? 'opacity-65' : ''
            }`}
          >
            <div>
              {/* Header Box */}
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-label font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/45">
                      {pkg.categoryName}
                    </span>
                    {pkg.isActive === false && (
                      <span className="text-[10px] font-label font-bold uppercase tracking-wider text-danger bg-danger/15 px-2 py-0.5 rounded border border-danger/40">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-heading font-bold text-text-primary mt-1.5">
                    {pkg.name}
                  </h3>
                </div>
                <button
                  onClick={() => handleOpenEdit(pkg)}
                  className="p-1.5 rounded-lg bg-card-bg-alt border border-border hover:border-border-light text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                  title="Ubah Paket & Harga"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Description */}
              <p className="text-xs text-text-secondary line-clamp-2 mb-4 leading-relaxed">
                {pkg.description || 'Layanan treatment detailing profesional bersertifikasi.'}
              </p>

              {/* Specs & Warranties */}
              <div className="p-3 rounded-lg bg-card-bg-alt border border-border/60 space-y-2 mb-4 text-xs">
                {pkg.productName && (
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span>Produk: {pkg.productName}</span>
                  </div>
                )}
                {pkg.warrantyDuration && (
                  <div className="flex items-center gap-2 text-emerald-300 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    <span>Garansi: {pkg.warrantyDuration}</span>
                  </div>
                )}
                {pkg.estimatedDurationHours && (
                  <div className="flex items-center gap-2 text-text-muted">
                    <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Estimasi Pengerjaan: {pkg.estimatedDurationHours} Jam</span>
                  </div>
                )}
              </div>
            </div>

            {/* Price Matrix S, M, L, XL */}
            <div className="pt-4 border-t border-border/60">
              <span className="text-[10px] font-label uppercase tracking-wider text-text-muted block mb-2 font-semibold">
                Matriks Harga Berdasarkan Ukuran Mobil
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded bg-card-bg-alt border border-border/60 flex items-center justify-between gap-2 min-w-0">
                  <span className="font-bold text-text-muted font-mono flex-shrink-0">S</span>
                  <span className="font-mono font-semibold text-text-primary truncate" title={formatRupiah(pkg.prices?.S)}>
                    {formatRupiah(pkg.prices?.S)}
                  </span>
                </div>
                <div className="p-2 rounded bg-card-bg-alt border border-border/60 flex items-center justify-between gap-2 min-w-0">
                  <span className="font-bold text-text-muted font-mono flex-shrink-0">M</span>
                  <span className="font-mono font-semibold text-text-primary truncate" title={formatRupiah(pkg.prices?.M)}>
                    {formatRupiah(pkg.prices?.M)}
                  </span>
                </div>
                <div className="p-2 rounded bg-card-bg-alt border border-border/60 flex items-center justify-between gap-2 min-w-0">
                  <span className="font-bold text-text-muted font-mono flex-shrink-0">L</span>
                  <span className="font-mono font-semibold text-text-primary truncate" title={formatRupiah(pkg.prices?.L)}>
                    {formatRupiah(pkg.prices?.L)}
                  </span>
                </div>
                <div className="p-2 rounded bg-card-bg-alt border border-border/60 flex items-center justify-between gap-2 min-w-0">
                  <span className="font-bold text-text-muted font-mono flex-shrink-0">XL</span>
                  <span className="font-mono font-bold text-emerald-400 truncate" title={formatRupiah(pkg.prices?.XL)}>
                    {formatRupiah(pkg.prices?.XL)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* CREATE / EDIT PACKAGE MODAL */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPackage ? `Ubah Paket: ${editingPackage.name}` : 'Tambah Paket Layanan Baru'}
        subtitle="Atur spesifikasi paket, garansi, estimasi durasi, dan matriks harga S/M/L/XL"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Kategori Layanan *
              </label>
              <select
                value={packageForm.categoryId}
                onChange={(e) => setPackageForm({ ...packageForm, categoryId: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Nama Paket Layanan *
              </label>
              <input
                type="text"
                required
                value={packageForm.name}
                onChange={(e) => setPackageForm({ ...packageForm, name: e.target.value })}
                placeholder="Contoh: Prestige Ceramic Coating"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Deskripsi Layanan
            </label>
            <textarea
              rows={2}
              value={packageForm.description}
              onChange={(e) => setPackageForm({ ...packageForm, description: e.target.value })}
              placeholder="Deskripsi keunggulan dan tahap pengerjaan..."
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Nama Produk / Chemical
              </label>
              <input
                type="text"
                value={packageForm.productName}
                onChange={(e) => setPackageForm({ ...packageForm, productName: e.target.value })}
                placeholder="Fireball Wizard / XPEL / FX88"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Informasi Garansi
              </label>
              <input
                type="text"
                value={packageForm.warrantyDuration}
                onChange={(e) => setPackageForm({ ...packageForm, warrantyDuration: e.target.value })}
                placeholder="1-2 tahun / 5 tahun"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Interval Maintenance
              </label>
              <input
                type="text"
                value={packageForm.maintenanceInterval}
                onChange={(e) => setPackageForm({ ...packageForm, maintenanceInterval: e.target.value })}
                placeholder="6 bulan sekali"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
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
                value={packageForm.estimatedDurationHours}
                onChange={(e) => setPackageForm({ ...packageForm, estimatedDurationHours: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* MATRIKS HARGA (S, M, L, XL) */}
          <div className="pt-2">
            <label className="block text-xs font-label font-bold text-emerald-400 mb-2 uppercase tracking-wider">
              Pricelist Nominal Berdasarkan Ukuran Kendaraan (Rp) *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span className="block text-[11px] text-text-muted mb-1 font-mono">Size S</span>
                <input
                  type="number"
                  min="0"
                  max="500000000"
                  required
                  value={packageForm.prices.S}
                  onChange={(e) =>
                    setPackageForm({
                      ...packageForm,
                      prices: { ...packageForm.prices, S: parseFloat(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-input-bg border border-input-border text-xs text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <span className="block text-[11px] text-text-muted mb-1 font-mono">Size M</span>
                <input
                  type="number"
                  min="0"
                  max="500000000"
                  required
                  value={packageForm.prices.M}
                  onChange={(e) =>
                    setPackageForm({
                      ...packageForm,
                      prices: { ...packageForm.prices, M: parseFloat(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-input-bg border border-input-border text-xs text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <span className="block text-[11px] text-text-muted mb-1 font-mono">Size L</span>
                <input
                  type="number"
                  min="0"
                  max="500000000"
                  required
                  value={packageForm.prices.L}
                  onChange={(e) =>
                    setPackageForm({
                      ...packageForm,
                      prices: { ...packageForm.prices, L: parseFloat(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-input-bg border border-input-border text-xs text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <span className="block text-[11px] text-text-muted mb-1 font-mono">Size XL</span>
                <input
                  type="number"
                  min="0"
                  max="500000000"
                  required
                  value={packageForm.prices.XL}
                  onChange={(e) =>
                    setPackageForm({
                      ...packageForm,
                      prices: { ...packageForm.prices, XL: parseFloat(e.target.value) || 0 },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-input-bg border border-input-border text-xs text-text-primary font-mono focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* STATUS AKTIF PAKET */}
          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-card-bg-alt border border-border/70 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(packageForm.isActive)}
              onChange={(e) =>
                setPackageForm({ ...packageForm, isActive: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 rounded border-input-border accent-primary cursor-pointer"
            />
            <div>
              <span className="block text-xs font-label font-semibold text-text-primary">
                Paket Aktif
              </span>
              <span className="block text-[11px] text-text-muted mt-0.5">
                Paket nonaktif disembunyikan dari form booking publik tanpa menghapus riwayat booking lama.
              </span>
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submitting}>
              {editingPackage ? 'Simpan Perubahan' : 'Tambah Paket'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

