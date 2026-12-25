import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './login.css';

interface LoginLayoutProps {
  children: React.ReactNode;
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(interval);
  }, []);
  return now;
}

/** Full screen: logo and clock above, the content centred over a slowly moving light. */
function LoginLayout({ children }: LoginLayoutProps) {
  const { i18n } = useTranslation();
  const now = useClock();

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#03070b] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="login-aurora login-aurora-a" />
        <div className="login-aurora login-aurora-b" />
        <div className="login-aurora login-aurora-c" />
        <div className="absolute inset-0 bg-[url(/img/noise.png)] opacity-[0.05] mix-blend-overlay" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.75))]" />
      </div>

      <header className="relative z-10 flex shrink-0 items-center justify-between px-6 pt-6 sm:px-12 sm:pt-10">
        {/* Inline size: the global `img { height: 100% }` rule is unlayered and beats the classes */}
        <img
          src="/img/banner.svg"
          alt="Seerial"
          draggable={false}
          style={{ height: '2.6rem', width: 'auto', maxWidth: 'none' }}
        />
        <div className="text-xl font-light tabular-nums text-white/80">
          {now.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-12">
        {children}
      </main>
    </div>
  );
}

export default LoginLayout;
