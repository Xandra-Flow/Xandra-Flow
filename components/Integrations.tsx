
import React from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from './ui/Card';
import { Zap, GitBranch, MessageCircle, Calendar } from 'lucide-react';

const integrationsList = [
    { name: 'Salesforce', category: 'CRM', description: 'Sync prospects, deals, and activities with your Salesforce instance.', icon: GitBranch, logo: '/salesforce-logo.svg' },
    { name: 'Slack', category: 'Communication', description: 'Get real-time notifications for important events in your Slack workspace.', icon: MessageCircle, logo: '/slack-logo.svg' },
    { name: 'Google Calendar', category: 'Productivity', description: 'Sync your meetings and schedule tasks directly to your Google Calendar.', icon: Calendar, logo: '/gcal-logo.svg' },
    { name: 'Zapier', category: 'Automation', description: 'Connect Xandra Flow CRM to thousands of other apps with Zapier.', icon: Zap, logo: '/zapier-logo.svg' },
];

const ToggleSwitch: React.FC<{ checked: boolean, onChange: (checked: boolean) => void }> = ({ checked, onChange }) => {
    return (
        <button
            type="button"
            className={`${checked ? 'bg-blue-600' : 'bg-gray-200 dark:bg-slate-700'} relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2`}
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
        >
            <span className="sr-only">Use setting</span>
            <span
                aria-hidden="true"
                className={`${checked ? 'translate-x-5' : 'translate-x-0'} pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}
            />
        </button>
    );
};

const Integrations: React.FC<{
    connectedIntegrations: Set<string>;
    onToggleIntegration: (name: string, isConnected: boolean) => void;
}> = ({ connectedIntegrations, onToggleIntegration }) => {
    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100">Integrations</h1>
                <p className="mt-1 text-gray-600 dark:text-slate-400">Connect Xandra Flow CRM to your favorite tools to streamline your workflow.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {integrationsList.map(integration => {
                    const isConnected = connectedIntegrations.has(integration.name.toLowerCase());
                    const Icon = integration.icon;
                    return (
                        <Card key={integration.name}>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-slate-100 dark:bg-slate-800/50 rounded-lg">
                                            <Icon className="h-6 w-6 text-blue-600"/>
                                        </div>
                                        <div>
                                            <CardTitle>{integration.name}</CardTitle>
                                            <p className="text-sm text-slate-500">{integration.category}</p>
                                        </div>
                                    </div>
                                    <ToggleSwitch checked={isConnected} onChange={(checked) => onToggleIntegration(integration.name, checked)} />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <CardDescription>{integration.description}</CardDescription>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
};

export default Integrations;
