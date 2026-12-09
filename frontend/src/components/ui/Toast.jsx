import { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success', duration = 4000) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`
              pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 
              rounded-lg shadow-xl border text-sm backdrop-blur-md transition-all
              animate-in slide-in-from-bottom-5 duration-300
              ${toast.type === 'success' ? 'bg-[#103B2C]/90 text-white border-success/40' : ''}
              ${toast.type === 'error' ? 'bg-danger/90 text-white border-danger/40' : ''}
              ${toast.type === 'warning' ? 'bg-warning/90 text-neutral border-warning/40' : ''}
              ${toast.type === 'info' ? 'bg-info/90 text-white border-info/40' : ''}
            `}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-white flex-shrink-0" />}
              {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-neutral flex-shrink-0" />}
              {toast.type === 'info' && <Info className="w-4 h-4 text-white flex-shrink-0" />}
              <span className="font-body leading-snug">{toast.message}</span>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 rounded opacity-70 hover:opacity-100 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

