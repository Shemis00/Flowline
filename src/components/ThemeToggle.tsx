import { useTheme } from "../hooks/useTheme";

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3a7 7 0 0 0 11.5 11.5z" />
    </svg>
  );
}

export function ThemeToggle({
  appearance = "sidebar",
  collapsed = false,
}: {
  appearance?: "sidebar" | "icon";
  collapsed?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === "dark" ? "Light mode" : "Dark mode";
  const ThemeIcon = theme === "dark" ? SunIcon : MoonIcon;

  if (appearance === "icon") {
    return (
      <button
        type="button"
        className="w-9 h-9 grid place-items-center rounded-full border border-line bg-surface2 text-dim hover:text-ink hover:border-accent cursor-pointer transition-colors"
        title={themeLabel}
        aria-label={themeLabel}
        aria-pressed={theme === "light"}
        onClick={toggleTheme}
      >
        <ThemeIcon />
      </button>
    );
  }

  return (
    <button
      type="button"
      data-tour="theme-toggle"
      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-dim hover:text-ink hover:bg-surface2 cursor-pointer transition-colors w-full ${
        collapsed ? "justify-center" : ""
      }`}
      title={themeLabel}
      aria-label={themeLabel}
      aria-pressed={theme === "light"}
      onClick={toggleTheme}
    >
      <ThemeIcon />
      {!collapsed && <span className="whitespace-nowrap">{themeLabel}</span>}
    </button>
  );
}
