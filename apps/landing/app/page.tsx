import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Integrations } from "@/components/Integrations";
import { Problem } from "@/components/Problem";
import { HowItWorks } from "@/components/HowItWorks";
import { Evidence } from "@/components/Evidence";
import { Audiences } from "@/components/Audiences";
import { Pricing } from "@/components/Pricing";
import { Guarantee } from "@/components/Guarantee";
import { Faq } from "@/components/Faq";
import { WaitlistSection } from "@/components/WaitlistSection";
import { Footer } from "@/components/Footer";

/**
 * Section order is the persuasion order from LANDING.md §2: promise →
 * proof the pain is real → mechanism → evidence → who it is for → price →
 * remove risk → answer objections → ask.
 */
export default function LandingPage() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero />
        <Integrations />
        <Problem />
        <HowItWorks />
        <Evidence />
        <Audiences />
        <Pricing />
        <Guarantee />
        <Faq />
        <WaitlistSection />
      </main>
      <Footer />
    </>
  );
}
