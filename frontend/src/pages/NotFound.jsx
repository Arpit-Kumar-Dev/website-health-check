import { Link } from "react-router-dom";
export default function NotFound(){return <div className="auth-page"><div className="auth-panel center"><div className="hero-glyph">404</div><h1>Page not found</h1><p>The route you opened does not exist in this Website Health Check build.</p><Link to="/" className="btn primary full">Back home</Link></div></div>}
