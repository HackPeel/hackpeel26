import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, MapPin, Download } from "lucide-react";
import { FloatingParticles } from "@/components/FloatingParticles";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { ParallaxSection } from "@/components/ParallaxSection";
import { TiltCard } from "@/components/TiltCard";
import { MagneticButton } from "@/components/MagneticButton";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const Schedule = () => {
  const scheduleReveal = useScrollReveal();

  type ScheduleItem = { time: string; title: string; location: string; type?: "deadline" };

  const scheduleDay1: ScheduleItem[] = [
    { time: "7:30 AM", title: "Registration & Check-in", location: "Front Foyer" },
    { time: "8:30 AM", title: "Opening Ceremony", location: "Cafeteria" },
    { time: "8:45 AM", title: "Blueprint.io Tabling", location: "Front Foyer" },
    { time: "9:30 AM", title: "Hacking Begins", location: "All Areas" },
    { time: "10:00 AM", title: "McMaster University Tabling", location: "Front Foyer" },
    { time: "12:00 PM", title: "Lunch", location: "Cafeteria" },
    { time: "4:00 PM", title: "Day One Concludes", location: "All Areas" },
  ];

  const scheduleDay2: ScheduleItem[] = [
    { time: "7:30 AM", title: "Check-in", location: "Front Foyer" },
    { time: "8:00 AM", title: "Hacking Resumes", location: "All Areas" },
    { time: "9:30 AM", title: "FRC Workshop", location: "Room 103" },
    { time: "12:00 PM", title: "Lunch", location: "Cafeteria" },
    { time: "1:00 PM", title: "Submission Deadline", location: "Online", type: "deadline" },
    { time: "1:15 PM", title: "Judging Begins", location: "All Areas" },
    { time: "1:15 PM", title: "Project Fair Begins", location: "Gym A/B" },
    { time: "2:45 PM", title: "Judging & Project Fair Conclude", location: "All Areas" },
    { time: "3:00 PM", title: "Closing Ceremony & Awards", location: "Cafeteria" },
    { time: "4:00 PM", title: "Event Concludes", location: "All Areas" },
  ];

  const renderSchedule = (items: ScheduleItem[]) => items.map((item, index) => (
    <TiltCard
      key={index}
      className={`p-6 border-l-4 ${item.type === "deadline" ? "border-l-destructive" : "border-l-primary"}`}
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex items-center gap-2 text-primary font-display font-semibold min-w-[100px]">
          <Clock className="h-4 w-4" />
          {item.time}
        </div>
        <div className="flex-1">
          <h3 className="font-display font-semibold text-lg mb-1">{item.title}</h3>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" />
            {item.location}
          </div>
        </div>
      </div>
    </TiltCard>
  ));

  return (
    <div className="min-h-screen bg-background">
      <FloatingParticles />
      <AnimatedBackground />
      <Navigation />

      <div className="pt-20 md:pt-24 pb-16">
        <ParallaxSection speed={0.1}>
          <section className="py-16 relative overflow-hidden">
            <div className="container mx-auto px-4">
              <div className="max-w-3xl mx-auto text-center">
                <h1 className="text-4xl md:text-5xl font-display font-bold mb-6 animate-fade-in">
                  hack::peel <span className="text-primary animate-text-glow">schedule</span>
                </h1>
                <p className="text-lg md:text-xl text-muted-foreground mb-8 animate-slide-up">
                  Two days of hacking, food, and fun!
                </p>
                <a href="/The Woodlands School - Map.pdf" download target="_blank" rel="noopener noreferrer">
                  <MagneticButton variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    Download Map
                  </MagneticButton>
                </a>
              </div>
            </div>
          </section>
        </ParallaxSection>

        <section className="py-16">
          <div className="container mx-auto px-4">
            <div
              ref={scheduleReveal.ref}
              className={`transition-all duration-1000 ${scheduleReveal.isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}
            >
              <Tabs defaultValue="day1" className="max-w-4xl mx-auto">
                <TabsList className="grid w-full grid-cols-2 mb-8">
                  <TabsTrigger value="day1" className="font-display font-semibold">Day 1 - Saturday, December 12th, 2026</TabsTrigger>
                  <TabsTrigger value="day2" className="font-display font-semibold">Day 2 - Sunday, December 13th, 2026</TabsTrigger>
                </TabsList>
                <TabsContent value="day1" className="space-y-4">{renderSchedule(scheduleDay1)}</TabsContent>
                <TabsContent value="day2" className="space-y-4">{renderSchedule(scheduleDay2)}</TabsContent>
              </Tabs>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Schedule;
