/** Icon of the settings, everywhere in the app. Drawn as the ones of lucide. */
export default function SettingsIcon({
  size,
  className,
}: {
  size: string | number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      // As CSS: a global rule sets the height of every svg, over the attributes
      style={{ width: size, height: size }}
      viewBox="0 0 24 24"
    >
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </svg>
  );
}
