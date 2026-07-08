// Curated NCERT chapter manifest. PDFs are fetched on demand from ncert.nic.in
// (with mirror fallback + DB cache handled server-side in lib/ncert.functions.ts).
// URL format: https://ncert.nic.in/textbook/pdf/{book}{NN}.pdf
//
// This file is hand-curated for now; in a later phase the same shape will be
// served from the database so admins can add/edit chapters without a deploy.

export type NcertChapter = { num: number; title: string; url: string };
export type NcertSubject = { subject: string; book: string; chapters: NcertChapter[] };
export type NcertStream = { stream?: string; subjects: NcertSubject[] };
export type NcertClass = {
  classLevel: string;
  // For classes 9 & 10 a single common stream; for 11 & 12 multiple streams.
  streams: NcertStream[];
};

const pdf = (book: string) => (n: number) =>
  `https://ncert.nic.in/textbook/pdf/${book}${String(n).padStart(2, "0")}.pdf`;

// Helper to build a chapter list from titles
const chapters = (book: string, titles: string[]): NcertChapter[] =>
  titles.map((t, i) => ({ num: i + 1, title: t, url: pdf(book)(i + 1) }));

// ===================== CLASS 9 =====================
const c9 = (): NcertStream => ({
  subjects: [
    {
      subject: "Science",
      book: "iesc1",
      chapters: chapters("iesc1", [
        "Matter in Our Surroundings",
        "Is Matter Around Us Pure",
        "Atoms and Molecules",
        "Structure of the Atom",
        "The Fundamental Unit of Life",
        "Tissues",
        "Motion",
        "Force and Laws of Motion",
        "Gravitation",
        "Work and Energy",
        "Sound",
        "Improvement in Food Resources",
      ]),
    },
    {
      subject: "Mathematics",
      book: "iemh1",
      chapters: chapters("iemh1", [
        "Number Systems",
        "Polynomials",
        "Coordinate Geometry",
        "Linear Equations in Two Variables",
        "Introduction to Euclid's Geometry",
        "Lines and Angles",
        "Triangles",
        "Quadrilaterals",
        "Circles",
        "Heron's Formula",
        "Surface Areas and Volumes",
        "Statistics",
      ]),
    },
    {
      subject: "History",
      book: "iess3",
      chapters: chapters("iess3", [
        "The French Revolution",
        "Socialism in Europe and the Russian Revolution",
        "Nazism and the Rise of Hitler",
        "Forest Society and Colonialism",
        "Pastoralists in the Modern World",
      ]),
    },
    {
      subject: "Geography",
      book: "iess4",
      chapters: chapters("iess4", [
        "India - Size and Location",
        "Physical Features of India",
        "Drainage",
        "Climate",
        "Natural Vegetation and Wildlife",
        "Population",
      ]),
    },
    {
      subject: "Civics",
      book: "iess1",
      chapters: chapters("iess1", [
        "What is Democracy? Why Democracy?",
        "Constitutional Design",
        "Electoral Politics",
        "Working of Institutions",
        "Democratic Rights",
      ]),
    },
    {
      subject: "Economics",
      book: "iess2",
      chapters: chapters("iess2", [
        "The Story of Village Palampur",
        "People as Resource",
        "Poverty as a Challenge",
        "Food Security in India",
      ]),
    },
    {
      subject: "English (Beehive)",
      book: "iebe1",
      chapters: chapters("iebe1", [
        "The Fun They Had",
        "The Sound of Music",
        "The Little Girl",
        "A Truly Beautiful Mind",
        "The Snake and the Mirror",
        "My Childhood",
        "Reach for the Top",
        "Kathmandu",
        "If I Were You",
      ]),
    },
  ],
});

// ===================== CLASS 10 =====================
const c10 = (): NcertStream => ({
  subjects: [
    {
      subject: "Science",
      book: "jesc1",
      chapters: chapters("jesc1", [
        "Chemical Reactions and Equations",
        "Acids, Bases and Salts",
        "Metals and Non-metals",
        "Carbon and its Compounds",
        "Life Processes",
        "Control and Coordination",
        "How do Organisms Reproduce?",
        "Heredity",
        "Light – Reflection and Refraction",
        "The Human Eye and the Colourful World",
        "Electricity",
        "Magnetic Effects of Electric Current",
        "Our Environment",
      ]),
    },
    {
      subject: "Mathematics",
      book: "jemh1",
      chapters: chapters("jemh1", [
        "Real Numbers",
        "Polynomials",
        "Pair of Linear Equations in Two Variables",
        "Quadratic Equations",
        "Arithmetic Progressions",
        "Triangles",
        "Coordinate Geometry",
        "Introduction to Trigonometry",
        "Some Applications of Trigonometry",
        "Circles",
        "Areas Related to Circles",
        "Surface Areas and Volumes",
        "Statistics",
        "Probability",
      ]),
    },
    {
      subject: "History",
      book: "jess3",
      chapters: chapters("jess3", [
        "The Rise of Nationalism in Europe",
        "Nationalism in India",
        "The Making of a Global World",
        "The Age of Industrialisation",
        "Print Culture and the Modern World",
      ]),
    },
    {
      subject: "Geography",
      book: "jess1",
      chapters: chapters("jess1", [
        "Resources and Development",
        "Forest and Wildlife Resources",
        "Water Resources",
        "Agriculture",
        "Minerals and Energy Resources",
        "Manufacturing Industries",
        "Lifelines of National Economy",
      ]),
    },
    {
      subject: "Civics",
      book: "jess4",
      chapters: chapters("jess4", [
        "Power Sharing",
        "Federalism",
        "Gender, Religion and Caste",
        "Political Parties",
        "Outcomes of Democracy",
      ]),
    },
    {
      subject: "Economics",
      book: "jess2",
      chapters: chapters("jess2", [
        "Development",
        "Sectors of the Indian Economy",
        "Money and Credit",
        "Globalisation and the Indian Economy",
        "Consumer Rights",
      ]),
    },
    {
      subject: "English (First Flight)",
      book: "jeff1",
      chapters: chapters("jeff1", [
        "A Letter to God",
        "Nelson Mandela: Long Walk to Freedom",
        "Two Stories about Flying",
        "From the Diary of Anne Frank",
        "Glimpses of India",
        "Mijbil the Otter",
        "Madam Rides the Bus",
        "The Sermon at Benares",
        "The Proposal",
      ]),
    },
    {
      subject: "हिन्दी (क्षितिज)",
      book: "jhkh1",
      chapters: chapters("jhkh1", [
        "सूरदास – पद",
        "तुलसीदास – राम-लक्ष्मण-परशुराम संवाद",
        "देव",
        "जयशंकर प्रसाद – आत्मकथ्य",
        "सूर्यकांत त्रिपाठी 'निराला' – उत्साह और अट नहीं रही है",
        "नागार्जुन – यह दंतुरित मुसकान और फसल",
        "गिरिजाकुमार माथुर – छाया मत छूना",
        "ऋतुराज – कन्यादान",
        "मंगलेश डबराल – संगतकार",
        "स्वयं प्रकाश – नेताजी का चश्मा",
        "रामवृक्ष बेनीपुरी – बालगोबिन भगत",
        "यशपाल – लखनवी अंदाज़",
        "सर्वेश्वर दयाल सक्सेना – मानवीय करुणा की दिव्य चमक",
      ]),
    },
    {
      subject: "हिन्दी (कृतिका)",
      book: "jhkr1",
      chapters: chapters("jhkr1", [
        "माता का आँचल",
        "जॉर्ज पंचम की नाक",
        "साना-साना हाथ जोड़ि",
        "एही ठैयाँ झुलनी हेरानी हो रामा",
        "मैं क्यों लिखता हूँ?",
      ]),
    },
  ],
});

// Helper to merge two book parts under a single subject (e.g. Physics Part I + II)
const merge = (parts: NcertChapter[][], start = 1): NcertChapter[] => {
  let n = start;
  const out: NcertChapter[] = [];
  for (const part of parts) for (const ch of part) out.push({ ...ch, num: n++ });
  return out;
};

// ===================== CLASS 11 =====================
const c11Science: NcertStream = {
  stream: "Science",
  subjects: [
    {
      subject: "Physics",
      book: "keph",
      chapters: merge([
        chapters("keph1", [
          "Units and Measurements",
          "Motion in a Straight Line",
          "Motion in a Plane",
          "Laws of Motion",
          "Work, Energy and Power",
          "System of Particles and Rotational Motion",
          "Gravitation",
        ]),
        chapters("keph2", [
          "Mechanical Properties of Solids",
          "Mechanical Properties of Fluids",
          "Thermal Properties of Matter",
          "Thermodynamics",
          "Kinetic Theory",
          "Oscillations",
          "Waves",
        ]),
      ]),
    },
    {
      subject: "Chemistry",
      book: "kech",
      chapters: merge([
        chapters("kech1", [
          "Some Basic Concepts of Chemistry",
          "Structure of Atom",
          "Classification of Elements and Periodicity in Properties",
          "Chemical Bonding and Molecular Structure",
          "Thermodynamics",
          "Equilibrium",
        ]),
        chapters("kech2", [
          "Redox Reactions",
          "Organic Chemistry – Some Basic Principles and Techniques",
          "Hydrocarbons",
        ]),
      ]),
    },
    {
      subject: "Biology",
      book: "kebo1",
      chapters: chapters("kebo1", [
        "The Living World",
        "Biological Classification",
        "Plant Kingdom",
        "Animal Kingdom",
        "Morphology of Flowering Plants",
        "Anatomy of Flowering Plants",
        "Structural Organisation in Animals",
        "Cell: The Unit of Life",
        "Biomolecules",
        "Cell Cycle and Cell Division",
        "Photosynthesis in Higher Plants",
        "Respiration in Plants",
        "Plant Growth and Development",
        "Breathing and Exchange of Gases",
        "Body Fluids and Circulation",
        "Excretory Products and their Elimination",
        "Locomotion and Movement",
        "Neural Control and Coordination",
        "Chemical Coordination and Integration",
      ]),
    },
    {
      subject: "Mathematics",
      book: "kemh1",
      chapters: chapters("kemh1", [
        "Sets",
        "Relations and Functions",
        "Trigonometric Functions",
        "Complex Numbers and Quadratic Equations",
        "Linear Inequalities",
        "Permutations and Combinations",
        "Binomial Theorem",
        "Sequences and Series",
        "Straight Lines",
        "Conic Sections",
        "Introduction to Three Dimensional Geometry",
        "Limits and Derivatives",
        "Statistics",
        "Probability",
      ]),
    },
  ],
};

const c11Commerce: NcertStream = {
  stream: "Commerce",
  subjects: [
    {
      subject: "Accountancy",
      book: "keac",
      chapters: merge([
        chapters("keac1", [
          "Introduction to Accounting",
          "Theory Base of Accounting",
          "Recording of Transactions – I",
          "Recording of Transactions – II",
          "Bank Reconciliation Statement",
          "Trial Balance and Rectification of Errors",
          "Depreciation, Provisions and Reserves",
          "Bill of Exchange",
        ]),
        chapters("keac2", [
          "Financial Statements – I",
          "Financial Statements – II",
          "Accounts from Incomplete Records",
          "Applications of Computers in Accounting",
        ]),
      ]),
    },
    {
      subject: "Business Studies",
      book: "kebs1",
      chapters: chapters("kebs1", [
        "Business, Trade and Commerce",
        "Forms of Business Organisation",
        "Private, Public and Global Enterprises",
        "Business Services",
        "Emerging Modes of Business",
        "Social Responsibilities of Business and Business Ethics",
        "Formation of a Company",
        "Sources of Business Finance",
        "Small Business",
        "Internal Trade",
        "International Business",
      ]),
    },
    {
      subject: "Economics (Statistics)",
      book: "keec1",
      chapters: chapters("keec1", [
        "Introduction",
        "Collection of Data",
        "Organisation of Data",
        "Presentation of Data",
        "Measures of Central Tendency",
        "Measures of Dispersion",
        "Correlation",
        "Index Numbers",
        "Use of Statistical Tools",
      ]),
    },
    {
      subject: "Economics (Indian Economic Development)",
      book: "keid1",
      chapters: chapters("keid1", [
        "Indian Economy on the Eve of Independence",
        "Indian Economy 1950–1990",
        "Liberalisation, Privatisation and Globalisation",
        "Human Capital Formation in India",
        "Rural Development",
        "Employment: Growth, Informalisation",
        "Environment and Sustainable Development",
        "Comparative Development Experiences",
      ]),
    },
    {
      subject: "Mathematics",
      book: "kemh1",
      chapters: chapters("kemh1", [
        "Sets",
        "Relations and Functions",
        "Trigonometric Functions",
        "Complex Numbers and Quadratic Equations",
        "Linear Inequalities",
        "Permutations and Combinations",
        "Binomial Theorem",
        "Sequences and Series",
        "Straight Lines",
        "Conic Sections",
        "Introduction to Three Dimensional Geometry",
        "Limits and Derivatives",
        "Statistics",
        "Probability",
      ]),
    },
  ],
};

const c11Humanities: NcertStream = {
  stream: "Humanities",
  subjects: [
    {
      subject: "History (Themes in World History)",
      book: "kehs1",
      chapters: chapters("kehs1", [
        "From the Beginning of Time",
        "Writing and City Life",
        "An Empire Across Three Continents",
        "The Central Islamic Lands",
        "Nomadic Empires",
        "The Three Orders",
        "Changing Cultural Traditions",
        "Confrontation of Cultures",
        "The Industrial Revolution",
        "Displacing Indigenous Peoples",
        "Paths to Modernisation",
      ]),
    },
    {
      subject: "Geography (Fundamentals of Physical Geography)",
      book: "kegy1",
      chapters: chapters("kegy1", [
        "Geography as a Discipline",
        "The Origin and Evolution of the Earth",
        "Interior of the Earth",
        "Distribution of Oceans and Continents",
        "Minerals and Rocks",
        "Geomorphic Processes",
        "Landforms and their Evolution",
        "Composition and Structure of Atmosphere",
        "Solar Radiation, Heat Balance and Temperature",
        "Atmospheric Circulation and Weather Systems",
        "Water in the Atmosphere",
        "World Climate and Climate Change",
        "Water (Oceans)",
        "Movements of Ocean Water",
        "Life on the Earth",
        "Biodiversity and Conservation",
      ]),
    },
    {
      subject: "Geography (India Physical Environment)",
      book: "keig1",
      chapters: chapters("keig1", [
        "India – Location",
        "Structure and Physiography",
        "Drainage System",
        "Climate",
        "Natural Vegetation",
        "Soils",
        "Natural Hazards and Disasters",
      ]),
    },
    {
      subject: "Political Science (Indian Constitution at Work)",
      book: "kept1",
      chapters: chapters("kept1", [
        "Constitution: Why and How?",
        "Rights in the Indian Constitution",
        "Election and Representation",
        "Executive",
        "Legislature",
        "Judiciary",
        "Federalism",
        "Local Governments",
        "Constitution as a Living Document",
        "The Philosophy of the Constitution",
      ]),
    },
    {
      subject: "Political Science (Political Theory)",
      book: "kepo1",
      chapters: chapters("kepo1", [
        "Political Theory: An Introduction",
        "Freedom",
        "Equality",
        "Social Justice",
        "Rights",
        "Citizenship",
        "Nationalism",
        "Secularism",
        "Peace",
        "Development",
      ]),
    },
    {
      subject: "Psychology",
      book: "kepy1",
      chapters: chapters("kepy1", [
        "What is Psychology?",
        "Methods of Enquiry in Psychology",
        "The Bases of Human Behaviour",
        "Human Development",
        "Sensory, Attentional and Perceptual Processes",
        "Learning",
        "Human Memory",
        "Thinking",
        "Motivation and Emotion",
      ]),
    },
    {
      subject: "Sociology (Introducing Sociology)",
      book: "keso1",
      chapters: chapters("keso1", [
        "Sociology and Society",
        "Terms, Concepts and their Use in Sociology",
        "Understanding Social Institutions",
        "Culture and Socialisation",
        "Doing Sociology: Research Methods",
      ]),
    },
    {
      subject: "Sociology (Understanding Society)",
      book: "kess1",
      chapters: chapters("kess1", [
        "Social Structure, Stratification and Social Processes in Society",
        "Social Change and Social Order in Rural and Urban Society",
        "Environment and Society",
        "Introducing Western Sociologists",
        "Indian Sociologists",
      ]),
    },
  ],
};

// ===================== CLASS 12 =====================
const c12Science: NcertStream = {
  stream: "Science",
  subjects: [
    {
      subject: "Physics",
      book: "leph",
      chapters: merge([
        chapters("leph1", [
          "Electric Charges and Fields",
          "Electrostatic Potential and Capacitance",
          "Current Electricity",
          "Moving Charges and Magnetism",
          "Magnetism and Matter",
          "Electromagnetic Induction",
          "Alternating Current",
          "Electromagnetic Waves",
        ]),
        chapters("leph2", [
          "Ray Optics and Optical Instruments",
          "Wave Optics",
          "Dual Nature of Radiation and Matter",
          "Atoms",
          "Nuclei",
          "Semiconductor Electronics",
        ]),
      ]),
    },
    {
      subject: "Chemistry",
      book: "lech",
      chapters: merge([
        chapters("lech1", [
          "Solutions",
          "Electrochemistry",
          "Chemical Kinetics",
          "The d- and f-Block Elements",
          "Coordination Compounds",
        ]),
        chapters("lech2", [
          "Haloalkanes and Haloarenes",
          "Alcohols, Phenols and Ethers",
          "Aldehydes, Ketones and Carboxylic Acids",
          "Amines",
          "Biomolecules",
        ]),
      ]),
    },
    {
      subject: "Biology",
      book: "lebo1",
      chapters: chapters("lebo1", [
        "Sexual Reproduction in Flowering Plants",
        "Human Reproduction",
        "Reproductive Health",
        "Principles of Inheritance and Variation",
        "Molecular Basis of Inheritance",
        "Evolution",
        "Human Health and Disease",
        "Microbes in Human Welfare",
        "Biotechnology: Principles and Processes",
        "Biotechnology and its Applications",
        "Organisms and Populations",
        "Ecosystem",
        "Biodiversity and Conservation",
      ]),
    },
    {
      subject: "Mathematics",
      book: "lemh",
      chapters: merge([
        chapters("lemh1", [
          "Relations and Functions",
          "Inverse Trigonometric Functions",
          "Matrices",
          "Determinants",
          "Continuity and Differentiability",
          "Application of Derivatives",
        ]),
        chapters("lemh2", [
          "Integrals",
          "Application of Integrals",
          "Differential Equations",
          "Vector Algebra",
          "Three Dimensional Geometry",
          "Linear Programming",
          "Probability",
        ]),
      ]),
    },
  ],
};

const c12Commerce: NcertStream = {
  stream: "Commerce",
  subjects: [
    {
      subject: "Accountancy (Partnership)",
      book: "leac1",
      chapters: chapters("leac1", [
        "Accounting for Not-for-Profit Organisation",
        "Accounting for Partnership: Basic Concepts",
        "Reconstitution of a Partnership Firm – Admission",
        "Reconstitution – Retirement/Death of a Partner",
        "Dissolution of Partnership Firm",
      ]),
    },
    {
      subject: "Accountancy (Companies)",
      book: "leac2",
      chapters: chapters("leac2", [
        "Accounting for Share Capital",
        "Issue and Redemption of Debentures",
        "Financial Statements of a Company",
        "Analysis of Financial Statements",
        "Accounting Ratios",
        "Cash Flow Statement",
      ]),
    },
    {
      subject: "Business Studies",
      book: "lebs",
      chapters: merge([
        chapters("lebs1", [
          "Nature and Significance of Management",
          "Principles of Management",
          "Business Environment",
          "Planning",
          "Organising",
          "Staffing",
          "Directing",
          "Controlling",
        ]),
        chapters("lebs2", [
          "Financial Management",
          "Financial Markets",
          "Marketing",
          "Consumer Protection",
        ]),
      ]),
    },
    {
      subject: "Macroeconomics",
      book: "leec1",
      chapters: chapters("leec1", [
        "Introduction",
        "National Income Accounting",
        "Money and Banking",
        "Income Determination",
        "Government Budget and the Economy",
        "Open Economy Macroeconomics",
      ]),
    },
    {
      subject: "Microeconomics",
      book: "lemi1",
      chapters: chapters("lemi1", [
        "Introduction",
        "Theory of Consumer Behaviour",
        "Production and Costs",
        "Theory of the Firm under Perfect Competition",
        "Market Equilibrium",
        "Non-Competitive Markets",
      ]),
    },
    {
      subject: "Mathematics",
      book: "lemh",
      chapters: merge([
        chapters("lemh1", [
          "Relations and Functions",
          "Inverse Trigonometric Functions",
          "Matrices",
          "Determinants",
          "Continuity and Differentiability",
          "Application of Derivatives",
        ]),
        chapters("lemh2", [
          "Integrals",
          "Application of Integrals",
          "Differential Equations",
          "Vector Algebra",
          "Three Dimensional Geometry",
          "Linear Programming",
          "Probability",
        ]),
      ]),
    },
  ],
};

const c12Humanities: NcertStream = {
  stream: "Humanities",
  subjects: [
    {
      subject: "History Part I (Ancient)",
      book: "lehs1",
      chapters: chapters("lehs1", [
        "Bricks, Beads and Bones",
        "Kings, Farmers and Towns",
        "Kinship, Caste and Class",
        "Thinkers, Beliefs and Buildings",
      ]),
    },
    {
      subject: "History Part II (Medieval)",
      book: "lehs2",
      chapters: chapters("lehs2", [
        "Through the Eyes of Travellers",
        "Bhakti-Sufi Traditions",
        "An Imperial Capital: Vijayanagara",
        "Peasants, Zamindars and the State",
        "Kings and Chronicles",
      ]),
    },
    {
      subject: "History Part III (Modern)",
      book: "lehs3",
      chapters: chapters("lehs3", [
        "Colonialism and the Countryside",
        "Rebels and the Raj",
        "Mahatma Gandhi and the Nationalist Movement",
        "Understanding Partition",
        "Framing the Constitution",
      ]),
    },
    {
      subject: "Geography (Fundamentals of Human Geography)",
      book: "legy1",
      chapters: chapters("legy1", [
        "Human Geography: Nature and Scope",
        "The World Population",
        "Human Development",
        "Primary Activities",
        "Secondary Activities",
        "Tertiary and Quaternary Activities",
        "Transport and Communication",
        "International Trade",
        "Human Settlements",
      ]),
    },
    {
      subject: "Geography (India: People and Economy)",
      book: "leig1",
      chapters: chapters("leig1", [
        "Population: Distribution, Density, Growth",
        "Migration: Types, Causes and Consequences",
        "Human Development",
        "Human Settlements",
        "Land Resources and Agriculture",
        "Water Resources",
        "Mineral and Energy Resources",
        "Manufacturing Industries",
        "Planning and Sustainable Development",
        "Transport and Communication",
        "International Trade",
        "Geographical Perspective on Selected Issues",
      ]),
    },
    {
      subject: "Political Science (Contemporary World Politics)",
      book: "leps1",
      chapters: chapters("leps1", [
        "The Cold War Era",
        "The End of Bipolarity",
        "US Hegemony in World Politics",
        "Alternative Centres of Power",
        "Contemporary South Asia",
        "International Organisations",
        "Security in the Contemporary World",
        "Environment and Natural Resources",
        "Globalisation",
      ]),
    },
    {
      subject: "Political Science (Politics in India Since Independence)",
      book: "lepo1",
      chapters: chapters("lepo1", [
        "Challenges of Nation Building",
        "Era of One-Party Dominance",
        "Politics of Planned Development",
        "India's External Relations",
        "Challenges to and Restoration of the Congress System",
        "The Crisis of Democratic Order",
        "Rise of Popular Movements",
        "Regional Aspirations",
        "Recent Developments in Indian Politics",
      ]),
    },
    {
      subject: "Psychology",
      book: "lepy1",
      chapters: chapters("lepy1", [
        "Variations in Psychological Attributes",
        "Self and Personality",
        "Meeting Life Challenges",
        "Psychological Disorders",
        "Therapeutic Approaches",
        "Attitude and Social Cognition",
        "Social Influence and Group Processes",
      ]),
    },
    {
      subject: "Sociology (Indian Society)",
      book: "leso1",
      chapters: chapters("leso1", [
        "Introducing Indian Society",
        "The Demographic Structure",
        "Social Institutions: Continuity and Change",
        "The Market as a Social Institution",
        "Patterns of Social Inequality and Exclusion",
        "The Challenges of Cultural Diversity",
        "Suggestions for Project Work",
      ]),
    },
    {
      subject: "Sociology (Social Change and Development)",
      book: "less1",
      chapters: chapters("less1", [
        "Structural Change",
        "Cultural Change",
        "The Story of Indian Democracy",
        "Change and Development in Rural Society",
        "Change and Development in Industrial Society",
        "Globalisation and Social Change",
        "Mass Media and Communications",
        "Social Movements",
      ]),
    },
  ],
};

export const NCERT_LIBRARY: NcertClass[] = [
  { classLevel: "9", streams: [c9()] },
  { classLevel: "10", streams: [c10()] },
  { classLevel: "11", streams: [c11Science, c11Commerce, c11Humanities] },
  { classLevel: "12", streams: [c12Science, c12Commerce, c12Humanities] },
];

export function findChapter(
  classLevel: string,
  subject: string,
  num: number,
  stream?: string,
) {
  const cls = NCERT_LIBRARY.find((c) => c.classLevel === classLevel);
  if (!cls) return undefined;
  const streams = stream
    ? cls.streams.filter((s) => s.stream === stream)
    : cls.streams;
  for (const s of streams) {
    const sub = s.subjects.find((x) => x.subject === subject);
    const ch = sub?.chapters.find((c) => c.num === num);
    if (ch) return ch;
  }
  return undefined;
}
