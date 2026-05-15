// Curated NCERT chapter manifest. PDFs are fetched on demand from ncert.nic.in.
// URL format: https://ncert.nic.in/textbook/pdf/{book}{chapter}.pdf
// Note: some chapters on ncert.nic.in are scanned image PDFs and will fall back
// to the "please upload" message until OCR is added.

export type NcertChapter = {
  num: number;
  title: string;
  url: string;
};

export type NcertSubject = {
  subject: string;
  book: string; // book code prefix used by ncert.nic.in
  chapters: NcertChapter[];
};

export type NcertClass = {
  classLevel: string;
  subjects: NcertSubject[];
};

const ncert = (book: string) => (n: number) =>
  `https://ncert.nic.in/textbook/pdf/${book}${String(n).padStart(2, "0")}.pdf`;

// Class 10 Science (jesc1) — 13 chapters
const c10sci = ncert("jesc1");
// Class 10 Social Science (History — jess3, Geography — jess1, Pol Sci — jess4, Eco — jess2)
const c10hist = ncert("jess3");
const c10geo = ncert("jess1");
const c10pol = ncert("jess4");
const c10eco = ncert("jess2");
// Class 12 Physics Part I (leph1) and Part II (leph2)
const c12phy1 = ncert("leph1");
const c12phy2 = ncert("leph2");
// Class 12 Chemistry Part I (lech1) Part II (lech2)
const c12chem1 = ncert("lech1");
const c12chem2 = ncert("lech2");
// Class 12 Biology (lebo1)
const c12bio = ncert("lebo1");

export const NCERT_LIBRARY: NcertClass[] = [
  {
    classLevel: "10",
    subjects: [
      {
        subject: "Science",
        book: "jesc1",
        chapters: [
          { num: 1, title: "Chemical Reactions and Equations", url: c10sci(1) },
          { num: 2, title: "Acids, Bases and Salts", url: c10sci(2) },
          { num: 3, title: "Metals and Non-metals", url: c10sci(3) },
          { num: 4, title: "Carbon and its Compounds", url: c10sci(4) },
          { num: 5, title: "Life Processes", url: c10sci(5) },
          { num: 6, title: "Control and Coordination", url: c10sci(6) },
          { num: 7, title: "How do Organisms Reproduce?", url: c10sci(7) },
          { num: 8, title: "Heredity", url: c10sci(8) },
          { num: 9, title: "Light – Reflection and Refraction", url: c10sci(9) },
          { num: 10, title: "The Human Eye and the Colourful World", url: c10sci(10) },
          { num: 11, title: "Electricity", url: c10sci(11) },
          { num: 12, title: "Magnetic Effects of Electric Current", url: c10sci(12) },
          { num: 13, title: "Our Environment", url: c10sci(13) },
        ],
      },
      {
        subject: "History",
        book: "jess3",
        chapters: [
          { num: 1, title: "The Rise of Nationalism in Europe", url: c10hist(1) },
          { num: 2, title: "Nationalism in India", url: c10hist(2) },
          { num: 3, title: "The Making of a Global World", url: c10hist(3) },
          { num: 4, title: "The Age of Industrialisation", url: c10hist(4) },
          { num: 5, title: "Print Culture and the Modern World", url: c10hist(5) },
        ],
      },
      {
        subject: "Geography",
        book: "jess1",
        chapters: [
          { num: 1, title: "Resources and Development", url: c10geo(1) },
          { num: 2, title: "Forest and Wildlife Resources", url: c10geo(2) },
          { num: 3, title: "Water Resources", url: c10geo(3) },
          { num: 4, title: "Agriculture", url: c10geo(4) },
          { num: 5, title: "Minerals and Energy Resources", url: c10geo(5) },
          { num: 6, title: "Manufacturing Industries", url: c10geo(6) },
          { num: 7, title: "Lifelines of National Economy", url: c10geo(7) },
        ],
      },
      {
        subject: "Civics",
        book: "jess4",
        chapters: [
          { num: 1, title: "Power Sharing", url: c10pol(1) },
          { num: 2, title: "Federalism", url: c10pol(2) },
          { num: 3, title: "Gender, Religion and Caste", url: c10pol(3) },
          { num: 4, title: "Political Parties", url: c10pol(4) },
          { num: 5, title: "Outcomes of Democracy", url: c10pol(5) },
        ],
      },
      {
        subject: "Economics",
        book: "jess2",
        chapters: [
          { num: 1, title: "Development", url: c10eco(1) },
          { num: 2, title: "Sectors of the Indian Economy", url: c10eco(2) },
          { num: 3, title: "Money and Credit", url: c10eco(3) },
          { num: 4, title: "Globalisation and the Indian Economy", url: c10eco(4) },
          { num: 5, title: "Consumer Rights", url: c10eco(5) },
        ],
      },
    ],
  },
  {
    classLevel: "12",
    subjects: [
      {
        subject: "Physics",
        book: "leph",
        chapters: [
          { num: 1, title: "Electric Charges and Fields", url: c12phy1(1) },
          { num: 2, title: "Electrostatic Potential and Capacitance", url: c12phy1(2) },
          { num: 3, title: "Current Electricity", url: c12phy1(3) },
          { num: 4, title: "Moving Charges and Magnetism", url: c12phy1(4) },
          { num: 5, title: "Magnetism and Matter", url: c12phy1(5) },
          { num: 6, title: "Electromagnetic Induction", url: c12phy1(6) },
          { num: 7, title: "Alternating Current", url: c12phy1(7) },
          { num: 8, title: "Electromagnetic Waves", url: c12phy1(8) },
          { num: 9, title: "Ray Optics and Optical Instruments", url: c12phy2(1) },
          { num: 10, title: "Wave Optics", url: c12phy2(2) },
          { num: 11, title: "Dual Nature of Radiation and Matter", url: c12phy2(3) },
          { num: 12, title: "Atoms", url: c12phy2(4) },
          { num: 13, title: "Nuclei", url: c12phy2(5) },
          { num: 14, title: "Semiconductor Electronics", url: c12phy2(6) },
        ],
      },
      {
        subject: "Chemistry",
        book: "lech",
        chapters: [
          { num: 1, title: "Solutions", url: c12chem1(1) },
          { num: 2, title: "Electrochemistry", url: c12chem1(2) },
          { num: 3, title: "Chemical Kinetics", url: c12chem1(3) },
          { num: 4, title: "The d- and f-Block Elements", url: c12chem1(4) },
          { num: 5, title: "Coordination Compounds", url: c12chem1(5) },
          { num: 6, title: "Haloalkanes and Haloarenes", url: c12chem2(1) },
          { num: 7, title: "Alcohols, Phenols and Ethers", url: c12chem2(2) },
          { num: 8, title: "Aldehydes, Ketones and Carboxylic Acids", url: c12chem2(3) },
          { num: 9, title: "Amines", url: c12chem2(4) },
          { num: 10, title: "Biomolecules", url: c12chem2(5) },
        ],
      },
      {
        subject: "Biology",
        book: "lebo1",
        chapters: [
          { num: 1, title: "Sexual Reproduction in Flowering Plants", url: c12bio(1) },
          { num: 2, title: "Human Reproduction", url: c12bio(2) },
          { num: 3, title: "Reproductive Health", url: c12bio(3) },
          { num: 4, title: "Principles of Inheritance and Variation", url: c12bio(4) },
          { num: 5, title: "Molecular Basis of Inheritance", url: c12bio(5) },
          { num: 6, title: "Evolution", url: c12bio(6) },
          { num: 7, title: "Human Health and Disease", url: c12bio(7) },
          { num: 8, title: "Microbes in Human Welfare", url: c12bio(8) },
          { num: 9, title: "Biotechnology: Principles and Processes", url: c12bio(9) },
          { num: 10, title: "Biotechnology and its Applications", url: c12bio(10) },
          { num: 11, title: "Organisms and Populations", url: c12bio(11) },
          { num: 12, title: "Ecosystem", url: c12bio(12) },
          { num: 13, title: "Biodiversity and Conservation", url: c12bio(13) },
        ],
      },
    ],
  },
];

export function findChapter(classLevel: string, subject: string, num: number) {
  const cls = NCERT_LIBRARY.find((c) => c.classLevel === classLevel);
  const sub = cls?.subjects.find((s) => s.subject === subject);
  return sub?.chapters.find((ch) => ch.num === num);
}
