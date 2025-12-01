import React from 'react';
import { Download, Bot, Beaker, Wand2, Rocket, BarChart2 } from 'lucide-react';
import { Card, CardContent } from './ui/Card';

const workflowSteps = [
  { icon: Download, title: 'Prospect Import', description: 'Begin by importing a list of prospects or selecting them from your existing database.' },
  { icon: Bot, title: 'AI Enrichment', description: 'The system automatically enriches each prospect with real-time data and insights.' },
  { icon: Beaker, title: 'Sequence Building', description: 'Design a multi-channel outreach sequence with emails, calls, and tasks.' },
  { icon: Wand2, title: 'Content Generation', description: 'AI personalizes your templates for each prospect using enriched data points.' },
  { icon: Rocket, title: 'Campaign Execution', description: 'The automated sequence begins, delivering personalized messages at the right time.' },
  { icon: BarChart2, title: 'Analytics & Reporting', description: 'Track opens, clicks, replies, and conversions to optimize your campaigns.' },
];

const CampaignWorkflow: React.FC = () => {
  return (
    <Card className="mb-8">
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-4">The AI Personalization Workflow</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-center">
          {workflowSteps.map((step, index) => (
            <div key={step.title} className="flex flex-col items-center p-2">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 mb-3">
                <step.icon className="h-6 w-6 text-blue-600" />
              </div>
              <h4 className="text-sm font-semibold">{step.title}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{step.description}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default CampaignWorkflow;
