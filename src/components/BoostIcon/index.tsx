import { BOOST_TILE_VALUE } from "../../config/gameConfig";

type props = {
  size?: number | string;
  className?: string;
};

const BoostIcon = ({ size = "1em", className }: props) => (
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
    <path d="M6.9 3 H17.1 L22.3 12 L17.1 21 H6.9 L1.7 12 Z" />
    <text
      x="12"
      y="15.7"
      textAnchor="middle"
      fontSize="10.5"
      fontWeight="800"
      fill="currentColor"
      stroke="none"
    >
      {BOOST_TILE_VALUE}
    </text>
  </svg>
);

export default BoostIcon;
