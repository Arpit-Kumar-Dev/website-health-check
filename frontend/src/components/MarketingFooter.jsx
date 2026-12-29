import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, Clock3, MapPin } from "lucide-react";
import Brand from "./Brand";
import "../styles/marketing-footer.css";

export default function MarketingFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-top">
          <div className="site-footer-about">
            <Brand />
            <p>A clearer picture of your website.<br />A better plan for what comes next.</p>
            <section className="site-footer-contact" aria-label="Get in touch">
              <h2>Get in touch</h2>
              <Link className="site-footer-contact-row" to="/contact">
                <CalendarDays size={18} aria-hidden="true" />
                <span>Book a strategy call</span>
              </Link>
              <address className="site-footer-contact-row">
                <MapPin size={18} aria-hidden="true" />
                <span>RZ-4B, Prem Nagar, Uttam Nagar,<br />Delhi - 110059</span>
              </address>
              <div className="site-footer-contact-row">
                <Clock3 size={18} aria-hidden="true" />
                <span>Mon–Fri: 9:00–18:00 IST</span>
              </div>
            </section>
          </div>
          <nav className="site-footer-links" aria-label="Footer navigation">
            <Link to="/#features">Features</Link>
            <Link to="/#workflow">How it works</Link>
            <Link to="/blogs">Blog</Link>
            <Link to="/contact">Contact <ArrowUpRight size={13} /></Link>
          </nav>
          <Link className="site-footer-cta" to="/#audit">Make your next improvement count. <ArrowUpRight size={18} /></Link>
        </div>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} Website Health Check. All rights reserved.</span>
          <span>Built for a better web.</span>
        </div>
      </div>
    </footer>
  );
}
