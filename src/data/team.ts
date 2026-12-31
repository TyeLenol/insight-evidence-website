export interface Person {
  field: string;
  name: string;
  role: string;
  text: string;
  /** Leave out until we have the real address. The icon only shows when it is set. */
  linkedin?: string;
}

export const TEAM: Person[] = [
  {
    field: 'Medicine.',
    name: 'Dr. Richeal Shola Makinde',
    role: 'Founder and CEO',
    text: 'A medical doctor who brings clinical context and a working knowledge of African healthcare markets to every question.',
  },
  {
    field: 'Data.',
    name: 'Francis Addai-Nimoh Jnr',
    role: 'Health Data Analyst',
    text: 'Works in public health and health data analytics, and turns the findings into clear evidence you can act on.',
    linkedin: 'https://www.linkedin.com/in/francis-addai-nimoh',
  },
  {
    field: 'Law.',
    name: 'Harold Kwabena Fearon',
    role: 'Legal Counsel',
    text: 'A startup and corporate lawyer who looks after agreements and responsible governance.',
    linkedin: 'https://www.linkedin.com/in/harold-fearon-ab2ba5241',
  },
];
