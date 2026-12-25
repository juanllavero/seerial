interface LoginButtonProps {
  label: string;
  icon?: React.ReactNode;
  /** `primary`: the main action. `secondary`: translucent. `ghost`: only text. */
  variant?: 'primary' | 'secondary' | 'ghost';
  /** A choice among several (e.g. the type of user). */
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  onClick?: () => void;
}

const VARIANTS = {
  primary: 'bg-app-color text-black hover:bg-white',
  secondary: 'bg-white/10 text-white hover:bg-white hover:text-black',
  ghost: 'bg-transparent text-white/70 hover:bg-white/10 hover:text-white',
};

export function LoginSpinner({
  dark = false,
  size = '1.25rem',
}: {
  dark?: boolean;
  size?: string;
}) {
  return (
    <div
      className={`shrink-0 animate-spin rounded-full border-2 ${
        dark ? 'border-black/20 border-t-black' : 'border-white/20 border-t-white'
      }`}
      style={{ width: size, height: size }}
    />
  );
}

/** Pill button: white on hover and on keyboard focus, like the desktop app. */
function LoginButton({
  label,
  icon,
  variant = 'secondary',
  selected = false,
  disabled = false,
  loading = false,
  type = 'button',
  className = '',
  onClick,
}: LoginButtonProps) {
  const colors = selected
    ? 'bg-app-color/20 text-app-color ring-2 ring-app-color/70 hover:bg-app-color/30'
    : VARIANTS[variant];

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`flex h-12 min-w-0 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-6 transition-[transform,background-color,color,box-shadow,opacity] duration-150 ease-out focus-visible:scale-[1.04] focus-visible:bg-white focus-visible:text-black focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 ${colors} ${className}`}
    >
      {loading ? (
        <LoginSpinner dark={variant === 'primary'} />
      ) : (
        <>
          {icon}
          <div className="truncate text-base font-semibold">{label}</div>
        </>
      )}
    </button>
  );
}

export default LoginButton;
