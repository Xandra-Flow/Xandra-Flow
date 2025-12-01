

import type { Prospect } from '../types';

export const initialProspects: Prospect[] = [
  { id: '1', name: 'Liam Johnson', avatarColor: '#3b82f6', initials: 'LJ', company: 'InnovateCorp', email: 'liam.j@innovate.com', phone: '123-456-7890', title: 'VP of Engineering', status: 'Engaged', lastContact: '2 hours ago', lastContactDate: new Date(Date.now() - 2 * 60 * 60 * 1000), tags: ['High-Priority', 'Q3-Target'], dealIds: ['deal1'], isEnriched: true, confidenceScore: 'High', source: 'Apollo.io', decisionAuthorityScore: 9, companyDetails: { industry: 'SaaS', revenue: '$50M', employeeCount: '250', description: 'InnovateCorp is a leading provider of cloud-based enterprise solutions, specializing in data analytics and business intelligence.' }, contactHistory: [
    { date: 'July 25, 2024', type: 'Email', outcome: 'Opened, no reply.', aiInsight: 'Lack of reply after opening could signal hesitation or a busy schedule. A follow-up call might be more effective.' },
    { date: 'July 22, 2024', type: 'Call', outcome: 'Left voicemail regarding proposal.', aiInsight: 'Voicemails have a low response rate. An email with a clear CTA is a better next step.' },
    { date: 'July 15, 2024', type: 'Meeting', outcome: 'Initial discovery call, positive feedback.', aiInsight: 'Positive feedback on pricing indicates this is a key value driver for them. Mention it in follow-ups.' },
  ], notes: [{
      id: 'note-1',
      content: 'Met at the SaaS conference in Vegas. Follow up regarding their scaling challenges with data processing. Mentioned they are looking for a new solution in Q4.',
      createdAt: '2024-07-15T14:00:00Z',
      authorId: 'user1',
      authorName: 'John Doe'
    }],
    aiAnalysis: {
        communicationStyle: "Direct and data-driven. Prefers quantitative results over qualitative statements.",
        motivations: ["Efficiency gains", "Scalability", "Reducing technical debt"],
        painPoints: ["Current data processing is slow", "High infrastructure costs", "Difficulty integrating new tools"]
    },
    recentNews: ["InnovateCorp announced record Q2 earnings, beating analyst expectations.", "They recently acquired a smaller competitor, DataStream Solutions."]
  },
  { id: '2', name: 'Olivia Smith', avatarColor: '#10b981', initials: 'OS', company: 'DataWave', email: 'olivia.s@datawave.io', phone: '234-567-8901', title: 'Marketing Director', status: 'Contacted', lastContact: '1 day ago', lastContactDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), tags: ['Follow-Up'], isEnriched: false, confidenceScore: 'Medium', source: 'Lusha' },
  { id: '3', name: 'Noah Brown', avatarColor: '#f59e0b', initials: 'NB', company: 'QuantumLeap', email: 'noah.b@quantum.tech', title: 'Lead Developer', status: 'New', lastContact: '3 days ago', lastContactDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), tags: [], isEnriched: false, confidenceScore: 'Low', source: 'Hunter.io' },
  { id: '4', name: 'Emma Davis', avatarColor: '#6366f1', initials: 'ED', company: 'Synergy Inc.', email: 'emma.d@synergy.com', phone: '456-789-0123', title: 'Sales Manager', status: 'Meeting', lastContact: 'Yesterday', lastContactDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), tags: ['Demo-Scheduled'], isEnriched: true, confidenceScore: 'High', source: 'Manual', decisionAuthorityScore: 7, companyDetails: { industry: 'Consulting', revenue: '$20M', employeeCount: '100' }, contactHistory: [
     { date: 'July 24, 2024', type: 'Meeting', outcome: 'Product demo scheduled for next week.', aiInsight: 'Securing a demo is a strong buying signal. Prepare a customized presentation focusing on her team\'s specific needs.' },
     { date: 'July 20, 2024', type: 'Email', outcome: 'Confirmed interest in a demo.', aiInsight: 'Quick confirmation suggests a high level of interest and an active need for a solution.' },
  ]},
  { id: '5', name: 'James Wilson', avatarColor: '#ec4899', initials: 'JW', company: 'Apex Solutions', email: 'james.w@apex.net', title: 'CEO', status: 'Closed', lastContact: '1 week ago', lastContactDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), tags: ['Won'], isEnriched: false, confidenceScore: 'Medium', source: 'Lusha' },
  { id: '6', name: 'Sophia Miller', avatarColor: '#8b5cf6', initials: 'SM', company: 'Visionary AI', email: 'sophia.m@visionary.ai', phone: '678-901-2345', title: 'CTO', status: 'Contacted', lastContact: '4 days ago', lastContactDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), tags: ['Tech'], isEnriched: false, confidenceScore: 'Low', source: 'Apollo.io' },
];