type props = {
  size?: number | string;
  className?: string;
};

const HoldIcon = ({ size = "1em", className }: props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <path d="M9.8 2.4 H14.2 L16.4 6.2 L14.2 10 H9.8 L7.6 6.2 Z" />
    <path d="M3 14.2 H6.2 L9 15.6 H12.8 A1.6 1.6 0 0 1 12.8 18.8 H9.8" />
    <path d="M14.3 17.6 L18.6 14.5 A1.6 1.6 0 0 1 20.6 17 L15.4 21 H8.6 L6.2 20 H3" />
  </svg>
);

export default HoldIcon;
