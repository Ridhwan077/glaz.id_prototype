export default function LicensePlate({ plateNumber, className = '' }) {
  if (!plateNumber) return null;

  return (
    <span
      className={`
        inline-flex items-center justify-center
        px-2 py-0.5
        bg-[#141414] border border-[#3a3a3a]
        rounded font-mono font-semibold tracking-widest
        text-[11px] text-[#f3efe6]
        ${className}
      `}
      title="Nomor Polisi"
    >
      {plateNumber}
    </span>
  );
}
