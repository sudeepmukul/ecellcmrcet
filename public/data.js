export const events = [
  [
    "esummit-26",
    "E-Summit ’26",
    "Flagship",
    "Meet student founders, hear how they got started and share your own venture ideas with the campus startup community.",
    "#ff5721",
  ],
  [
    "boardroom",
    "BoardRoom",
    "Business simulation",
    "Take a seat at the board table. Work through a business dilemma with your team and make a case for your decision.",
    "#adbdff",
  ],
  [
    "stories",
    "Stories of Enterprise 2",
    "Founder series",
    "Hear the decisions behind a growing business, from the first customer to a change of direction. Bring a question for the founders.",
    "#ffc637",
  ],
  [
    "reverse",
    "Reverse Hackathon",
    "Hackathon",
    "Start with an existing solution. Take it apart, uncover the problem behind it and propose a better approach.",
    "#ec9da9",
  ],
  [
    "vibe",
    "VibeIdeation",
    "Ideathon",
    "Find a team and turn an everyday frustration into an idea you can test. Shape your pitch with feedback from other students.",
    "#93ceb0",
  ],
].map(([id, title, type, description, color]) => ({
  id,
  title,
  type,
  description,
  color,
  when: "Date to be announced",
  venue: "CMRCET, Hyderabad",
}));

// Optional fields on each member are photo, linkedin, github and instagram.
export const team = [
  ["Arna Malwatkar", "Head of I&E"],
  ["Sudeep Mukul Kala", "General Secretary of I&E"],
  ["Tushar Uday", "Board Advisory"],
  ["Aishwarya Kathuripally", "E-Club President"],
  [
    "Anas Ahmed",
    "Events & Operations Lead",
    { linkedin: "https://in.linkedin.com/in/anasahmed2007" },
  ],
  ["Fasiha", "Events & Operations Lead"],
  ["Aashritha", "Public Relations"],
  ["Joseph", "Public Relations"],
  ["Anshith", "Tech & Innovation"],
  ["Abhinethra", "Tech & Innovation"],
  ["G Nihal Varma", "Creative Lead"],
  ["J Surya Prakash Reddy", "Creative Lead"],
  ["Vamshi", "Documentation Lead"],
  ["Praneet", "Outreach Lead"],
  ["Navya", "Events & Outreach Lead"],
].map(([name, role, links]) => ({ name, role, ...links }));
export const photos = [
  "Auditorium session",
  "Student innovators",
  "Project presentations",
  "Classroom workshop",
  "Design thinking session",
  "Campus speakers",
];
