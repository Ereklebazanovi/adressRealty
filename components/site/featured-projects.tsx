import { SectionHeading } from "@/components/ui/section-heading";
import { ProjectGrid } from "./project-grid";

export function FeaturedProjects() {
  return (
    <section
      id="projects"
      className="relative mx-auto w-full max-w-7xl px-5 py-24 sm:px-6 lg:py-32"
    >
      <SectionHeading
        eyebrow="Curated Showcase"
        title="შერჩეული პროექტები, რომლებსაც ჩვენ თვითონ ვირჩევთ"
        description="პორტფელში მხოლოდ ის პროექტები ხვდება, რომელთა დეველოპერი, ლოკაცია და ფინანსური მოდელი ჩვენ თვითონ შევამოწმეთ. თითოეულ ლოტზე მიიღებთ პირდაპირ ფასს და უკუგების რეალურ გათვლას."
      />

      <ProjectGrid />
    </section>
  );
}
