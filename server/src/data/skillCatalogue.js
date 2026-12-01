const categories = [
  {
    name: 'Medical & Healthcare',
    slug: 'medical-healthcare',
    description: 'Health, wellness and medical guidance.',
    icon: 'Stethoscope',
    order: 1,
    skills: [
      'Doctor', 'General Physician', 'Dentist', 'Nurse', 'Pharmacist', 'First Aid',
      'Physiotherapist', 'Veterinarian', 'Nutritionist', 'Eye Specialist',
      'Blood Donation Volunteer', 'Midwife', 'Mental Health Counselor',
      'Speech Therapist', 'Occupational Therapist', 'Medical Equipment Support',
    ],
  },
  {
    name: 'Education',
    slug: 'education',
    description: 'Tutoring, learning and creative instruction.',
    icon: 'GraduationCap',
    order: 2,
    skills: [
      'Maths Tutor', 'Science Tutor', 'English Tutor', 'Tamil Tutor', 'Hindi Tutor',
      'Computer Teacher', 'Coding Mentor', 'Physics Tutor', 'Chemistry Tutor',
      'Biology Tutor', 'Music Teacher', 'Drawing Teacher', 'Exam Coach',
      'Language Tutor', 'History Tutor', 'Geography Tutor', 'Academic Mentor',
      'Homework Helper', 'Special Education Tutor', 'Preschool Tutor',
      'University Admissions Coach',
    ],
  },
  {
    name: 'Legal & Professional',
    slug: 'legal-professional',
    description: 'Legal, financial and career guidance.',
    icon: 'Scale',
    order: 3,
    skills: [
      'Lawyer', 'Advocate', 'Legal Advisor', 'Chartered Accountant', 'Tax Consultant',
      'Financial Consultant', 'Insurance Advisor', 'Career Counselor', 'Notary Public',
      'Company Secretary', 'Bookkeeper', 'Mortgage Advisor', 'Business Lawyer',
    ],
  },
  {
    name: 'Home & Technical',
    slug: 'home-technical',
    description: 'Home repairs, maintenance and practical technical help.',
    icon: 'Wrench',
    order: 4,
    skills: [
      'Electrician', 'Plumber', 'Carpenter', 'Painter', 'AC Technician',
      'Refrigerator Repair', 'Washing Machine Repair', 'Computer Repair',
      'Mobile Repair', 'Mechanic', 'Welder', 'Locksmith', 'CCTV Technician',
      'RO Water Purifier Technician', 'Roofer', 'Flooring Installer', 'Mason',
      'Tiler', 'Pest Control Technician', 'Solar Panel Technician',
      'Bicycle Repair', 'House Cleaner',
    ],
  },
  {
    name: 'Digital & Technology',
    slug: 'digital-technology',
    description: 'Digital services, software and technology support.',
    icon: 'Laptop',
    order: 5,
    skills: [
      'Web Developer', 'Software Developer', 'App Developer', 'UI/UX Designer',
      'Graphic Designer', 'Video Editor', 'Photographer', 'Data Analyst',
      'Data Scientist', 'AI/ML Developer', 'Cybersecurity Expert', 'IT Support',
      'Digital Marketing', 'SEO Specialist', 'Content Writer',
      'Social Media Manager', 'Network Engineer', 'Database Administrator',
      'Cloud Engineer',
    ],
  },
  {
    name: 'Personal & Community',
    slug: 'personal-community',
    description: 'Everyday, creative and community support.',
    icon: 'HeartHandshake',
    order: 6,
    skills: [
      'Fitness Trainer', 'Yoga Instructor', 'Tailor', 'Cook', 'Baker',
      'Driving Instructor', 'Translator', 'Gardener', 'Beautician',
      'Hair Stylist', 'Event Organizer', 'Interior Designer', 'Pet Groomer',
      'Childcare Educator', 'Elder Care Companion', 'Personal Assistant',
      'Event Photographer',
    ],
  },
  {
    name: 'Emergency Assistance',
    slug: 'emergency-assistance',
    description: 'Community-led preparedness and essential assistance.',
    icon: 'ShieldAlert',
    order: 7,
    skills: [
      'First Aid Volunteer', 'Emergency Transport Assistance',
      'Senior Citizen Assistance', 'Childcare Assistance',
      'Disaster Relief Volunteer', 'Emergency Preparedness Coach',
      'Fire Safety Volunteer', 'Community Safety Volunteer',
    ],
  },
  {
    name: 'Business & Other',
    slug: 'business-other',
    description: 'Business, communication and practical professional help.',
    icon: 'BriefcaseBusiness',
    order: 8,
    skills: [
      'Entrepreneurship Mentor', 'Business Consultant', 'Marketing Consultant',
      'Resume Writer', 'Public Speaking Trainer', 'Accountant',
      'Documentation Assistance', 'Grant Writer', 'Small Business Mentor',
      'HR Consultant', 'Project Manager', 'Bookkeeping Assistance',
    ],
  },
];

const keywordAliases = {
  Doctor: ['physician', 'medical doctor'],
  'General Physician': ['doctor', 'physician', 'general practitioner', 'gp'],
  Dentist: ['doctor', 'dental', 'teeth', 'tooth'],
  'Maths Tutor': ['math', 'mathematics', 'tuition', 'tutor'],
  'Science Tutor': ['science tuition', 'tutor'],
  'Computer Teacher': ['computer', 'computer trainer', 'computer class'],
  'Computer Repair': ['computer', 'pc repair', 'laptop repair'],
  'IT Support': ['computer', 'technical support', 'helpdesk'],
  Electrician: ['electrical', 'wiring', 'electric'],
  'First Aid': ['emergency', 'first aid training'],
  'First Aid Volunteer': ['first aid', 'emergency volunteer'],
  'Blood Donation Volunteer': ['blood donor', 'blood donation'],
};

const featuredSkills = new Set([
  'Doctor', 'General Physician', 'Dentist', 'Maths Tutor', 'English Tutor',
  'Electrician', 'Plumber', 'Computer Repair', 'Computer Teacher', 'Coding Mentor',
  'Lawyer', 'Physiotherapist', 'IT Support', 'First Aid',
]);
const popularSkills = new Set([
  'Doctor', 'Dentist', 'Maths Tutor', 'English Tutor', 'Electrician', 'Plumber',
  'Carpenter', 'AC Technician', 'Computer Repair', 'Mobile Repair',
  'Graphic Designer', 'Fitness Trainer', 'Tailor', 'Cook',
]);

export function slugifySkill(value) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const skillCategorySeeds = categories.map(({ skills, ...category }) => category);

export const skillSeeds = categories.flatMap(category => category.skills.map(name => ({
  name,
  slug: slugifySkill(name),
  categorySlug: category.slug,
  description: `${name} support and practical guidance from people in your community.`,
  keywords: [...new Set([name.toLowerCase(), ...(keywordAliases[name] || [])])],
  icon: category.icon,
  featured: featuredSkills.has(name),
  popular: popularSkills.has(name),
  seeded: true,
})));
