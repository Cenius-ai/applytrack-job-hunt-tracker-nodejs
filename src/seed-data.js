'use strict';

const { isoOffset } = require('./format');

/**
 * Demo content for a fresh database: 5 employers, 12 applications spread over
 * all five stages (4 with interviews scheduled) and 6 contacts across 4
 * companies. Dates are relative to the day of seeding so the board always looks
 * current.
 */
function buildSeedData() {
  const day = isoOffset;

  const companies = ['Northwind Labs', 'Aurora Systems', 'Bright Harbor', 'Kestrel Analytics', 'Meridian Health'];

  const applications = [
    {
      company: 'Northwind Labs',
      role: 'Senior Backend Engineer',
      location: 'Remote (EU)',
      jobUrl: 'https://northwindlabs.example/careers/senior-backend-engineer',
      appliedDate: day(-2),
      stage: 'applied',
    },
    {
      company: 'Northwind Labs',
      role: 'Platform Engineer',
      location: 'Berlin, DE · Hybrid',
      jobUrl: 'https://northwindlabs.example/careers/platform-engineer',
      appliedDate: day(-9),
      stage: 'screening',
      respondedAt: day(-6),
    },
    {
      company: 'Northwind Labs',
      role: 'Staff Engineer, Payments',
      location: 'Remote (EU)',
      jobUrl: 'https://northwindlabs.example/careers/staff-engineer-payments',
      appliedDate: day(-18),
      stage: 'interview',
      respondedAt: day(-15),
      interviewDate: day(3),
      interviewKind: 'technical',
    },
    {
      company: 'Aurora Systems',
      role: 'Node.js Engineer',
      location: 'Lisbon, PT · Onsite',
      jobUrl: 'https://aurorasystems.example/jobs/nodejs-engineer',
      appliedDate: day(-21),
      stage: 'interview',
      respondedAt: day(-17),
      interviewDate: day(5),
      interviewKind: 'onsite',
    },
    {
      company: 'Aurora Systems',
      role: 'Full-stack Developer',
      location: 'Remote (Global)',
      jobUrl: 'https://aurorasystems.example/jobs/full-stack-developer',
      appliedDate: day(-30),
      stage: 'offer',
      respondedAt: day(-26),
      interviewDate: day(-4),
      interviewKind: 'final',
    },
    {
      company: 'Bright Harbor',
      role: 'API Engineer',
      location: 'Manchester, UK · Hybrid',
      jobUrl: 'https://brightharbor.example/careers/api-engineer',
      appliedDate: day(-1),
      stage: 'applied',
    },
    {
      company: 'Bright Harbor',
      role: 'Integration Engineer',
      location: 'Remote (UK)',
      jobUrl: 'https://brightharbor.example/careers/integration-engineer',
      appliedDate: day(-11),
      stage: 'screening',
      respondedAt: day(-8),
    },
    {
      company: 'Bright Harbor',
      role: 'Backend Developer (Go)',
      location: 'Manchester, UK · Onsite',
      jobUrl: 'https://brightharbor.example/careers/backend-developer-go',
      appliedDate: day(-26),
      stage: 'rejected',
      respondedAt: day(-20),
    },
    {
      company: 'Kestrel Analytics',
      role: 'Data Platform Engineer',
      location: 'Remote (EU)',
      jobUrl: 'https://kestrelanalytics.example/jobs/data-platform-engineer',
      appliedDate: day(-34),
      stage: 'offer',
      respondedAt: day(-29),
      interviewDate: day(-6),
      interviewKind: 'phone',
    },
    {
      company: 'Kestrel Analytics',
      role: 'Senior Software Engineer',
      location: 'Amsterdam, NL · Hybrid',
      jobUrl: 'https://kestrelanalytics.example/jobs/senior-software-engineer',
      appliedDate: day(-40),
      stage: 'rejected',
      respondedAt: day(-33),
    },
    {
      company: 'Meridian Health',
      role: 'Software Engineer II',
      location: 'Remote (US)',
      jobUrl: 'https://meridianhealth.example/careers/software-engineer-ii',
      appliedDate: day(-4),
      stage: 'applied',
    },
    {
      company: 'Meridian Health',
      role: 'Backend Engineer, Integrations',
      location: 'Boston, MA · Hybrid',
      jobUrl: 'https://meridianhealth.example/careers/backend-engineer-integrations',
      appliedDate: day(-6),
      stage: 'applied',
    },
  ];

  const contacts = [
    {
      company: 'Northwind Labs',
      name: 'Dana Ruiz',
      role: 'Technical Recruiter',
      email: 'dana.ruiz@northwindlabs.example',
      linkedinUrl: 'https://www.linkedin.com/in/dana-ruiz',
    },
    {
      company: 'Northwind Labs',
      name: 'Marek Nowak',
      role: 'Engineering Manager, Payments',
      email: 'marek.nowak@northwindlabs.example',
      linkedinUrl: 'https://www.linkedin.com/in/marek-nowak',
    },
    {
      company: 'Aurora Systems',
      name: 'Priya Raman',
      role: 'Talent Partner',
      email: 'priya.raman@aurorasystems.example',
      linkedinUrl: 'https://www.linkedin.com/in/priya-raman',
    },
    {
      company: 'Aurora Systems',
      name: 'Tomas Lindqvist',
      role: 'Staff Engineer',
      email: 'tomas.lindqvist@aurorasystems.example',
      linkedinUrl: '',
    },
    {
      company: 'Kestrel Analytics',
      name: 'Yuki Tanaka',
      role: 'Head of Data',
      email: 'yuki.tanaka@kestrelanalytics.example',
      linkedinUrl: 'https://www.linkedin.com/in/yuki-tanaka',
    },
    {
      company: 'Bright Harbor',
      name: 'Ellis Byrne',
      role: 'Hiring Manager, Platform',
      email: 'ellis.byrne@brightharbor.example',
      linkedinUrl: '',
    },
  ];

  return { companies, applications, contacts };
}

module.exports = { buildSeedData };
