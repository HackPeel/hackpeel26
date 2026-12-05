import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { FloatingParticles } from "@/components/FloatingParticles";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { ParallaxSection } from "@/components/ParallaxSection";
import { TiltCard } from "@/components/TiltCard";

const Register = () => (
  <div className="min-h-screen bg-background">
    <FloatingParticles />
    <AnimatedBackground />
    <Navigation />
    <div className="pt-20 md:pt-24 pb-16">
      <ParallaxSection speed={0.1}>
        <section className="py-16">
          <div className="container mx-auto px-4">
            <TiltCard className="max-w-2xl mx-auto p-8 md:p-12 text-center">
              <h1 className="text-4xl md:text-5xl font-display font-bold mb-6">
                Registration <span className="text-primary animate-text-glow">Closed</span>
              </h1>
              <p className="text-lg text-muted-foreground">Registration for hack::peel 2026 is now closed.</p>
            </TiltCard>
          </div>
        </section>
      </ParallaxSection>
    </div>
    <Footer />
  </div>
);

export default Register;
