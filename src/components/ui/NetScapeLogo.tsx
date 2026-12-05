interface NetScapeLogoProps {
  className?: string;
}

export function NetScapeLogo({ className = "w-7 h-7" }: NetScapeLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#0B0B10" stroke="#3E3E50" strokeWidth="1.2" />
      <circle cx="16" cy="16" r="9.5" stroke="#A78BFA" strokeWidth="1.75" strokeOpacity="0.45" fill="none" />
      <line x1="11" y1="16" x2="21" y2="16" stroke="#A78BFA" strokeWidth="1.6" />
      <line x1="16" y1="9.5" x2="11" y2="16" stroke="#B9A4FF" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="16" y1="9.5" x2="21" y2="16" stroke="#B9A4FF" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="16" y1="22.5" x2="11" y2="16" stroke="#B9A4FF" strokeWidth="1.3" strokeOpacity="0.7" />
      <line x1="16" y1="22.5" x2="21" y2="16" stroke="#B9A4FF" strokeWidth="1.3" strokeOpacity="0.7" />
      <circle cx="11" cy="16" r="2.2" fill="#A78BFA" />
      <circle cx="21" cy="16" r="2.2" fill="#A78BFA" />
      <circle cx="16" cy="9.5" r="2" fill="#EAEAF2" />
      <circle cx="16" cy="22.5" r="2" fill="#EAEAF2" />
    </svg>
  );
}
