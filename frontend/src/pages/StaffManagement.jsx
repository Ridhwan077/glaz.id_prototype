import { useState, useEffect } from 'react';
import {
  Users2,
  Plus,
  User,
  Phone,
  Briefcase,
  Percent,
  CheckCircle,
  Clock,
  Edit2,
  Eye,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import { staffAPI } from '../services/api';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function StaffManagement() {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal Create/Edit Staff
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [staffForm, setStaffForm] = useState({
    username: '',
    password: '',
    fullName: '',
    phone: '',
    address: '',
    position: 'Detailer',
    commissionRate: 5.0,
    isActive: true,
  });

  const { showToast } = useToast();

  const fetchStaff = async () => {
    try {
      const res = await staffAPI.getAll();
      setStaffList(res.data || []);
    } catch (err) {
      showToast('Gagal memuat data staf', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const handleOpenCreate = () => {
    setEditingStaff(null);
    setStaffForm({
      username: '',
      password: '',
      fullName: '',
      phone: '',
      address: '',
      position: 'Detailer',
      commissionRate: 5.0,
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (s) => {
    setEditingStaff(s);
    setStaffForm({
      username: s.username,
      password: '',
      fullName: s.fullName,
      phone: s.phone || '',
      address: s.address || '',
      position: s.position || 'Detailer',
      commissionRate: s.commissionRate || 5.0,
      isActive: s.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingStaff) {
        await staffAPI.update(editingStaff.id, staffForm);
        showToast('Data staf berhasil diperbarui', 'success');
      } else {
        await staffAPI.create(staffForm);
        showToast('Staf baru berhasil didaftarkan', 'success');
      }
      setModalOpen(false);
      fetchStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menyimpan data staf', 'error');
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
            Manajemen Tim Teknisi & Staf Studio
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Kelola data staf detailer, rate komisi standar (5%), dan riwayat alokasi pekerjaan
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Staf</span>
        </button>
      </div>

      {/* Staff Grid Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {staffList.map((s) => (
          <div
            key={s.id}
            className="p-5 rounded-xl bg-card-bg border border-border/80 flex flex-col justify-between hover:border-emerald-500/40 transition-colors shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-full bg-primary/30 border border-primary/50 flex items-center justify-center text-sm font-heading font-bold text-secondary">
                  {s.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <button
                  onClick={() => handleOpenEdit(s)}
                  className="p-1.5 rounded bg-card-bg-alt border border-border hover:border-border-light text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                  title="Ubah Data"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <h3 className="text-sm font-heading font-bold text-text-primary">
                {s.fullName}
              </h3>
              <p className="text-xs text-emerald-400 font-label mt-0.5">{s.position}</p>
              <p className="text-[11px] text-text-muted mt-0.5 font-mono">@{s.username}</p>

              <div className="mt-4 pt-3 border-t border-border/60 space-y-1.5 text-xs text-text-secondary">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-text-muted" />
                  <span>{s.phone || '-'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Percent className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Komisi: {s.commissionRate}% per Revenue</span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
              <span className="text-text-muted text-[11px]">Total Pekerjaan:</span>
              <span className="font-mono font-bold text-text-primary px-2 py-0.5 rounded bg-card-bg-alt border border-border">
                {s.assignedTasksCount} Tugas
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* CREATE / EDIT STAFF MODAL */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? `Ubah Data: ${editingStaff.fullName}` : 'Daftarkan Staf / Teknisi Baru'}
        subtitle="Data akun login dan profil teknisi detailing studio"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nama Lengkap Staf *
            </label>
            <input
              type="text"
              required
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
              placeholder="Contoh: Ahmad Rizky"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Username Login {!editingStaff && '*'}
              </label>
              <input
                type="text"
                value={staffForm.username}
                onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
                placeholder="ahmad.rizky"
                disabled={!!editingStaff}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary disabled:opacity-50 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Password {!editingStaff && '*'}
              </label>
              <input
                type="password"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                placeholder={editingStaff ? 'Kosongkan jika tak diubah' : 'Min 6 karakter'}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Posisi / Jabatan
              </label>
              <input
                type="text"
                value={staffForm.position}
                onChange={(e) => setStaffForm({ ...staffForm, position: e.target.value })}
                placeholder="Detailer / Senior Coating"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Komisi (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={staffForm.commissionRate}
                onChange={(e) => setStaffForm({ ...staffForm, commissionRate: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              value={staffForm.phone}
              onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
              placeholder="0812-xxxx-xxxx"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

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
              Simpan Staf
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

