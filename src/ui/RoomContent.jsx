import React from 'react';
import { profile, skills, projects, experience, contact } from '../content/portfolio.js';

const isFocused = (focus, id) => focus?.id === id;

export function AboutContent({ focus }) {
  return (
    <>
      <p className="lead" data-anim>
        {profile.intro}
      </p>
      <div className={`block ${isFocused(focus, 'scroll') ? 'is-focus' : ''}`} data-station="scroll" data-anim>
        {profile.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <dl className="facts" data-anim>
        {profile.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className={`block ${isFocused(focus, 'table') ? 'is-focus' : ''}`} data-station="table" data-anim>
        <h3 className="mini">Principles</h3>
        <ul className="principles">
          {profile.principles.map((p) => (
            <li key={p.title}>
              <b>{p.title}</b>
              <span>{p.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export function SkillsContent({ focus }) {
  return (
    <>
      <p className="lead" data-anim>
        Walk the ring of light. Each panel holds a discipline.
      </p>
      {skills.map((g) => (
        <div key={g.category} className={`block skill-group ${isFocused(focus, g.category) ? 'is-focus' : ''}`} data-station={g.category} data-anim>
          <h3 className="mini">{g.category}</h3>
          {g.items.map((i) => (
            <div key={i.name} className="skill">
              <span>{i.name}</span>
              <span className="bar" aria-label={`${Math.round(i.level * 100)} percent`}>
                <i style={{ transform: `scaleX(${i.level})` }} />
              </span>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

export function ProjectsContent({ focus }) {
  return (
    <>
      <p className="lead" data-anim>
        Approach a pedestal to study a work.
      </p>
      {projects.map((p) => (
        <article key={p.id} className={`block project ${isFocused(focus, p.id) ? 'is-focus' : ''}`} data-station={p.id} data-anim>
          <div className="meta">
            {p.year} · {p.kind}
          </div>
          <h3>{p.title}</h3>
          <p>{p.summary}</p>
          <div className="tags">
            {p.stack.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <div className="links">
            {p.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </div>
        </article>
      ))}
    </>
  );
}

export function ExperienceContent({ focus }) {
  return (
    <>
      <p className="lead" data-anim>
        The corridor runs from now into the beginning.
      </p>
      <ol className="timeline">
        {experience.map((e) => (
          <li key={e.id} className={`block ${isFocused(focus, e.id) ? 'is-focus' : ''}`} data-station={e.id} data-anim>
            <div className="meta">{e.period}</div>
            <h3>{e.role}</h3>
            <div className="company">{e.company}</div>
            <p>{e.summary}</p>
            <ul>
              {e.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </>
  );
}

export function ContactContent({ focus }) {
  return (
    <div className={`block ${isFocused(focus, 'gate') ? 'is-focus' : ''}`} data-station="gate">
      <p className="lead" data-anim>
        {contact.heading}
      </p>
      <p data-anim>{contact.text}</p>
      <a className="email" href={`mailto:${contact.email}`} data-anim>
        {contact.email}
      </a>
      <div className="links contact-links" data-anim>
        {contact.links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
            {l.label} ↗
          </a>
        ))}
      </div>
      <a className="btn resume" href={contact.resume} target="_blank" rel="noreferrer" data-anim>
        Download resume
      </a>
    </div>
  );
}

export const CONTENT = {
  about: AboutContent,
  skills: SkillsContent,
  projects: ProjectsContent,
  experience: ExperienceContent,
  contact: ContactContent,
};
