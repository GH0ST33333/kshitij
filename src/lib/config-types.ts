/** Shapes used by src/site.config.ts. You should not need to edit this file. */

/** How finished a project is. Completed gets a solid line, in progress a dashed one, experiments and concepts dots. */
export type ProjectStatus = 'completed' | 'in-progress' | 'experiment' | 'concept';

export interface Idea {
  label: string;
  text: string;
}

export interface Interest {
  id: string;
  label: string;
  line: string;
  ideas: Idea[];
}

export interface Crossing extends Idea {
  between: [string, string];
}

export interface Role {
  company: string;
  role: string;
  /** Leave empty to show nothing. Example: '2023 to 2024'. */
  period: string;
  current?: boolean;
  text: string;
  strand: Idea;
  /** Verified results only. Each line you add appears under the role. */
  highlights: string[];
}

export interface Project {
  /** Short name for the address, like #lsq-flow. A project whose id has a preview in src/demos gets a "Try it" link. */
  id: string;
  name: string;
  status: ProjectStatus;
  tagline: string;
  description: string;
  problem: string;
  outcome: string;
  /** Optional link to a repository, store page or live demo. */
  link: { label: string; href: string } | null;
}

export interface LearnerTopic {
  label: string;
  text: string;
  /** Completes the sentence "I'd like to talk about ..." */
  phrase: string;
}

export interface Curiosity {
  label: string;
  question: string;
  text: string;
  /** Labels of the subjects this one leads to. */
  related: string[];
}

export interface SiteConfig {
  name: string;
  firstName: string;
  role: string;
  employer: string;
  location: string;
  education: { degree: string; university: string; year: string };
  url: string;
  title: string;
  description: string;
  /** How the site looks for everyone, as the part after ?look= in a copied link. */
  look: string;
  /** More pages for the three-dots menu, beside Home. */
  pages: { label: string; href: string }[];

  portrait: {
    /** Path inside the public folder, or empty for no photo. */
    src: string;
    alt: string;
  };

  hero: {
    headline: [[string, string], [string, string]];
    intro: string;
    exploreLabel: string;
    connectLabel: string;
    helloTitle: string;
    helloText: string;
    helloFacts: string;
  };

  about: {
    title: string;
    intro: string;
    core: Idea;
    interests: [Interest, Interest, Interest];
    crossings: [Crossing, Crossing, Crossing];
  };

  journey: { title: string; intro: string; roles: Role[] };

  lab: { title: string; intro: string; dataNote: string; projects: Project[] };

  learners: {
    title: string;
    intro: string;
    stagesLabel: string;
    stages: string[];
    topicsLabel: string;
    topics: LearnerTopic[];
    /** {stage} and {topic} are filled in by the visitor's choices. */
    message: string;
    ctaLabel: string;
    askLabel: string;
    promise: string;
  };

  beyond: { title: string; intro: string; items: Curiosity[] };

  contact: {
    title: string;
    text: string;
    whatsapp: string;
    email: string;
    linkedin: string;
    github: string;
    advisorProfile: string;
  };

  footer: { note: string };
}
