import type { Workflow } from '../types';

export const initialWorkflows: Workflow[] = [
  {
    id: 'wf1',
    name: 'New Lead Engagement Sequence',
    trigger: { type: 'statusChange', status: 'New' },
    steps: [
      {
        id: 'wfs1',
        type: 'action',
        action: { 
          type: 'sendAIEmail', 
          tone: 'Friendly',
          purpose: 'Introduce our AI-powered CRM and ask for a 15-minute discovery call to explore their needs.',
          keyPoints: 'Mention real-time insights and automated outreach as key benefits.'
        }
      },
      { id: 'wfs2', type: 'action', action: { type: 'wait', days: 3 } },
      {
        id: 'wfs_cond1',
        type: 'condition',
        condition: {
            description: 'If prospect opened the first email'
        },
        ifPath: [
            {
                id: 'wfs_if1',
                type: 'action',
                action: { type: 'createTask', taskDescription: 'Call {{first_name}} - they are engaged and opened the initial email.' }
            }
        ],
        elsePath: [
            {
                id: 'wfs_else1',
                type: 'action',
                action: { type: 'sendTemplate', templateId: 't2' } // Send follow-up
            },
            { id: 'wfs_else2', type: 'action', action: { type: 'wait', days: 5 } },
            {
                id: 'wfs_else3',
                type: 'action',
                action: { type: 'createTask', taskDescription: 'Final check-in with {{first_name}}. Consider moving to a long-term nurture sequence.' }
            }
        ]
      }
    ],
  },
  {
    id: 'wf2',
    name: 'Post-Meeting Follow-up',
    trigger: { type: 'statusChange', status: 'Meeting' },
    steps: [
      { id: 'wfs6', type: 'action', action: { type: 'sendTemplate', templateId: 't3' } },
      { id: 'wfs7', type: 'action', action: { type: 'wait', days: 5 } },
      { id: 'wfs8', type: 'action', action: { type: 'createTask', taskDescription: 'Call {{first_name}} to discuss proposal' } },
    ],
  },
  {
    id: 'wf3',
    name: 'Initial Contact Automation',
    trigger: { type: 'statusChange', status: 'Contacted' },
    steps: [
      { id: 'wfs9', type: 'action', action: { type: 'sendTemplate', templateId: 't1' } }
    ],
  },
];
