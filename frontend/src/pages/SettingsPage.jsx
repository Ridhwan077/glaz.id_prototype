import { useState, useEffect, useCallback } from 'react';
import { Lock, Save, Percent, Coins, Route, Gauge, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { appSettingAPI } from '../services/api';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

const SETTING_META = {
  commission_rate: { label: 'Persentase Komisi Teknisi', unit: '%', icon: Percent },
  base_pay_per_technician: { label: 'Upah Dasar per Teknisi', unit: 'Rp', icon: Coins },
  travel_rate_per_km: { label: 'Tarif Uang Jalan per Km', unit: 'Rp/km', icon: Route },
  free_km: { label: 'Radius Gratis Uang Jalan', unit: 'km', icon: Gauge },
};

export default function SettingsPage() {
  const { user, isOwner } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('SYSTEM');

  // Owner-editable app settings (commission, pay rates, travel)
  const [settings, setSettings] = useState([]);
  const [settingsForm, setSettingsForm] = useState({});
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const res = await appSettingAPI.getAll();
      const list = res.data || [];
      setSettings(list);
      setSettingsForm(
        Object.fromEntries(
          list.map((s) => {
            if (s.settingKey === 'commission_rate') {
              const n = parseFloat(s.settingValue);
              return [s.settingKey, Number.isNaN(n) ? s.settingValue : String(n * 100)];
            }
            return [s.settingKey, s.settingValue];
          })
        )
      );
    } catch {
      showToast('Gagal memuat konfigurasi sistem', 'error');
    } finally {
      setSettingsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isOwner) loadSettings();
  }, [isOwner, loadSettings]);

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    try {
      await Promise.all(
        settings.map((s) => {
          const key = s.settingKey;
          let value = String(settingsForm[key] ?? '').trim();
          if (key === 'commission_rate') {
            const num = parseFloat(value.replace(',', '.'));
            if (!Number.isNaN(num)) value = String(num / 100);
          }
          if (value === String(s.settingValue)) return Promise.resolve();
          return appSettingAPI.update(key, { settingValue: value, description: s.description });
        })
      );
      showToast('Konfigurasi sistem berhasil disimpan', 'success');
      loadSettings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menyimpan konfigurasi', 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  const safeTab = !isOwner && activeTab === 'CONFIG' ? 'SYSTEM' : activeTab;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">
          {isOwner ? 'Pengaturan Sistem' : 'Profil & Akun Staf'}
        </h1>
        <p className="text-xs text-text-muted mt-0.5">
          {isOwner
            ? 'Informasi akun dan konfigurasi parameter operasional studio'
            : 'Informasi akun staf dan hak akses'}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('SYSTEM')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            safeTab === 'SYSTEM'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Profil &amp; Akun
        </button>

        {isOwner && (
          <button
            onClick={() => setActiveTab('CONFIG')}
            className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              safeTab === 'CONFIG'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            Konfigurasi Sistem
          </button>
        )}
      </div>

      {/* TAB 1: PROFIL & AKUN */}
      {safeTab === 'SYSTEM' && (
        <div className="space-y-6 max-w-2xl">
          <div className="p-6 rounded-xl bg-card-bg border border-border space-y-4">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Informasi Pengguna Masuk
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-text-muted block text-[11px]">Nama Lengkap:</span>
                <span className="font-heading font-semibold text-text-primary text-sm mt-0.5 block">
                  {user?.fullName}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Username:</span>
                <span className="font-mono text-text-secondary mt-0.5 block">
                  {user?.username}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Role Sistem:</span>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/45">
                  {user?.role === 'OWNER' ? 'OWNER / ADMIN' : 'STAFF STUDIO'}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Status Akun:</span>
                <span className="text-emerald-400 font-medium mt-1 block">Aktif</span>
              </div>
            </div>
          </div>

          {!isOwner && (
            <div className="p-5 rounded-xl bg-card-bg border border-border flex items-start gap-3 text-xs text-text-secondary">
              <Lock className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <span className="font-heading font-bold text-text-primary block">
                  Hak Akses Akun Staf
                </span>
                <p className="leading-relaxed">
                  Akun staf hanya memiliki akses untuk absensi, melihat jadwal dan tugas yang
                  ditugaskan, memeriksa detail kendaraan/paket/lokasi pelanggan, serta memantau
                  perubahan jadwal. Perubahan jadwal dan pengelolaan data operasional utama hanya
                  dapat dilakukan oleh Owner.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: KONFIGURASI SISTEM (OWNER ONLY) */}
      {isOwner && safeTab === 'CONFIG' && (
        <div className="space-y-4 max-w-3xl">
          <div className="p-5 rounded-xl bg-card-bg border border-border space-y-1 text-xs">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Parameter Komisi, Uang Jalan &amp; Upah Teknisi
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Nilai ini dipakai sistem untuk menghitung upah &amp; komisi teknisi otomatis pada setiap
              booking selesai. Sesuai permintaan owner, parameter dapat diubah kapan saja tanpa
              mengubah kode aplikasi.
            </p>
          </div>

          {settingsLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-primary" /> Memuat konfigurasi…
            </div>
          ) : settings.length === 0 ? (
            <div className="p-6 rounded-xl bg-card-bg border border-border text-center text-xs text-text-muted">
              Belum ada parameter konfigurasi pada database.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {settings.map((s) => {
                  const meta = SETTING_META[s.settingKey] || {
                    label: s.settingKey,
                    unit: '',
                    hint: '',
                    icon: null,
                  };
                  const Icon = meta.icon;
                  return (
                    <div key={s.settingKey} className="p-5 rounded-xl bg-card-bg border border-border space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {Icon && <Icon className="w-4 h-4 text-primary" />}
                          <label className="text-xs font-label font-semibold text-text-primary">
                            {meta.label}
                          </label>
                        </div>
                        <span className="text-[10px] font-mono text-text-muted">{meta.unit}</span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={settingsForm[s.settingKey] ?? ''}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, [s.settingKey]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
                      />
                      <p className="text-[11px] text-text-muted leading-relaxed">
                        {s.description || meta.hint}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  icon={Save}
                  onClick={handleSaveSettings}
                  loading={settingsSaving}
                >
                  Simpan Konfigurasi
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
