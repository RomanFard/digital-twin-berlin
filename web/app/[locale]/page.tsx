import SiteHeader from "@/components/layout/SiteHeader";
import HomeClient from "@/components/layout/HomeClient";

export default function HomePage() {
  return (
    <div className="flex h-screen flex-col">
      <SiteHeader />
      <div className="flex min-h-0 flex-1">
        <HomeClient />
      </div>
    </div>
  );
}