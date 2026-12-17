import React from "react";

interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

export function AgriculturalIcon({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M19.8 4.2c-4.8-.3-9.2 1.2-11.6 4.4-.6-.8-1.6-1.3-2.9-1.1-.5 2.5.4 4.8 2.2 6.1-.4 1.2-.5 2.5-.3 3.7l-2.7 2.7a1 1 0 1 0 1.4 1.4l2.7-2.7c3.2.5 6.8-.8 9.1-3.5 2.3-2.7 2.8-6.8 2.1-11ZM16 8a.85.85 0 0 1 0 1.2L10.2 15A.85.85 0 0 1 9 13.8L14.8 8a.85.85 0 0 1 1.2 0Z"
      />
    </svg>
  );
}

export function FarmhouseIcon({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      {/* Solid House */}
      <path d="M7.8 4.3a1 1 0 0 1 1.4 0l6 5.6a1 1 0 0 1-.7 1.7H14v7.9a1.5 1.5 0 0 1-1.5 1.5H10v-4.5a1.5 1.5 0 1 0-3 0V21H4.5A1.5 1.5 0 0 1 3 19.5v-7.9h-.5a1 1 0 0 1-.7-1.7l6-5.6Z" />
      {/* Solid Tree */}
      <circle cx="18.5" cy="14" r="3.2" />
      <rect x="17.6" y="16.8" width="1.8" height="4.2" rx="0.6" />
    </svg>
  );
}

export function ResidentialIcon({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M11.3 3.3a1 1 0 0 1 1.4 0l8 7.2a1 1 0 0 1-.7 1.7H19v7.3a1.5 1.5 0 0 1-1.5 1.5H14v-5.5a2 2 0 1 0-4 0V21H6.5A1.5 1.5 0 0 1 5 19.5v-7.3H4a1 1 0 0 1-.7-1.7l8-7.2Z" />
    </svg>
  );
}

export function CommercialIcon({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 21V12a1 1 0 0 1 1-1h3V7.5C7 5 9.2 3.5 12 3.5S17 5 17 7.5V11h3a1 1 0 0 1 1 1v9h-7v-3.5a2 2 0 1 0-4 0V21H3Zm6.5-12.5h2v2h-2v-2Zm3 0h2v2h-2v-2Zm-3 3.5h2v2h-2v-2Zm3 0h2v2h-2v-2Zm-8 1.5H6v2H4.5v-2Zm0 3.5H6v2H4.5v-2ZM18 13.5h1.5v2H18v-2Zm0 3.5h1.5v2H18v-2Z"
      />
    </svg>
  );
}

export function IndustrialIcon({ size = 28, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3 20a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-5V5.2a.8.8 0 0 0-1.3-.6L9.5 8V6.2a.8.8 0 0 0-1.3-.6L3.4 9.4A1 1 0 0 0 3 10.2V20Zm3-7.5h2v2H6v-2Zm4 0h2v2h-2v-2Zm-2.5 4h3v3h-3v-3Zm9.5-3h2v2h-2v-2Zm0 3.5h2v2h-2v-2Z"
      />
    </svg>
  );
}