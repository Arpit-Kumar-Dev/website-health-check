import { Link } from "react-router-dom";
import "../styles/brand.css";

export default function Brand({ compact = false }) {
  return (
    <Link to="/" className={`brand ${compact ? "brand-compact" : ""}`} aria-label="Website Health Check home">
      <span className="brand-logo" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}website-health-check-mark.svg`} width="48" height="48" alt="" /></span>
      <span className="brand-name"><span className="brand-name-top">Website</span><span className="brand-name-bottom">Health Check</span></span>
    </Link>
  );
}
