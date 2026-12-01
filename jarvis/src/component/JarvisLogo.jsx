// [STABILITY-FIX]: Removed unused React default import for React 19 JSX runtime lint compliance

export default function JarvisLogo({ className = "w-6 h-6" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer Armor Rim */}
      <circle
        cx="24"
        cy="24"
        r="22"
        stroke="#292929"
        strokeWidth="1.5"
      />

      {/* Primary Reactor Outer Ring */}
      <circle
        cx="24"
        cy="24"
        r="18"
        stroke="#F5F5F5"
        strokeWidth="1.75"
        strokeOpacity="0.9"
      />

      {/* 10 Arc Reactor Energy Coils / Magnetic Segments */}
      <circle
        cx="24"
        cy="24"
        r="14"
        stroke="#E5484D"
        strokeWidth="2.5"
        strokeDasharray="4.5 4.3"
        strokeLinecap="round"
      />

      {/* Inner Chamber Containment Ring */}
      <circle
        cx="24"
        cy="24"
        r="9"
        stroke="#737373"
        strokeWidth="1.2"
      />

      {/* Inverted Arc Reactor Core Triangle */}
      <path
        d="M24 16.5L30.5 27.75H17.5L24 16.5Z"
        stroke="#F5F5F5"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="#141414"
      />

      {/* Center Fusion Spark */}
      <circle
        cx="24"
        cy="23.5"
        r="2"
        fill="#E5484D"
      />
    </svg>
  );
}