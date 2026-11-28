import React from 'react';
import { profile, skills, projects, experience, contact, roomMeta } from '../content/portfolio.js';
import { useStore } from '../state/store.js';

const REASONS = {
  webgl: 'Your browser or device could not start WebGL, so here is the castle’s contents in a simple form.',
  error: 'The castle could not be rendered on this device. Here is everything it holds, in a simple form.',
  contextLost: 'The graphics context was lost. Reload to re-enter the castle, or read on.',
  choice: null,
};

/** Accessible, text-only portfolio. Also the graceful fallback when 3D fails. */
export function FallbackPortfolio({ reason = 'choice', canReturn = false }) {
  const setFallbackMode = useStore((s) => s.setFallbackMode);
  const note = REASONS[reason];
  return (
    <div className="fallback">
      <header className="fallback-head">
        <div className="fallback-kicker">The Infinity Castle · simple version</div>
        <h1>{profile.name}</h1>
        <p className="fallback-role">{profile.role} · {profile.location}</p>
        {note && <p className="fallback-note" role="status">{note}</p>}
        <div className="fallback-actions">
          {canReturn && (
            <button className="btn" onClick={() => setFallbackMode(false)}>
              Enter the 3D castle
            </button>
          )}
          {reason === 'contextLost' && (
            <button className="btn" onClick={() => window.location.reload()}>
              Reload
            </button>
          )}
        </div>
      </header>

      <section aria-labelledby="fb-about">
        <h2 id="fb-about">{roomMeta[0].numeral} · {roomMeta[0].subtitle}</h2>
        <p className="lead">{profile.intro}</p>
        {profile.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <ul className="fb-facts">
          {profile.facts.map((f) => (
            <li key={f.label}>
              <span>{f.label}</span> {f.value}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="fb-skills">
        <h2 id="fb-skills">{roomMeta[1].numeral} · {roomMeta[1].subtitle}</h2>
        <div className="fb-grid">
          {skills.map((g) => (
            <div key={g.category}>
              <h3>{g.category}</h3>
              <ul>
                {g.items.map((i) => (
                  <li key={i.name}>{i.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="fb-projects">
        <h2 id="fb-projects">{roomMeta[2].numeral} · {roomMeta[2].subtitle}</h2>
        {projects.map((p) => (
          <article key={p.id} className="fb-item">
            <h3>
              {p.title} <small>{p.year} · {p.kind}</small>
            </h3>
            <p>{p.summary}</p>
            <p className="fb-stack">{p.stack.join(' · ')}</p>
            {p.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </article>
        ))}
      </section>

      <section aria-labelledby="fb-exp">
        <h2 id="fb-exp">{roomMeta[3].numeral} · {roomMeta[3].subtitle}</h2>
        {experience.map((e) => (
          <article key={e.id} className="fb-item">
            <h3>
              {e.role} <small>{e.company} · {e.period}</small>
            </h3>
            <p>{e.summary}</p>
            <ul>
              {e.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section aria-labelledby="fb-contact">
        <h2 id="fb-contact">{roomMeta[4].numeral} · {roomMeta[4].subtitle}</h2>
        <p>{contact.text}</p>
        <p>
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </p>
        <p className="fb-links">
          {contact.links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
          <a href={contact.resume} target="_blank" rel="noreferrer">
            Resume ↗
          </a>
        </p>
      </section>
    </div>
  );
}
