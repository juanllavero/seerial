function Spinner({ dark = false, size = '2.6dvh' }: { dark?: boolean; size?: string }) {
  return (
    <div
      className={`shrink-0 animate-spin rounded-full border-[0.35dvh] ${
        dark ? 'border-black/20 border-t-black' : 'border-white/20 border-t-white'
      }`}
      style={{ width: size, height: size }}
    />
  );
}

export default Spinner;
