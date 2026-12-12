export type AdmissionClass =
  | 'Class 5'
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10';

export const ADMISSION_CLASSES: AdmissionClass[] = [
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
];

export type ApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Additional Information Required'
  | 'Approved'
  | 'Not Approved';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Submitted',
  'Under Review',
  'Additional Information Required',
  'Approved',
  'Not Approved',
];

export interface ClassCardInfo {
  className: AdmissionClass;
  stage: 'Upper Primary' | 'High School';
  summary: string;
  focusAreas: string[];
  admissionNote: string;
  seatsPlaceholder: string;
  schedulePlaceholder: string;
}

export interface SchoolProfileConfig {
  officialName: string;
  shortName: string;
  locationLabel: string;
  postalCode: string;
  heroPhotoUrl: string;
  heroPhotoAlt: string;
  heroHeadline: string;
  heroSubheadline: string;
  admissionBannerHeading: string;
  admissionBannerNote: string;
  about: {
    introduction: string;
    history: string;
    philosophy: string;
    mission: string;
    vision: string;
    leadership: string;
    academicApproach: string;
  };
  whyChoose: {
    id: string;
    index: string;
    title: string;
    description: string;
  }[];
  experienceBlocks: {
    id: string;
    title: string;
    category: string;
    description: string;
    photoUrl: string | null;
    photoNote: string;
  }[];
  contact: {
    address: string;
    phone: string;
    email: string;
    officeHours: string;
    mapsQuery: string;
    socialLinks: {
      label: string;
      url: string;
    }[];
  };
}

export interface GalleryItemRecord {
  id: string;
  title: string;
  caption: string;
  category: 'Campus' | 'Events' | 'Activities' | 'Classrooms' | 'Facilities';
  imageUrl: string;
  published: boolean;
  isPlaceholder?: boolean;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  category: 'Admissions' | 'Academic' | 'Event' | 'General';
  published: boolean;
  updatedAtLabel: string;
}

export const REAL_SCHOOL_PHOTO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-11-26_at_15.16.42_75d50602.jpeg';

export const DEFAULT_SCHOOL_CONFIG: SchoolProfileConfig = {
  officialName: 'MALABAR CHRISTAN COLLEGE HIGHER SECONDARY SCHOOL (MCCHSS)',
  shortName: 'MCCHSS',
  locationLabel: 'Calicut, Kerala, India',
  postalCode: '673001',
  heroPhotoUrl: REAL_SCHOOL_PHOTO_URL,
  heroPhotoAlt:
    'Main courtyard and terracotta-roofed heritage building of M.C.C. Higher Secondary School, Calicut 673001',
  heroHeadline: 'A Place to Learn. A Future to Build.',
  heroSubheadline:
    'Welcome to Malabar Christan College Higher Secondary School. Discover a learning environment where knowledge, creativity, discipline, and personal development come together.',
  admissionBannerHeading: 'Admissions Open — Classes 5 to 10',
  admissionBannerNote:
    'Official admission dates, seat availability, fee schedules, and eligibility criteria are published upon school office confirmation. Submit an online inquiry below to receive updates from the admissions office.',
  about: {
    introduction:
      'Malabar Christan College Higher Secondary School (MCCHSS), situated in Calicut, Kerala, welcomes students across Classes 5 to 10 into an orderly, encouraging, and student-focused learning community. [Editable via Admin Dashboard]',
    history:
      'Official institutional milestones, founding dates, and archival history are maintained by the MCCHSS school office and can be published directly from the Administration Dashboard once verified.',
    philosophy:
      'Education at MCCHSS centers on curiosity, consistent study habits, respectful conduct, and balanced intellectual and personal growth.',
    mission:
      'To nurture attentive learners through structured academics, collaborative school life, and responsible citizenship. [Editable by School Administration]',
    vision:
      'To cultivate confident, ethical, and capable young individuals prepared for higher secondary studies and lifelong learning. [Editable by School Administration]',
    leadership:
      'Principal and Management messages will appear here once verified and published by the school administration.',
    academicApproach:
      'Structured classroom instruction paired with guided inquiry, foundational literacy and numeracy reinforcement, and continuous teacher mentorship.',
  },
  whyChoose: [
    {
      id: 'learning-culture',
      index: '01',
      title: 'Structured Academic Guidance',
      description:
        'Clear progression from Upper Primary (Classes 5–7) to High School (Classes 8–10) with attentive faculty support. [Configurable School Content]',
    },
    {
      id: 'holistic-growth',
      index: '02',
      title: 'Balanced Co-Curricular Life',
      description:
        'Opportunities spanning arts, reading, science curiosity, physical education, and school clubs designed for well-rounded student growth.',
    },
    {
      id: 'discipline-care',
      index: '03',
      title: 'Discipline with Approachable Mentorship',
      description:
        'A calm, welcoming Calicut campus environment that pairs high expectations for conduct with supportive parent-teacher communication.',
    },
    {
      id: 'transparent-admissions',
      index: '04',
      title: 'Clear Digital Admissions Support',
      description:
        'Families can submit admission inquiries online for Classes 5 to 10 and check inquiry status securely with a dedicated reference number.',
    },
  ],
  experienceBlocks: [
    {
      id: 'learning-env',
      title: 'Learning Environment',
      category: 'Campus',
      description:
        'Our heritage tiled-roof courtyard and classroom wings in Calicut offer a grounded, quiet atmosphere dedicated to focused daily study.',
      photoUrl: REAL_SCHOOL_PHOTO_URL,
      photoNote: 'Verified photograph — MCCHSS Main Building, Calicut 673001',
    },
    {
      id: 'activities',
      title: 'School Activities & Clubs',
      category: 'Activities',
      description:
        'Student clubs, quizzes, reading circles, and house gatherings encourage teamwork and leadership. [Awaiting verified school photographs]',
      photoUrl: null,
      photoNote: 'Configurable campus slot — upload verified photo via Admin Dashboard',
    },
    {
      id: 'sports',
      title: 'Sports & Physical Education',
      category: 'Activities',
      description:
        'Structured physical education and outdoor games support fitness, sportsmanship, and resilience across all grades.',
      photoUrl: null,
      photoNote: 'Configurable campus slot — upload verified photo via Admin Dashboard',
    },
    {
      id: 'cultural',
      title: 'Cultural & Creative Learning',
      category: 'Events',
      description:
        'Music, literature, visual expression, and seasonal celebrations allow students to discover creative confidence.',
      photoUrl: null,
      photoNote: 'Configurable campus slot — upload verified photo via Admin Dashboard',
    },
    {
      id: 'facilities',
      title: 'Campus Facilities & Student Care',
      category: 'Facilities',
      description:
        'Classrooms, library access, laboratory spaces, and safe assembly areas maintained for daily student wellbeing. [Details editable by Admin]',
      photoUrl: null,
      photoNote: 'Configurable campus slot — upload verified photo via Admin Dashboard',
    },
  ],
  contact: {
    address: 'Malabar Christan College Higher Secondary School, Calicut - 673001, Kerala, India',
    phone: 'To be updated by school office',
    email: 'To be updated by school office',
    officeHours: 'To be confirmed by school office (Monday – Friday)',
    mapsQuery: 'M.C.C. Higher Secondary School, Calicut, Kerala 673001',
    socialLinks: [],
  },
};

export const CLASS_ADMISSION_CARDS: ClassCardInfo[] = [
  {
    className: 'Class 5',
    stage: 'Upper Primary',
    summary:
      'Welcoming transition into Upper Primary with emphasis on strong reading, mathematical thinking, and curious exploration.',
    focusAreas: ['Foundational Languages', 'Core Mathematics', 'Environmental & Science Inquiry'],
    admissionNote: 'Eligibility, dates & seat details to be published by the MCCHSS office.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
  {
    className: 'Class 6',
    stage: 'Upper Primary',
    summary:
      'Deepening conceptual clarity across core subjects alongside creative writing, teamwork, and disciplined study habits.',
    focusAreas: ['Structured Comprehension', 'Applied Mathematics', 'Social & Natural Sciences'],
    admissionNote: 'Eligibility, dates & seat details to be published by the MCCHSS office.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
  {
    className: 'Class 7',
    stage: 'Upper Primary',
    summary:
      'Bridging Upper Primary to High School readiness through analytical problem-solving, project work, and confident expression.',
    focusAreas: ['Analytical Reasoning', 'Science Foundations', 'Civic & Historical Awareness'],
    admissionNote: 'Eligibility, dates & seat details to be published by the MCCHSS office.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
  {
    className: 'Class 8',
    stage: 'High School',
    summary:
      'Entering the High School wing with structured subject depth, laboratory orientation, and mentored academic planning.',
    focusAreas: ['High School Sciences', 'Algebra & Geometry', 'Language Mastery'],
    admissionNote: 'Eligibility, dates & seat details to be published by the MCCHSS office.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
  {
    className: 'Class 9',
    stage: 'High School',
    summary:
      'Building rigorous subject mastery, critical writing, and disciplined preparation leading toward secondary board milestones.',
    focusAreas: ['Core Academic Depth', 'Guided Assessments', 'Co-Curricular Leadership'],
    admissionNote: 'Eligibility, dates & seat details to be published by the MCCHSS office.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
  {
    className: 'Class 10',
    stage: 'High School',
    summary:
      'Focused final secondary year dedicated to academic confidence, steady mentorship, and readiness for higher secondary pathways.',
    focusAreas: ['Comprehensive Revision', 'Structured Faculty Mentorship', 'Higher Secondary Readiness'],
    admissionNote: 'Subject to school office verification and official transfer guidelines.',
    seatsPlaceholder: 'Confirmed by school office',
    schedulePlaceholder: 'Announced via official notice',
  },
];

export const DEFAULT_GALLERY_ITEMS: GalleryItemRecord[] = [
  {
    id: 'mcchss-heritage-building',
    title: 'MCCHSS Heritage Main Building',
    caption: 'Main courtyard, flag mast platform, and terracotta-roofed facade in Calicut - 673001.',
    category: 'Campus',
    imageUrl: REAL_SCHOOL_PHOTO_URL,
    published: true,
    isPlaceholder: false,
  },
  {
    id: 'mcchss-courtyard-view',
    title: 'Morning Assembly Courtyard',
    caption: 'The central paved courtyard where students gather before morning classes.',
    category: 'Campus',
    imageUrl: REAL_SCHOOL_PHOTO_URL,
    published: true,
    isPlaceholder: false,
  },
  {
    id: 'slot-classrooms',
    title: 'Upper Primary & High School Classrooms',
    caption: 'Placeholder gallery slot — verified classroom photographs can be added via the Admin Dashboard.',
    category: 'Classrooms',
    imageUrl: '',
    published: true,
    isPlaceholder: true,
  },
  {
    id: 'slot-events',
    title: 'Annual & Cultural Celebrations',
    caption: 'Placeholder gallery slot — verified school event photographs can be published via the Admin Dashboard.',
    category: 'Events',
    imageUrl: '',
    published: true,
    isPlaceholder: true,
  },
  {
    id: 'slot-activities',
    title: 'Student Clubs & Sports',
    caption: 'Placeholder gallery slot — verified student activity photographs can be published via the Admin Dashboard.',
    category: 'Activities',
    imageUrl: '',
    published: true,
    isPlaceholder: true,
  },
  {
    id: 'slot-facilities',
    title: 'Library & Learning Spaces',
    caption: 'Placeholder gallery slot — verified facility photographs can be published via the Admin Dashboard.',
    category: 'Facilities',
    imageUrl: '',
    published: true,
    isPlaceholder: true,
  },
];

export const DEFAULT_ANNOUNCEMENTS: AnnouncementRecord[] = [
  {
    id: 'admissions-inquiry-open',
    title: 'Online Admission Inquiry Portal Active for Classes 5 to 10',
    body: 'Parents and guardians may submit admission inquiries online and track inquiry status using their reference number. Official admission dates and seat schedules will be confirmed by the MCCHSS school office.',
    category: 'Admissions',
    published: true,
    updatedAtLabel: 'School Office Notice',
  },
  {
    id: 'office-verification-notice',
    title: 'Verified Curriculum & Calendar Updates',
    body: 'Detailed subject lists, academic calendars, and fee circulars are published exclusively after official verification by Malabar Christan College Higher Secondary School.',
    category: 'Academic',
    published: true,
    updatedAtLabel: 'Academic Desk',
  },
];
