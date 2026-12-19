import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ui/Toast';
import { systemAPI } from '../services/api';
import { Lock, User, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';
import GlazLogo from '../components/ui/GlazLogo';
import ThemeToggle from '../components/ui/ThemeToggle';

export default function Login() {
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [systemOnline, setSystemOnline] = useState(false); // default merah (fail-closed) sampai backend terbukti UP

  const { login } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await systemAPI.health();
        const isUp =
          res.status === 200 &&
          res.data?.status === 'UP' &&
          res.data?.database === 'UP';
        if (active) setSystemOnline(isUp);
      } catch {
        if (active) setSystemOnline(false);
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const userData = await login(username, password);
      showToast(`Selamat datang kembali, ${userData.fullName}!`, 'success');
      navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal masuk. Periksa username dan password Anda.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (user, pass) => {
    setUsername(user);
    setPassword(pass);
  };

  return (
    <div className="min-h-screen bg-page-bg flex flex-col justify-center items-center px-4 relative overflow-hidden transition-colors duration-200">
      {/* Indicator + Theme Toggle */}
      <div className="absolute top-5 right-5 z-20 flex items-center gap-3">
        <div
          className={`flex items-center gap-2 px-3 py-1 rounded border text-[11px] font-label ${
            systemOnline === null
              ? 'border-border text-text-muted'
              : systemOnline
                ? 'border-success/40 text-success'
                : 'border-danger/40 text-danger'
          }`}
          title={
            systemOnline === null
              ? 'Memeriksa koneksi sistem…'
              : systemOnline
                ? 'Sistem & database terhubung'
                : 'Sistem atau database tidak terhubung'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              systemOnline === null ? 'bg-text-muted' : systemOnline ? 'bg-success' : 'bg-danger'
            }`}
          />
          <span>
            {systemOnline === null
              ? 'Memeriksa…'
              : systemOnline
                ? 'Sistem Aktif'
                : 'Sistem Tidak Terhubung'}
          </span>
        </div>
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md z-10">
        {/* Brand */}
        <div className="mb-8">
          <GlazLogo size={52} className="mb-3" />
          <p className="text-xs font-label text-text-muted">
            Sistem operasional studio autodetailing
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-card-bg border border-border rounded-xl p-8 shadow-sm">
          <h2 className="text-lg font-heading font-semibold text-text-primary mb-1">
            Masuk ke Sistem
          </h2>
          <p className="text-xs text-text-secondary mb-6">
            Gunakan akun Owner atau Staf untuk mengakses sistem operasional
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-danger/18 border border-danger/45 text-xs text-danger">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  placeholder="Masukkan username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Masukkan password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-md bg-primary hover:bg-primary-light text-white font-label font-semibold text-sm transition-colors duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Login Fillers */}
          <div className="mt-6 pt-5 border-t border-border/60">
            <p className="text-[11px] font-label text-text-muted text-center mb-2.5">
              Pilihan Akun Uji Coba:
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('owner', 'admin123')}
                className="px-2.5 py-1.5 rounded bg-card-bg-alt border border-border hover:border-primary/50 text-[11px] text-text-secondary hover:text-text-primary text-center transition-all cursor-pointer"
              >
                Owner Studio
                <span className="block text-[9px] text-text-muted">owner / admin123</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('ahmad.rizky', 'staff123')}
                className="px-2.5 py-1.5 rounded bg-card-bg-alt border border-border hover:border-primary/50 text-[11px] text-text-secondary hover:text-text-primary text-center transition-all cursor-pointer"
              >
                Staff (Ahmad)
                <span className="block text-[9px] text-text-muted">ahmad.rizky / staff123</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

