
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { MagneticButton } from "@/components/MagneticButton";
import { Button } from "@/components/ui/button";
import { Check, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { FloatingParticles } from "@/components/FloatingParticles";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { ParallaxSection } from "@/components/ParallaxSection";
import { TiltCard } from "@/components/TiltCard";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const Sponsors = () => {
  const tiersReveal = useScrollReveal();
  const sponsorsReveal = useScrollReveal();

  const sponsorsByTier = [
    {
      name: "Platinum",
      sponsors: [
        { name: "The Woodlands Secondary School", lines: ["The Woodlands", "Secondary School"], href: "https://thewoodlandsss.peelschools.org/", logo: "/woodlands.png", preserveColors: true },
        { name: "McMaster University: Faculty of Engineering", lines: ["McMaster University:", "Faculty of Engineering"], href: "https://www.eng.mcmaster.ca/", logo: "/mcmaster.png" },
        { name: "ElevenLabs", lines: ["ElevenLabs", " "], href: "https://elevenlabs.io/", logo: "/elevenlabs.png" },
      ],
    },
    {
      name: "Gold",
      sponsors: [
        { name: "Featherless", href: "https://featherless.ai/", logo: "/featherless.svg", inverted: true },
        { name: "Code Crafters", href: "https://codecrafters.io/", logo: "/codecrafters.png" },
        { name: ".xyz", href: "https://gen.xyz/", logo: "/xyz.png", inverted: true },
        { name: "Interview Cake", href: "https://www.interviewcake.com/", logo: "/interviewcake.svg" },
      ],
    },
    {
      name: "Silver",
      sponsors: [
        { name: "Windscribe", href: "https://windscribe.com/", logo: "/windscribe.png", preserveColors: true },
        { name: "Let's Roam", href: "https://www.letsroam.com/team-building", logo: "/letsroam.png", inverted: true },
        { name: "Blueprint.io", href: "https://blueprint.io/", logo: "/blueprint-logo.png" },
        { name: "Art of Problem Solving", href: "https://artofproblemsolving.com/online", logo: "/aops.png", inverted: true },
      ],
    },
    {
      name: "Bronze",
      sponsors: [
        { name: "Anakin", href: "https://anakin.io/", logo: "/anakin.png", inverted: true },
        { name: "Kariaa", href: "https://www.kariaa.com/", logo: "/kariaa.svg", inverted: true },
        { name: "probe0", href: "https://probe0.com/", logo: "/probe0-logo.svg" },
        { name: "PCBWay", href: "https://www.pcbway.com/", logo: "/pcbway.png", inverted: true },
      ],
    },
  ];

  const tiers = [
    {
      name: "Platinum",
      price: "$2000",
      color: "from-gray-300 to-gray-500",
      benefits: [
        "Custom workshop hosting",
        "In-person sponsor stall",
        "Keynote at opening/closing ceremonies",
        "Judge panel participation",
        "Reserved sponsor Discord channel",
        "Create a category-specific prize",
        "Logo on merchandise",
        "Promoted on Social Media",
        "Distribute branded merchandise",
      ],
    },
    {
      name: "Gold",
      price: "$1000",
      color: "from-yellow-400 to-yellow-600",
      benefits: [
        "Keynote at opening/closing ceremonies",
        "Judge panel participation",
        "Reserved sponsor Discord channel",
        "Create a category-specific prize",
        "Logo on merchandise",
        "Promoted on Social Media",
        "Distribute branded merchandise",
      ],
    },
    {
      name: "Silver",
      price: "$500",
      color: "from-gray-400 to-gray-600",
      benefits: [
        "Keynote at opening/closing ceremonies",
        "Reserved sponsor Discord channel",
        "Create a category-specific prize",
        "Logo on merchandise",
        "Promoted on Social Media",
      ],
    },
    {
      name: "Bronze",
      price: "$250",
      color: "from-orange-400 to-orange-600",
      benefits: [
        "Reserved sponsor Discord channel",
        "Logo on merchandise",
        "Promoted on Social Media",
      ],
    },
  ];

  const handleOpenProspectus = () => {
    window.open(
      "/Sponsorship%20Prospectus.html",
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <FloatingParticles />
      <AnimatedBackground />
      <Navigation />

      <div className="md:pt-24">
        <ParallaxSection speed={0.1}>
          <section className="py-4 relative">
            <div className="container mx-auto px-4">
              <div className="max-w-3xl mx-auto text-center">
                <h1 className="text-4xl md:text-5xl font-display font-bold mb-6 animate-fade-in">
                  sponsor{" "}
                  <span className="text-primary animate-text-glow">
                    hack::peel
                  </span>
                </h1>

                <p className="text-lg md:text-xl text-muted-foreground mb-8 animate-slide-up">
                  Support local student talent and help provide mentors, meals,
                  swag, and prizes.
                </p>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Link to="/contact">
                    <MagneticButton>Become a Sponsor</MagneticButton>
                  </Link>

                  <Button
                    variant="outline"
                    onClick={handleOpenProspectus}
                  >
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View Prospectus
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </ParallaxSection>

        <section className="py-4 border-b border-border">
          <div className="container mx-auto px-4">
            <div
              ref={sponsorsReveal.ref}
              className={`max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-center transition-all duration-1000 ${
                sponsorsReveal.isVisible
                  ? "opacity-100"
                  : "opacity-0"
              }`}
            />
          </div>
        </section>

        <section className="py-16 border-b border-border">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center mb-12">
              <h2 className="text-3xl md:text-5xl font-bold mb-6 animate-fade-in">
                Our <span className="text-primary">Sponsors</span>
              </h2>

              <p className="text-muted-foreground animate-slide-up">
                Thank you to our wonderful sponsors for making hack::peel
                possible.
              </p>
            </div>

            {sponsorsByTier.map((tier) => (
              <div key={tier.name} className="mb-12 last:mb-4">
                <h3 className={`text-center text-xl font-display font-semibold mb-6 tracking-widest uppercase ${
                  tier.name === "Platinum" ? "bg-gradient-to-r from-zinc-300 via-white to-zinc-400 bg-clip-text text-transparent" :
                  tier.name === "Gold" ? "text-yellow-400" :
                  tier.name === "Silver" ? "text-gray-400" : "text-orange-500"
                }`}>
                  {tier.name}
                </h3>
                <div className="flex flex-wrap justify-center items-center gap-8 md:gap-12">
                  {tier.sponsors.map((sponsor) => (
                    <TiltCard key={sponsor.name}>
                      <a href={sponsor.href} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-4 p-8 hover:scale-105 transition-transform">
                        <div className="w-36 h-36 flex items-center justify-center border border-gray-400/20 rounded-lg p-4">
                          {sponsor.logo ? (
                            <img src={sponsor.logo} alt={sponsor.name} className={`w-full h-full object-contain ${sponsor.preserveColors ? "" : "brightness-0 invert"}`} />
                          ) : (
                            <span className="text-2xl font-bold text-center text-primary">{sponsor.name}</span>
                          )}
                        </div>
                        <p className="text-lg font-semibold text-center">
                          {sponsor.lines ? sponsor.lines.map((line) => <span key={line} className="block">{line}</span>) : sponsor.name}
                        </p>
                      </a>
                    </TiltCard>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sponsorship Tiers */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto text-center mb-12">
              <h2 className="text-3xl md:text-5xl font-bold mb-6">
                Sponsorship <span className="text-primary">Tiers</span>
              </h2>
              <p className="text-muted-foreground">
                Choose a sponsorship level that works for your organization.
              </p>
            </div>

            <div
              ref={tiersReveal.ref}
              className={`grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto transition-all duration-1000 ${
                tiersReveal.isVisible
                  ? "opacity-100"
                  : "opacity-0"
              }`}
            >
              {tiers.map((tier) => (
                <TiltCard
                  key={tier.name}
                  className="p-6 hover:shadow-2xl transition-all"
                >
                  <div
                    className={`w-full h-2 rounded-full bg-gradient-to-r ${tier.color} mb-6`}
                  />

                  <h3 className="font-display font-bold text-2xl mb-2">
                    {tier.name}
                  </h3>

                  <p className="text-3xl font-display font-bold text-primary mb-6">
                    {tier.price}
                  </p>

                  <ul className="space-y-3">
                    {tier.benefits.map((benefit) => (
                      <li
                        key={benefit}
                        className="flex items-start"
                      >
                        <Check className="h-5 w-5 text-primary mr-3 flex-shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">
                          {benefit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </TiltCard>
              ))}
            </div>

            {/* Why Sponsor */}
            <div className="max-w-3xl mx-auto mt-12 mb-16 text-center">
              <TiltCard className="p-8 bg-gradient-to-br from-card to-primary/5 border-2">
                <h3 className="text-2xl font-display font-bold mb-4">
                  Why <span className="text-primary">Sponsor</span>?
                </h3>

                <p className="text-muted-foreground mb-6">
                  hack::peel brings together 100+ talented high school students
                  from across Peel Region. By sponsoring, you'll gain access to
                  diverse talent, build brand awareness among the next
                  generation of tech leaders, and support STEM education in
                  the community.
                </p>

                <Link to="/contact">
                  <MagneticButton>Get in Touch</MagneticButton>
                </Link>
              </TiltCard>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Sponsors;
