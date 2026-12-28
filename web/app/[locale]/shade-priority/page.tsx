import SiteHeader from "@/components/layout/SiteHeader";
import ShadePriorityClient from "@/components/shade/ShadePriorityClient";

export default function ShadePriorityPage() {
  return (
    <div className="flex h-screen flex-col">
      <SiteHeader />
      <ShadePriorityClient />
    </div>
  );
}