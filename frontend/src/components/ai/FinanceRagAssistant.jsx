import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Send,
  BookOpen,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Loader2,
  X,
  History,
} from 'lucide-react';
import { aiAPI } from '../../services/api';
import Button from '../ui/Button';

const STORAGE_KEY = 'glazid.rag.cards.v1';
const MAX_PINNED_VISIBLE = 3;

const SOURCE_BADGES = {
  gemini: {
    label: 'Gemini AI',
    cls: 'bg-success/18 text-success border-success/40',
  },
  ollama: {
    label: 'LLM Lokal',
    cls: 'bg-info/18 text-info border-info/40',
  },
  out_of_context: {
    label: 'Di Luar Cakupan',
    cls: 'bg-notice-badge-bg text-notice-badge-text border-notice-badge-border',
  },
  retrieval_only: {
    label: 'Ringkasan Data',
    cls: 'bg-card-bg text-text-secondary border-border',
  },
};

function loadSavedCards() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getNextCardSeq(cards) {
  let maxNum = 0;
  for (const card of cards) {
    const n = Number(String(card?.id || '').replace(/^c-/, ''));
    if (Number.isFinite(n) && n > maxNum) maxNum = n;
  }
  return maxNum;
}

function parseRagAnswer(text) {
  if (!text) return [];
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith('Tindak lanjut:')) {
        const lines = block
          .split('\n')
          .slice(1)
          .map((l) => l.replace(/^\s*[-*]\s*/, '').trim())
          .filter(Boolean);
        return { kind: 'actions', items: lines };
      }
      if (block.startsWith('Acuan:')) {
        return { kind: 'ref', text: block.replace(/^Acuan:\s*/, '').trim() };
      }
      return { kind: 'text', text: block };
    });
}

function AnswerCard({
  card,
  sourcesOpen,
  onToggleSources,
  onDismiss,
}) {
  const d = card.data || {};
  const badge = SOURCE_BADGES[d.sumber] || SOURCE_BADGES.retrieval_only;
  const blocks = parseRagAnswer(d.jawaban);
  const sources = Array.isArray(d.konteks) ? d.konteks : [];

  return (
    <div className="rounded-xl p-4 bg-card-bg-alt border border-border/90 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-border/50">
        <span className="text-xs font-medium text-text-primary truncate max-w-[65%]">
          &ldquo;{card.question}&rdquo;
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-medium ${badge.cls}`}
        >
          {badge.label}
          {d.model_llm ? ` • ${d.model_llm}` : ''}
        </span>
        {d.periode_keuangan && (
          <span className="text-[10px] font-mono text-text-muted">
            {d.periode_keuangan}
          </span>
        )}
        <button
          type="button"
          aria-label="Hapus jawaban ini"
          title="Hapus kartu jawaban"
          onClick={() => onDismiss(card.id)}
          className="ml-auto p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-card-bg cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2 text-xs text-text-primary leading-relaxed">
        {blocks.map((b, idx) => {
          if (b.kind === 'actions') {
            return (
              <div key={idx} className="pt-1">
                <span className="block font-heading font-semibold text-[11px] uppercase tracking-wide text-text-secondary mb-1">
                  Tindak Lanjut
                </span>
                <ul className="space-y-1 pl-4 list-disc marker:text-primary text-text-secondary">
                  {b.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              </div>
            );
          }
          if (b.kind === 'ref') {
            return (
              <p key={idx} className="text-[10px] font-mono text-text-muted pt-0.5">
                Acuan: {b.text}
              </p>
            );
          }
          return (
            <p key={idx} className="whitespace-pre-line">
              {b.text}
            </p>
          );
        })}
      </div>

      {sources.length > 0 && (
        <div className="pt-1.5 border-t border-border/50">
          <button
            type="button"
            onClick={() => onToggleSources(card.id)}
            className="inline-flex items-center gap-1.5 text-[11px] font-label font-medium text-text-secondary hover:text-text-primary cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            <span>Sumber rujukan ({sources.length})</span>
            {sourcesOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {sourcesOpen && (
            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
              {sources.map((src, idx) => (
                <div
                  key={src.id || idx}
                  className="p-2.5 rounded-lg bg-card-bg border border-border/70 text-[11px] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-text-primary truncate">
                      {src.sumber}
                    </span>
                    {src.skor != null && (
                      <span className="font-mono text-[10px] text-text-muted flex-shrink-0">
                        skor {Number(src.skor).toFixed(2)}
                      </span>
                    )}
                  </div>
                  <p className="font-medium text-text-secondary truncate">{src.judul}</p>
                  <p className="text-[10px] text-text-muted line-clamp-2">{src.cuplikan}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function FinanceRagAssistant({
  year,
  month,
  monthOptions,
  onChangeMonth,
  onChangeYear,
  periodLabel,
  aiData,
}) {
  const [input, setInput] = useState('');
  const [includeForecast, setIncludeForecast] = useState(true);
  const [busy, setBusy] = useState(false);
  const [askingQuestion, setAskingQuestion] = useState('');
  const [error, setError] = useState('');
  const [cards, setCards] = useState(() => loadSavedCards());
  const [expandedSources, setExpandedSources] = useState({});
  const [archiveOpen, setArchiveOpen] = useState(false);
  const seqRef = useRef(getNextCardSeq(cards));

  const hasForecastOk = aiData?.status === 'ok';
  const yearChoices = [year - 2, year - 1, year, year + 1];

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cards.slice(0, 20)));
    } catch {
      // Abaikan jika sessionStorage penuh / diblokir mode privat
    }
  }, [cards]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (busy) return;
    if (q.length < 3) {
      setError('Pertanyaan minimal 3 karakter.');
      return;
    }

    setError('');
    setAskingQuestion(q);
    setBusy(true);

    try {
      const payload = {
        pertanyaan: q,
        top_k: 4,
        year,
        month,
        include_keuangan: true,
        include_forecast: Boolean(includeForecast && hasForecastOk),
        hasil_prakiraan: includeForecast && hasForecastOk ? aiData : null,
      };
      const res = await aiAPI.ragAsk(payload);
      seqRef.current += 1;
      const newCard = {
        id: `c-${seqRef.current}`,
        question: q,
        data: res.data || {},
      };
      setCards((prev) => [newCard, ...prev]);
      setInput('');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Gagal menghubungi asisten AI.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const dismissCard = (cardId) => {
    setCards((prev) => {
      const next = prev.filter((c) => c.id !== cardId);
      if (next.length <= MAX_PINNED_VISIBLE) {
        setArchiveOpen(false);
      }
      return next;
    });
    setExpandedSources((prev) => {
      if (!prev[cardId]) return prev;
      const copy = { ...prev };
      delete copy[cardId];
      return copy;
    });
  };

  const clearAllCards = () => {
    setCards([]);
    setExpandedSources({});
    setArchiveOpen(false);
    setError('');
  };

  const toggleSources = (cardId) => {
    setExpandedSources((prev) => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  const recentCards = cards.slice(0, MAX_PINNED_VISIBLE);
  const olderCards = cards.slice(MAX_PINNED_VISIBLE);

  return (
    <div className="pt-5 mt-5 border-t border-border/80 space-y-3">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-primary/14 border border-primary/30 text-primary">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-heading font-bold text-text-primary">
              Tanya Asisten AI
            </h4>
            <p className="text-[11px] text-text-muted">
              Keuangan {periodLabel}, riwayat kas, layanan & SOP studio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Bulan konteks asisten keuangan"
            value={month}
            onChange={(e) => onChangeMonth(Number(e.target.value))}
            className="px-2.5 py-1 rounded-lg bg-input-bg border border-input-border text-[11px] text-text-primary focus:outline-none focus:border-primary"
          >
            {monthOptions.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Tahun konteks asisten keuangan"
            value={year}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            className="px-2.5 py-1 rounded-lg bg-input-bg border border-input-border text-[11px] text-text-primary focus:outline-none focus:border-primary"
          >
            {yearChoices.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Prompt input */}
      <form onSubmit={handleSubmit} className="space-y-1.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={1000}
            placeholder="Tanyakan ringkasan kas, layanan terlaris, upah teknisi, atau prakiraan..."
            className="flex-1 px-3.5 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={Send}
            loading={busy}
            disabled={busy || input.trim().length < 3}
            className="sm:w-auto w-full"
          >
            {cards.length > 0 ? 'Tanya Lagi' : 'Tanya AI'}
          </Button>
        </div>

        {hasForecastOk && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeForecast}
              onChange={(e) => setIncludeForecast(e.target.checked)}
              className="rounded border-input-border accent-primary cursor-pointer"
            />
            <span>Sertakan konteks prakiraan minggu target</span>
          </label>
        )}
      </form>

      {/* Error banner */}
      {error && (
        <div className="p-3 rounded-lg bg-notice-warning-bg border border-notice-warning-border flex items-start gap-2 text-xs text-notice-warning-text">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span className="break-all">{error}</span>
        </div>
      )}

      {/* Loading indicator above stack where newest card will appear */}
      {busy && (
        <div className="rounded-xl p-3.5 bg-card-bg-alt border border-border/80 flex items-center gap-2.5 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin text-primary flex-shrink-0" />
          <span className="truncate">
            Menganalisis &ldquo;{askingQuestion}&rdquo;…
          </span>
        </div>
      )}

      {/* Stacked answer cards (newest first, dismissable with X) */}
      {recentCards.length > 0 && (
        <div className="space-y-2.5">
          {recentCards.map((card) => (
            <AnswerCard
              key={card.id}
              card={card}
              sourcesOpen={Boolean(expandedSources[card.id])}
              onToggleSources={toggleSources}
              onDismiss={dismissCard}
            />
          ))}

          {/* Overflow archive bar so older answers stay accessible without bloating the page */}
          {olderCards.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-card-bg border border-border/80 text-[11px]">
                <button
                  type="button"
                  onClick={() => setArchiveOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 font-label font-medium text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-primary" />
                  <span>
                    {archiveOpen
                      ? `Sembunyikan riwayat sebelumnya (${olderCards.length})`
                      : `Lihat riwayat sebelumnya (${olderCards.length} jawaban)`}
                  </span>
                  {archiveOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={clearAllCards}
                  className="text-[11px] font-label text-text-muted hover:text-danger cursor-pointer"
                >
                  Hapus semua
                </button>
              </div>

              {archiveOpen && (
                <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                  {olderCards.map((card) => (
                    <AnswerCard
                      key={card.id}
                      card={card}
                      sourcesOpen={Boolean(expandedSources[card.id])}
                      onToggleSources={toggleSources}
                      onDismiss={dismissCard}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
