import { useThemeStore } from "@/stores/themeStore";

interface NetScapeLogoProps {
  className?: string;
}

export function NetScapeLogo({ className = "w-7 h-7" }: NetScapeLogoProps) {
  const theme = useThemeStore((s) => s.theme);
  const isLight = theme === "mint-light";

  const bgFill = isLight ? "#0B4F36" : "#0B0B10";
  const bgStroke = isLight ? "#083D2A" : "#3E3E50";
  const primaryMesh = isLight ? "#2EE59D" : "#A78BFA";
  const secondaryMesh = isLight ? "#A7F3D0" : "#B9A4FF";
  const endpointNode = isLight ? "#FFFFFF" : "#EAEAF2";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill={bgFill} stroke={bgStroke} strokeWidth="1.2" />
      <circle cx="16" cy="16" r="9.5" stroke={primaryMesh} strokeWidth="1.75" strokeOpacity="0.5" fill="none" />
      <line x1="11" y1="16" x2="21" y2="16" stroke={primaryMesh} strokeWidth="1.6" />
      <line x1="16" y1="9.5" x2="11" y2="16" stroke={secondaryMesh} strokeWidth="1.3" strokeOpacity="0.75" />
      <line x1="16" y1="9.5" x2="21" y2="16" stroke={secondaryMesh} strokeWidth="1.3" strokeOpacity="0.75" />
      <line x1="16" y1="22.5" x2="11" y2="16" stroke={secondaryMesh} strokeWidth="1.3" strokeOpacity="0.75" />
      <line x1="16" y1="22.5" x2="21" y2="16" stroke={secondaryMesh} strokeWidth="1.3" strokeOpacity="0.75" />
      <circle cx="11" cy="16" r="2.2" fill={primaryMesh} />
      <circle cx="21" cy="16" r="2.2" fill={primaryMesh} />
      <circle cx="16" cy="9.5" r="2" fill={endpointNode} />
      <circle cx="16" cy="22.5" r="2" fill={endpointNode} />
    </svg>
  );
}
