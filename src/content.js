// All event details live here. Update this file as May plans are confirmed.

export const links = {
  register: '/register/',
  discord: 'https://www.hackpeel.ca/discord',
  instagram: 'https://www.instagram.com/hackpeel/',
  devpost: 'https://hack-peel.devpost.com/',
  linktree: 'https://linktr.ee/hackpeel',
  email: 'mailto:hello@hackpeel.ca',
  conduct: 'https://www.hackpeel.ca/code-of-conduct',
  privacy: 'https://www.hackpeel.ca/privacy',
}

export const eventFacts = [
  { label: 'Cost', value: 'Free, meals and swag included' },
  { label: 'Who can come', value: 'Peel students, grades\u00a09–12' },
  { label: 'Teams', value: 'Solo or up to 4 people' },
  { label: 'Venue and hours', value: 'Coming soon' },
]

export const perks = [
  { title: 'Help at every level', text: 'Mentors are there whether you’re writing your first line or your millionth.' },
  { title: 'A team, if you want one', text: 'Come with friends, or find teammates when you arrive.' },
  { title: 'Food and swag', text: 'Meals, snacks, shirts and stickers, all free.' },
]

export const history = [
  { when: 'Spring 2022', what: 'Students from The Woodlands Secondary School run the first hack::peel. It’s fully online, with 104 participants.' },
  { when: 'Dec 2022', what: 'The second hack::peel is in person, at The Woodlands.' },
  { when: 'Dec 2026', what: 'FRC Team 4308, Absolute Robotics, brings hack::peel back for two days at The Woodlands. 120 students come from all over Peel.' },
  { when: 'May 2027', what: 'The next one is Sunday, May 2.' },
]

// Logos are in public/sponsors. `dark` tiers have white logos, so they sit on navy.
// `symbol` marks a logo that doesn't include the sponsor's name.
export const sponsors = [
  {
    tier: 'Platinum',
    dark: true,
    members: [
      { name: 'The Woodlands Secondary School', logo: '/sponsors/woodlands.webp' },
      { name: 'McMaster University: Faculty of Engineering', logo: '/sponsors/mcmaster.webp' },
      { name: 'ElevenLabs', logo: '/sponsors/elevenlabs.webp' },
    ],
  },
  {
    tier: 'Gold',
    dark: true,
    members: [
      { name: 'Featherless', logo: '/sponsors/featherless.webp' },
      { name: 'Code Crafters', logo: '/sponsors/code-crafters.webp', symbol: true },
      { name: '.xyz', logo: '/sponsors/xyz.webp' },
      { name: 'Interview Cake', logo: '/sponsors/interview-cake.webp', symbol: true },
    ],
  },
  {
    tier: 'Silver',
    members: [
      { name: 'Windscribe', logo: '/sponsors/windscribe.webp', symbol: true },
      { name: 'Let’s Roam', logo: '/sponsors/lets-roam.webp' },
      { name: 'Blueprint.io', logo: '/sponsors/blueprint.webp', symbol: true },
      { name: 'Art of Problem Solving', logo: '/sponsors/aops.webp' },
    ],
  },
  {
    tier: 'Bronze',
    members: [
      { name: 'Anakin', logo: '/sponsors/anakin.webp', symbol: true },
      { name: 'Kariaa', logo: '/sponsors/kariaa.webp' },
      { name: 'probe0' },
      { name: 'PCBWay', logo: '/sponsors/pcbway.webp' },
    ],
  },
]

export const faqs = [
  {
    q: "I've never coded before. Can I come?",
    a: 'Yes. Mentors will be there to help you get started, and many first-time hackers finish a project.',
  },
  {
    q: 'Do I need a team?',
    a: 'No. Come solo and find a team at the event, or bring your own team of up to four people.',
  },
  {
    q: 'What can I build?',
    a: 'Software, hardware or design. Start your project at the event. You can use existing libraries, APIs and frameworks.',
  },
  {
    q: 'What should I bring?',
    a: 'Your laptop, charger, student ID and any hardware you want to hack with. We provide meals, snacks and WiFi.',
  },
  {
    q: 'Where is it?',
    a: "We'll announce the May venue on Discord and Instagram. Our last event was at The Woodlands Secondary School in Mississauga.",
  },
  {
    q: 'How do I register?',
    a: 'Select Register at the top or bottom of this page and enter your email. Your dashboard then lets you change your details and team up with friends.',
  },
  {
    q: 'What if I have accessibility or dietary needs?',
    a: "Add dietary needs when you register. For accessibility, email hello@hackpeel.ca and we'll work out accommodations with you.",
  },
]
