import React from 'react';
import type { Prospect, Deal } from '../types';
import { Card, CardHeader, CardTitle, CardContent } from './ui/Card';
import { CheckCircle, Users, Target, DollarSign, Lightbulb, AlertTriangle, TrendingUp, List } from 'lucide-react';
import Skeleton from './ui/Skeleton';
import { generateDashboardBriefing } from '../services/aiService';

const AIDailyBriefing: React.FC<{
    prospects: Prospect[];
    deals: Deal[];
}> = ({ prospects, deals }) => {
    const [insights, setInsights] = React.useState<string[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    React.useEffect(() => {
        const fetchBriefing = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const safeProspects = Array.isArray(prospects) ? prospects : [];
                const safeDeals = Array.isArray(deals) ? deals : [];
                const { insights: fetchedInsights } = await generateDashboardBriefing(safeProspects, safeDeals);
                setInsights(fetchedInsights);
            } catch (err) {
                console.error("Failed to fetch AI briefing:", err);
                let errorMessage = "Could not load AI briefing.";
                const errString = String(err);
                if (errString.includes('429') || (err instanceof Error && err.message.includes('429'))) {
                    errorMessage = "AI briefing is temporarily unavailable due to high demand. Please try again later.";
                }
                setError(errorMessage);
            } finally {
                setIsLoading(false);
            }
        };

        fetchBriefing();
    }, [prospects, deals]);

    return (
        <Card className="mb-8 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border-blue-200 dark:border-blue-900/30 col-span-1 md:col-span-2">
            <CardContent className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-3 flex items-center">
                    <Lightbulb className="h-5 w-5 mr-2 text-yellow-500" />
                    AI Daily Briefing
                </h3>
                {isLoading ? (
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-5/6" />
                        <Skeleton className="h-4 w-3/4" />
                    </div>
                ) : error ? (
                    <div className="flex items-center text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-5 w-5 mr-2" />
                        <p>{error}</p>
                    </div>
                ) : (
                    <ul className="space-y-2 list-disc list-inside text-sm text-gray-700 dark:text-slate-300">
                        {insights.map((insight, index) => (
                            <li key={index}>{insight}</li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
};

const MetricCard = ({ title, value, icon: Icon, bgColor }: { title: string, value: string | number, icon: React.ElementType, bgColor: string }) => (
    <Card>
        <CardContent className="p-6 flex items-center justify-between">
            <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{value}</p>
            </div>
            <div className={`p-3 rounded-full ${bgColor}`}>
                <Icon className="h-6 w-6 text-white" />
            </div>
        </CardContent>
    </Card>
);

const Dashboard: React.FC<{
    prospects: Prospect[];
    deals: Deal[];
}> = ({ prospects, deals }) => {

    const safeProspects = Array.isArray(prospects) ? prospects : [];
    const safeDeals = Array.isArray(deals) ? deals : [];

    const newProspectsCount = safeProspects.filter(p => p && p.status === 'New').length;
    
    const activeDeals = safeDeals.filter(d => d && (d.status === 'Negotiating' || d.status === 'Proposal'));
    
    const totalPipelineValue = activeDeals.reduce((sum, deal) => {
        if (!deal) return sum;
        const dealValue = Array.isArray(deal.lineItems)
            ? deal.lineItems.reduce((s, li) => s + (li?.basePrice || 0), 0)
            : 0;
        return sum + dealValue;
    }, 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 });
    
    const meetingsToday = safeProspects.filter(p => p && p.status === 'Meeting').length;
    
    const tasks = [
        "Follow up with Liam Johnson on Q3 proposal",
        "Prepare demo for Emma Davis @ Synergy Inc.",
        "Send welcome kit to James Wilson @ Apex Solutions",
        "Call Olivia Smith to discuss marketing pain points"
    ];

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100 mb-8">Dashboard</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <AIDailyBriefing prospects={safeProspects} deals={safeDeals} />
                <MetricCard title="New Prospects" value={newProspectsCount} icon={Users} bgColor="bg-blue-500" />
                <MetricCard title="Meetings Scheduled" value={meetingsToday} icon={Target} bgColor="bg-purple-500" />
                <MetricCard title="Active Deals" value={activeDeals.length} icon={TrendingUp} bgColor="bg-green-500" />
                <MetricCard title="Pipeline Value" value={totalPipelineValue} icon={DollarSign} bgColor="bg-yellow-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center">
                            <List className="h-5 w-5 mr-2 text-slate-500"/>
                            Today's Tasks
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-4">
                            {tasks.map((task, index) => (
                                <li key={index} className="flex items-center">
                                    <CheckCircle className="h-5 w-5 mr-3 text-green-500" />
                                    <span className="text-sm text-slate-700 dark:text-slate-300">{task}</span>
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Recent Activity</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-4">
                            <li className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full flex-shrink-0 bg-blue-500 text-white flex items-center justify-center font-bold">LJ</div>
                                <p className="text-sm">
                                    <span className="font-semibold">Liam Johnson</span> opened your email "Re: Q3 Proposal".
                                    <span className="block text-xs text-slate-500">2 hours ago</span>
                                </p>
                            </li>
                            <li className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full flex-shrink-0 bg-pink-500 text-white flex items-center justify-center font-bold">JW</div>
                                <p className="text-sm">
                                    Deal with <span className="font-semibold">James Wilson</span> moved to 'Closed-Won'.
                                    <span className="block text-xs text-slate-500">1 day ago</span>
                                </p>
                            </li>
                             <li className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full flex-shrink-0 bg-indigo-500 text-white flex items-center justify-center font-bold">ED</div>
                                <p className="text-sm">
                                    Meeting confirmed with <span className="font-semibold">Emma Davis</span>.
                                    <span className="block text-xs text-slate-500">3 days ago</span>
                                </p>
                            </li>
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default Dashboard;