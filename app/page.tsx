import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHero } from "@/components/landing/LandingHero";
import { LandingStory } from "@/components/landing/LandingStory";

export default function LandingPage() {
  return (
    <>
      <main>
        <LandingHero />
        <LandingStory />
      </main>
      <LandingFooter />
    </>
  );
}
