import MarketingNav from "../components/MarketingNav";
import MarketingFooter from "../components/MarketingFooter";
import HomeJournal from "../components/HomeJournal";

export default function Vlogs() {
  return (
    <div className="marketing-page home-solid vlogs-page">
      <MarketingNav />
      <main><HomeJournal /></main>
      <MarketingFooter />
    </div>
  );
}
