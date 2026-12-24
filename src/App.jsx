import Sticker from './Sticker.jsx'
import { faqs, lastEventSponsors, links, stickers } from './content.js'

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>

      <div className="hero">
        <header className="wrap nav">
          <a className="logo" href="#top" id="top">hack::peel</a>
          <nav aria-label="Main">
            <a href="#about">About</a>
            <a href="#last-event">Last event</a>
            <a href="#faq">FAQ</a>
            <a href="#sponsor">Sponsor</a>
          </nav>
        </header>

        <div className="wrap hero-body">
          <div>
            <h1>hack::peel</h1>
            <p className="lede">
              Peel Region’s high school hackathon is back on Sunday, May 2, 2027.
              Bring an idea, or find one when you get here.
            </p>
            <div className="actions">
              <a className="button" href={links.discord}>Join the Discord</a>
              <a className="text-link" href={links.instagram}>Follow on Instagram</a>
            </div>
            <p className="note">Registration details will be posted there first.</p>
          </div>
          <div className="stickers">
            {stickers.map((s) => <Sticker key={s.front} {...s} />)}
          </div>
        </div>
      </div>

      <main id="main">
        <section className="wrap split" id="about">
          <h2>A place to make your first project, or your fiftieth</h2>
          <div className="prose">
            <p>
              hack::peel gives high school students in Peel a safe, supportive space
              to experiment with software and hardware, build teams and ship projects.
            </p>
            <p>
              Students at The Woodlands Secondary School started it in 2022. Today
              it’s run by FRC Team 4308, Absolute Robotics.
            </p>
          </div>
        </section>

        <section className="last-event" id="last-event">
          <div className="wrap">
            <h2>120 students came to our last event</h2>
            <p className="prose">
              They travelled from all over Peel Region to The Woodlands Secondary
              School on December 12 and 13, 2026, for two days of building, workshops
              and a project fair.
            </p>
            <h3>Sponsors who made it possible</h3>
            <ul className="sponsors">
              {lastEventSponsors.map((name) => <li key={name}>{name}</li>)}
            </ul>
          </div>
        </section>

        <section className="wrap split" id="faq">
          <h2>Questions</h2>
          <div>
            {faqs.map(({ q, a }) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="sponsor" id="sponsor">
          <div className="wrap split">
            <h2>Help us run the next one</h2>
            <div className="prose">
              <p>
                Sponsors help provide mentors, meals, swag and prizes. We’re also
                looking for mentors and volunteers.
              </p>
              <a className="button" href={links.email}>Email hello@hackpeel.ca</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="wrap">
        <p>© 2026 hack::peel</p>
        <nav aria-label="Footer">
          <a href={links.devpost}>Devpost</a>
          <a href={links.linktree}>Linktree</a>
          <a href={links.conduct}>Code of conduct</a>
          <a href={links.privacy}>Privacy</a>
        </nav>
      </footer>
    </>
  )
}
