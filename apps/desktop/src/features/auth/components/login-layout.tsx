import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './login.css';

export interface ControlHint {
  keys: string[];
  label: string;
}

interface LoginLayoutProps {
  children: React.ReactNode;
  /** The controls of the screen, in the bar at the bottom. */
  hints?: ControlHint[];
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(interval);
  }, []);
  return now;
}

/** Full screen, like the start of a TV app: logo and clock above, the controls below. */
function LoginLayout({ children, hints }: LoginLayoutProps) {
  const { t, i18n } = useTranslation();
  const now = useClock();

  const defaultHints: ControlHint[] = [
    { keys: ['↑', '↓', '←', '→'], label: t('loginHintNavigate') },
    { keys: ['A', '⏎'], label: t('loginHintSelect') },
    { keys: ['B', 'Esc'], label: t('loginHintBack') },
  ];

  return (
    <div className="relative flex h-dvh w-dvw flex-col overflow-hidden bg-[#03070b] text-white select-none">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="login-aurora login-aurora-a" />
        <div className="login-aurora login-aurora-b" />
        <div className="login-aurora login-aurora-c" />
        <div className="absolute inset-0 bg-[url(/img/noise.png)] opacity-[0.05] mix-blend-overlay" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.75))]" />
      </div>

      <header className="relative z-10 flex shrink-0 items-center justify-between px-[5dvw] pt-[4.5dvh]">
        {/* Inline size: the global `img { height: 100% }` rule is unlayered and beats the classes */}
        <img
          src="/img/banner.svg"
          alt="Seerial"
          draggable={false}
          style={{ height: '4.6dvh', width: 'auto', maxWidth: 'none' }}
        />
        <div className="text-[2.8dvh] font-light tabular-nums text-white/80">
          {now.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-[5dvw]">
        {children}
      </main>

      <footer className="relative z-10 flex shrink-0 items-center justify-center gap-[4dvh] pb-[4dvh] text-white/50">
        {(hints ?? defaultHints).map((hint) => (
          <div key={hint.label} className="flex items-center gap-[1dvh]">
            {hint.keys.map((key) => (
              <div
                key={key}
                className="flex h-[3dvh] min-w-[3dvh] items-center justify-center rounded-md border border-white/20 bg-white/5 px-[0.8dvh] text-[1.5dvh] font-semibold text-white/70"
              >
                {key}
              </div>
            ))}
            <div className="ml-[0.4dvh] text-[1.7dvh]">{hint.label}</div>
          </div>
        ))}
      </footer>
    </div>
  );
}

export default LoginLayout;
