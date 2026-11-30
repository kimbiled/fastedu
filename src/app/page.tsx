import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Directions } from "@/components/Directions";
import { Faq } from "@/components/Faq";
import { LeadForm } from "@/components/LeadForm";
import {
  About,
  Audience,
  Diagnostic,
  Doors,
  Finale,
  Flow,
  Footer,
  Included,
  Plans,
  Teachers,
  Tempo,
  Why,
} from "@/components/Sections";

export default function Page() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <About />
        <Directions />
        <Why />
        <Diagnostic />
        <Plans />
        <Tempo />
        <Flow />
        <Included />
        <Teachers />
        <Audience />
        <Doors />
        <Faq />
        <Finale />
        <LeadForm />
      </main>
      <Footer />
    </>
  );
}
