export default function LicensePlate({ plateNumber, className = '' }) {
  if (!plateNumber) return null;

  return (
    <span
      className={`
        inline-flex items-center justify-center 
        px-2.5 py-0.5 
        bg-black/60 border border-neutral-700/80 
        rounded text-xs font-mono font-bold tracking-wider 
        text-neutral-200 shadow-inner
        ${className}
      `}
      title="Nomor Polisi"
    >
      {plateNumber}
    </span>
  );
}

