
import type { User } from '../types';

export const initialUsers: User[] = [
  {
    id: 'user0',
    name: 'Eve Smith',
    email: 'eve.s@example.com',
    role: 'Super Admin',
    avatarColor: '#ef4444',
    initials: 'ES',
    isMentor: true,
    title: 'VP of Sales',
    department: 'Executive',
    phone: '+1 (555) 123-4567',
  },
  {
    id: 'user1',
    name: 'John Doe',
    email: 'john.doe@example.com',
    role: 'Admin',
    avatarColor: '#3b82f6',
    initials: 'JD',
    isMentor: true,
    trainingProgress: {
      'res7': 'completed'
    },
    title: 'Sales Director',
    department: 'Sales',
    reportsToId: 'user0', // Reports to Eve
    phone: '+1 (555) 234-5678',
  },
  {
    id: 'user2',
    name: 'Alice Johnson',
    email: 'alice.j@example.com',
    role: 'Manager',
    avatarColor: '#10b981',
    initials: 'AJ',
    title: 'Regional Manager',
    department: 'Sales',
    reportsToId: 'user1', // Reports to John
    phone: '+1 (555) 345-6789',
  },
  {
    id: 'user3',
    name: 'Bob Williams',
    email: 'bob.w@example.com',
    role: 'Member',
    avatarColor: '#f59e0b',
    initials: 'BW',
    isSeekingMentorship: true,
    title: 'Sales Representative',
    department: 'Sales',
    reportsToId: 'user2', // Reports to Alice
    phone: '+1 (555) 456-7890',
  },
  {
    id: 'user4',
    name: 'Sarah Connor',
    email: 'sarah.c@example.com',
    role: 'Manager',
    avatarColor: '#8b5cf6',
    initials: 'SC',
    title: 'Head of SDRs',
    department: 'Business Development',
    reportsToId: 'user1', // Reports to John
    phone: '+1 (555) 567-8901',
  },
  {
    id: 'user5',
    name: 'Mike Ross',
    email: 'mike.r@example.com',
    role: 'Member',
    avatarColor: '#ec4899',
    initials: 'MR',
    title: 'SDR',
    department: 'Business Development',
    reportsToId: 'user4', // Reports to Sarah
    phone: '+1 (555) 678-9012',
  },
  {
    id: 'user6',
    name: 'Rachel Zane',
    email: 'rachel.z@example.com',
    role: 'Member',
    avatarColor: '#14b8a6',
    initials: 'RZ',
    title: 'SDR',
    department: 'Business Development',
    reportsToId: 'user4', // Reports to Sarah
    phone: '+1 (555) 789-0123',
  },
  {
    id: 'user7',
    name: 'Harvey Specter',
    email: 'harvey.s@example.com',
    role: 'Manager',
    avatarColor: '#f97316',
    initials: 'HS',
    title: 'CS Director',
    department: 'Customer Success',
    reportsToId: 'user0', // Reports to Eve
    phone: '+1 (555) 890-1234',
  },
  {
    id: 'user8',
    name: 'Donna Paulsen',
    email: 'donna.p@example.com',
    role: 'Member',
    avatarColor: '#6366f1',
    initials: 'DP',
    title: 'CS Manager',
    department: 'Customer Success',
    reportsToId: 'user7', // Reports to Harvey
    phone: '+1 (555) 901-2345',
  }
];
