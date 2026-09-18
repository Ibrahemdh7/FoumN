import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Problem } from "@/components/Problem";
import { HowItWorks } from "@/components/HowItWorks";
import { Evidence } from "@/components/Evidence";
import { Audiences } from "@/components/Audiences";
import { Pricing } from "@/components/Pricing";
import { Guarantee } from "@/components/Guarantee";
import { Faq } from "@/components/Faq";
import { WaitlistSection } from "@/components/WaitlistSection";
import { Footer } from "@/components/Footer";

export default function LandingPage() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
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
