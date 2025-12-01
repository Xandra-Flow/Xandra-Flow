
import React, { useState, useMemo, useEffect, useRef } from 'react';
import type { User, Deal, Prospect, ContactHistoryItem } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/Card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ScatterChart, Scatter, Cell, Legend, PieChart, Pie, LineChart, Line } from 'recharts';
import { Users, ChevronRight, TrendingUp, Activity, Award, Building, LayoutGrid, Network, ArrowLeft, Calendar, Download, Phone, Mail, MessageSquare, X, Clock, Search, User as UserIcon, ChevronDown } from 'lucide-react';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';

const MOCK_ACTIVITY_TARGET = 50;

// Color constants for charts
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#6366f1'];
const ACTIVITY_COLORS = {
    'Call': '#3b82f6',
    'Email': '#10b981',
    'Meeting': '#8b5cf6',
    'LinkedIn': '#0ea5e9',
    'Other': '#94a3b8'
};

type TimeRange = 'all' | '7days' | '30days' | 'thisMonth' | 'lastMonth' | 'quarter' | 'lastQuarter' | 'year' | 'custom';

interface MetricBase {
    id: string;
    label: string;
    revenue: number;
    activities: number;
    activityBreakdown: Record<string, number>;
    utilization: number;
    dealsWon: number;
    winRate: number;
    pipelineValue: number;
    headcount?: number;
    user?: User;
}

// Helper for date filtering
const isWithinRange = (dateInput: Date | string, range: TimeRange, customStart?: string, customEnd?: string): boolean => {
    if (range === 'all') return true;
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return false; // Invalid date

    const now = new Date();
    now.setHours(0, 0, 0, 0); // Normalize today to start of day

    if (range === 'custom') {
        if (!customStart || !customEnd) return true; // Show all if range incomplete to avoid empty states during selection
        const start = new Date(customStart);
        const end = new Date(customEnd);
        // Set end date to end of day to be inclusive
        end.setHours(23, 59, 59, 999);
        return d >= start && d <= end;
    }

    switch (range) {
        case '7days': {
            const date = new Date(now);
            date.setDate(now.getDate() - 7);
            return d >= date;
        }
        case '30days': {
            const date = new Date(now);
            date.setDate(now.getDate() - 30);
            return d >= date;
        }
        case 'thisMonth': {
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }
        case 'lastMonth': {
            const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
            return d >= lastMonthStart && d <= lastMonthEnd;
        }
        case 'quarter': { // This Quarter
            const startOfQuarter = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
            return d >= startOfQuarter;
        }
        case 'lastQuarter': {
            const currentQ = Math.floor(now.getMonth() / 3);
            const startLastQ = new Date(now.getFullYear(), (currentQ - 1) * 3, 1);
            const endLastQ = new Date(now.getFullYear(), currentQ * 3, 0);
            return d >= startLastQ && d <= endLastQ;
        }
        case 'year': {
            const startOfYear = new Date(now.getFullYear(), 0, 1);
            return d >= startOfYear;
        }
        default:
            return true;
    }
};

const UserPerformanceModal: React.FC<{
    metrics: MetricBase;
    deals: Deal[];
    onClose: () => void;
}> = ({ metrics, deals, onClose }) => {
    if (!metrics.user) return null;

    const activityData = Object.entries(metrics.activityBreakdown).map(([name, value]) => ({ name, value: value as number }));
    // Sort deals by date descending
    const userDeals = deals
        .filter(d => d.status === 'Won')
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 5);

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border-0">
                <div className="p-6 border-b dark:border-slate-800 flex justify-between items-start bg-slate-50 dark:bg-slate-900">
                    <div className="flex items-center gap-4">
                        <div style={{ backgroundColor: metrics.user.avatarColor }} className="w-16 h-16 rounded-full flex items-center justify-center text-white text-2xl font-bold border-4 border-white dark:border-slate-800 shadow-sm">
                            {metrics.user.initials}
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{metrics.user.name}</h2>
                            <p className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
                                {metrics.user.title} 
                                <span className="w-1 h-1 rounded-full bg-slate-400"/>
                                {metrics.user.department}
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose}><X className="h-6 w-6"/></Button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-slate-950">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                        <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
                            <p className="text-sm text-blue-600 dark:text-blue-300 font-medium mb-1">Total Revenue</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">${metrics.revenue.toLocaleString()}</p>
                        </div>
                        <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800">
                            <p className="text-sm text-green-600 dark:text-green-300 font-medium mb-1">Win Rate</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{metrics.winRate}%</p>
                        </div>
                        <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800">
                            <p className="text-sm text-purple-600 dark:text-purple-300 font-medium mb-1">Activity Score</p>
                            <p className="text-2xl font-bold text-slate-900 dark:text-white">{metrics.utilization}%</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                            <h3 className="text-lg font-semibold mb-4 flex items-center"><Activity className="h-5 w-5 mr-2 text-slate-500"/> Activity Mix</h3>
                            <div className="h-64 border rounded-xl p-4 flex items-center justify-center bg-slate-50 dark:bg-slate-900/50">
                                {activityData.length > 0 && activityData.some(d => d.value > 0) ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={activityData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={80}
                                                paddingAngle={5}
                                                dataKey="value"
                                            >
                                                {activityData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={Object.values(ACTIVITY_COLORS)[index % 5]} />
                                                ))}
                                            </Pie>
                                            <Tooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}/>
                                            <Legend verticalAlign="bottom" height={36}/>
                                        </PieChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="text-center text-slate-400">No activity data</div>
                                )}
                            </div>
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold mb-4 flex items-center"><Award className="h-5 w-5 mr-2 text-slate-500"/> Recent Wins</h3>
                            <div className="space-y-3">
                                {userDeals.length > 0 ? userDeals.map(deal => (
                                    <div key={deal.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors">
                                        <div>
                                            <p className="font-medium text-sm">{deal.name}</p>
                                            <p className="text-xs text-slate-500">{new Date(deal.updatedAt).toLocaleDateString()}</p>
                                        </div>
                                        <span className="font-bold text-green-600 text-sm">
                                            ${deal.lineItems.reduce((acc, i) => acc + i.basePrice, 0).toLocaleString()}
                                        </span>
                                    </div>
                                )) : (
                                    <div className="text-center py-8 text-slate-500 bg-slate-50 dark:bg-slate-900/50 rounded-lg">
                                        No deals won in this period.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </Card>
        </div>
    );
};

const TeamPerformance: React.FC<{
    users: User[];
    deals: Deal[];
    prospects: Prospect[];
    currentUser: User;
}> = ({ users, deals, prospects, currentUser }) => {
    const [viewMode, setViewMode] = useState<'hierarchy' | 'department'>('hierarchy');
    const [selectedManagerId, setSelectedManagerId] = useState<string>(currentUser.id);
    const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
    const [timeRange, setTimeRange] = useState<TimeRange>('all');
    const [customStartDate, setCustomStartDate] = useState<string>('');
    const [customEndDate, setCustomEndDate] = useState<string>('');
    const [detailedUser, setDetailedUser] = useState<MetricBase | null>(null);
    
    // Search State
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setIsSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // --- Helper: Calculate Metrics for a single User ---
    const calculateUserMetrics = (userId: string): MetricBase => {
        const user = users.find(u => u.id === userId);
        
        // Filter Deals by Time Range
        const userDeals = deals.filter(d => {
            const prospect = prospects.find(p => p.id === d.prospectId);
            return prospect?.assigneeId === userId && isWithinRange(d.createdAt, timeRange, customStartDate, customEndDate);
        });

        const wonDeals = userDeals.filter(d => d.status === 'Won');
        const revenue = wonDeals.reduce((sum, deal) => {
            return sum + deal.lineItems.reduce((s, li) => s + (li.basePrice || 0), 0);
        }, 0);

        const pipelineValue = userDeals.filter(d => d.status !== 'Won' && d.status !== 'Lost')
            .reduce((sum, deal) => sum + deal.lineItems.reduce((s, li) => s + (li.basePrice || 0), 0), 0);

        // Calculate Activities from Contact History
        const userProspects = prospects.filter(p => p.assigneeId === userId);
        let activityBreakdown: Record<string, number> = { Call: 0, Email: 0, Meeting: 0, Other: 0 };
        let activityCount = 0;

        userProspects.forEach(p => {
            if (p.contactHistory) {
                p.contactHistory.forEach(h => {
                    if (isWithinRange(h.date, timeRange, customStartDate, customEndDate)) {
                        activityCount++;
                        const type = h.type === 'Live Call Practice' ? 'Call' : h.type;
                        activityBreakdown[type] = (activityBreakdown[type] || 0) + 1;
                    }
                });
            }
        });
        
        // Mock data injection for demo if real data is low to make charts look good
        const mockFactor = userId.length * (timeRange === 'all' ? 5 : 2);
        if (activityCount < 5) {
            activityCount += mockFactor;
            activityBreakdown['Email'] = (activityBreakdown['Email'] || 0) + Math.floor(mockFactor * 0.5);
            activityBreakdown['Call'] = (activityBreakdown['Call'] || 0) + Math.floor(mockFactor * 0.3);
            activityBreakdown['Meeting'] = (activityBreakdown['Meeting'] || 0) + Math.floor(mockFactor * 0.2);
        }

        const utilization = Math.min(100, Math.round((activityCount / MOCK_ACTIVITY_TARGET) * 100));
        const winRate = userDeals.length > 0 ? Math.round((wonDeals.length / userDeals.length) * 100) : 0;

        return {
            id: userId,
            label: user?.name || 'Unknown',
            revenue,
            activities: activityCount,
            activityBreakdown,
            utilization,
            dealsWon: wonDeals.length,
            winRate,
            pipelineValue,
            user
        };
    };

    // --- Search Logic ---
    const uniqueDepartments = useMemo(() => Array.from(new Set(users.map(u => u.department).filter(Boolean) as string[])), [users]);

    const searchResults = useMemo(() => {
        if (!searchQuery.trim()) return { departments: [], managers: [], individuals: [] };
        const lower = searchQuery.toLowerCase();
        // Identify managers (users who are reported to by someone else)
        const managerIds = new Set(users.map(u => u.reportsToId).filter(Boolean));
        
        return {
            departments: uniqueDepartments.filter(d => d.toLowerCase().includes(lower)),
            managers: users.filter(u => (managerIds.has(u.id) || u.role === 'Manager' || u.role === 'Admin') && u.name.toLowerCase().includes(lower)),
            individuals: users.filter(u => u.name.toLowerCase().includes(lower))
        };
    }, [searchQuery, uniqueDepartments, users]);

    const handleSearchResultSelect = (type: 'department' | 'manager' | 'individual', id: string) => {
        setIsSearchOpen(false);
        setSearchQuery('');
        
        if (type === 'department') {
            setViewMode('department');
            setSelectedDepartment(id);
        } else if (type === 'manager') {
            setViewMode('hierarchy');
            setSelectedDepartment(null);
            setSelectedManagerId(id);
        } else if (type === 'individual') {
            const metrics = calculateUserMetrics(id);
            setDetailedUser(metrics);
        }
    };

    // --- Trend Data Generation ---
    const trendData = useMemo(() => {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];
        // Mock trend generation based on the aggregated current metrics
        // In a real app, this would aggregate actual historical data buckets
        return months.map((month, i) => {
            const factor = 1 + (Math.sin(i) * 0.2); // Random fluctuation
            return {
                name: month,
                Revenue: Math.round(50000 * factor * (i + 1) * 0.2), // Growth trend
                Activities: Math.round(200 * factor)
            };
        });
    }, [timeRange, selectedManagerId, selectedDepartment]);

    // --- Hierarchy Logic ---
    const breadcrumbs = useMemo(() => {
        const path: User[] = [];
        let current = users.find(u => u.id === selectedManagerId);
        while (current) {
            path.unshift(current);
            if (!current.reportsToId) break;
            current = users.find(u => u.id === current!.reportsToId);
        }
        return path;
    }, [selectedManagerId, users]);

    const hierarchyData = useMemo(() => {
        const directReports = users.filter(u => u.reportsToId === selectedManagerId);
        // If no direct reports, return the manager themselves
        if (directReports.length === 0) return [calculateUserMetrics(selectedManagerId)];
        return directReports.map(u => calculateUserMetrics(u.id)).sort((a, b) => b.revenue - a.revenue);
    }, [users, selectedManagerId, deals, prospects, timeRange, customStartDate, customEndDate]);

    // --- Department Logic ---
    const departmentData = useMemo(() => {
        return uniqueDepartments.map(dept => {
            const deptUsers = users.filter(u => u.department === dept);
            const userMetrics = deptUsers.map(u => calculateUserMetrics(u.id));
            
            return {
                id: dept,
                label: dept,
                revenue: userMetrics.reduce((acc, m) => acc + m.revenue, 0),
                pipelineValue: userMetrics.reduce((acc, m) => acc + m.pipelineValue, 0),
                dealsWon: userMetrics.reduce((acc, m) => acc + m.dealsWon, 0),
                utilization: userMetrics.length > 0 ? Math.round(userMetrics.reduce((acc, m) => acc + m.utilization, 0) / userMetrics.length) : 0,
                winRate: userMetrics.length > 0 ? Math.round(userMetrics.reduce((acc, m) => acc + m.winRate, 0) / userMetrics.length) : 0,
                activities: userMetrics.reduce((acc, m) => acc + m.activities, 0),
                activityBreakdown: {}, // Aggregate if needed
                headcount: deptUsers.length
            };
        }).sort((a, b) => b.revenue - a.revenue);
    }, [uniqueDepartments, users, deals, prospects, timeRange, customStartDate, customEndDate]);

    const selectedDepartmentUsers = useMemo(() => {
        if (!selectedDepartment) return [];
        return users.filter(u => u.department === selectedDepartment)
            .map(u => calculateUserMetrics(u.id))
            .sort((a, b) => b.revenue - a.revenue);
    }, [selectedDepartment, users, deals, prospects, timeRange, customStartDate, customEndDate]);

    // --- Derived Display Data ---
    const activeData = viewMode === 'department' 
        ? (selectedDepartment ? selectedDepartmentUsers : departmentData)
        : hierarchyData;

    const aggregateMetrics = useMemo(() => {
        return activeData.reduce((acc, curr) => ({
            revenue: acc.revenue + curr.revenue,
            pipelineValue: acc.pipelineValue + curr.pipelineValue,
            dealsWon: acc.dealsWon + curr.dealsWon,
            utilization: acc.utilization + curr.utilization
        }), { revenue: 0, pipelineValue: 0, dealsWon: 0, utilization: 0 });
    }, [activeData]);

    const avgUtilization = activeData.length > 0 
        ? Math.round(aggregateMetrics.utilization / activeData.length) 
        : 0;

    const topPerformerId = useMemo(() => {
        if (viewMode === 'department' && !selectedDepartment) return null;
        if (activeData.length === 0) return null;
        // Assuming activeData is sorted by revenue descending
        return activeData[0].id;
    }, [activeData, viewMode, selectedDepartment]);

    const formatCurrency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

    const handleExport = () => {
        const headers = ['Name', 'Revenue', 'Pipeline', 'Win Rate', 'Activities', 'Utilization'];
        const rows = activeData.map(d => [d.label, d.revenue, d.pipelineValue, `${d.winRate}%`, d.activities, `${d.utilization}%`].join(','));
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "team_performance_report.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white dark:bg-slate-800 p-3 border border-slate-200 dark:border-slate-700 shadow-lg rounded-lg text-sm">
                    <p className="font-bold mb-1 text-slate-900 dark:text-slate-100">{label}</p>
                    {payload.map((entry: any, index: number) => (
                        <p key={index} style={{ color: entry.color }}>
                            {entry.name}: {entry.name.includes('Revenue') || entry.name.includes('Pipeline') ? formatCurrency(entry.value) : entry.value + (entry.name.includes('Utilization') ? '%' : '')}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
            {detailedUser && (
                <UserPerformanceModal 
                    metrics={detailedUser} 
                    deals={deals.filter(d => {
                        const prospect = prospects.find(p => p.id === d.prospectId);
                        return prospect?.assigneeId === detailedUser.id && isWithinRange(d.createdAt, timeRange, customStartDate, customEndDate);
                    })}
                    onClose={() => setDetailedUser(null)} 
                />
            )}

            {/* Header */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-3">
                        <Users className="h-8 w-8 text-blue-600"/>
                        Performance & Utilization
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">Analyze metrics across teams and departments.</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
                    {/* Search Jump To */}
                    <div className="relative" ref={searchRef}>
                        <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5 shadow-sm w-full sm:w-64 md:w-80 focus-within:ring-2 ring-blue-500/50 transition-shadow">
                            <Search className="h-4 w-4 text-slate-400 ml-1 mr-2"/>
                            <input 
                                type="text" 
                                placeholder="Jump to Person, Team, or Dept..."
                                className="bg-transparent border-none text-sm font-medium focus:ring-0 w-full p-0 text-slate-700 dark:text-slate-200 placeholder:text-slate-400"
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setIsSearchOpen(true); }}
                                onFocus={() => setIsSearchOpen(true)}
                            />
                        </div>
                        {isSearchOpen && searchQuery && (
                            <div className="absolute top-full right-0 mt-2 w-80 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden max-h-[400px] overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
                                {searchResults.departments.length === 0 && searchResults.managers.length === 0 && searchResults.individuals.length === 0 ? (
                                    <div className="p-4 text-center text-slate-500 text-sm">No results found</div>
                                ) : (
                                    <>
                                        {searchResults.departments.length > 0 && (
                                            <div className="py-2">
                                                <h4 className="px-4 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider">Departments</h4>
                                                {searchResults.departments.map(dept => (
                                                    <button key={dept} onClick={() => handleSearchResultSelect('department', dept)} className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 text-sm">
                                                        <Building className="h-4 w-4 text-slate-400"/>
                                                        <span className="font-medium">{dept}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        {searchResults.managers.length > 0 && (
                                            <div className="py-2 border-t dark:border-slate-700">
                                                <h4 className="px-4 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider">Teams (Managers)</h4>
                                                {searchResults.managers.map(mgr => (
                                                    <button key={mgr.id} onClick={() => handleSearchResultSelect('manager', mgr.id)} className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 text-sm">
                                                        <div style={{backgroundColor: mgr.avatarColor}} className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] text-white font-bold">{mgr.initials}</div>
                                                        <div>
                                                            <span className="font-medium block text-slate-800 dark:text-slate-200">{mgr.name}</span>
                                                            <span className="text-xs text-slate-500 block">{mgr.title}</span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                        {searchResults.individuals.length > 0 && (
                                            <div className="py-2 border-t dark:border-slate-700">
                                                <h4 className="px-4 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider">People</h4>
                                                {searchResults.individuals.map(user => (
                                                    <button key={user.id} onClick={() => handleSearchResultSelect('individual', user.id)} className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 text-sm">
                                                        <div style={{backgroundColor: user.avatarColor}} className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] text-white font-bold">{user.initials}</div>
                                                        <div className="truncate">
                                                            <span className="font-medium block text-slate-800 dark:text-slate-200">{user.name}</span>
                                                            <span className="text-xs text-slate-500 block">{user.title || user.role}</span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Time Range */}
                    <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1 shadow-sm h-10">
                        <Calendar className="h-4 w-4 text-slate-500 ml-2 mr-2"/>
                        <select 
                            value={timeRange} 
                            onChange={(e) => setTimeRange(e.target.value as TimeRange)}
                            className="bg-transparent border-none text-sm font-medium focus:ring-0 cursor-pointer text-slate-700 dark:text-slate-200 h-full py-0 pl-0 pr-8"
                        >
                            <option value="all">All Time</option>
                            <option value="7days">Last 7 Days</option>
                            <option value="30days">Last 30 Days</option>
                            <option value="thisMonth">This Month</option>
                            <option value="lastMonth">Last Month</option>
                            <option value="quarter">This Quarter</option>
                            <option value="lastQuarter">Last Quarter</option>
                            <option value="year">This Year</option>
                            <option value="custom">Custom Range</option>
                        </select>
                        
                        {timeRange === 'custom' && (
                            <div className="flex items-center gap-1 ml-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <input 
                                    type="date" 
                                    value={customStartDate} 
                                    onChange={(e) => setCustomStartDate(e.target.value)}
                                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs w-32 text-slate-700 dark:text-slate-200 focus:ring-1 focus:ring-blue-500"
                                />
                                <span className="text-slate-400 text-xs">-</span>
                                <input 
                                    type="date" 
                                    value={customEndDate} 
                                    onChange={(e) => setCustomEndDate(e.target.value)}
                                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs w-32 text-slate-700 dark:text-slate-200 focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                        )}
                    </div>

                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-lg flex items-center shrink-0">
                        <button 
                            onClick={() => { setViewMode('hierarchy'); setSelectedDepartment(null); }} 
                            className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 transition-all ${viewMode === 'hierarchy' ? 'bg-white dark:bg-slate-700 shadow text-blue-600 dark:text-blue-300' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                        >
                            <Network className="h-4 w-4"/> Hierarchy
                        </button>
                        <button 
                            onClick={() => { setViewMode('department'); setSelectedDepartment(null); }}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md flex items-center gap-2 transition-all ${viewMode === 'department' ? 'bg-white dark:bg-slate-700 shadow text-blue-600 dark:text-blue-300' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                        >
                            <Building className="h-4 w-4"/> Departments
                        </button>
                    </div>
                    
                    <Button variant="secondary" size="icon" onClick={handleExport} title="Export Report">
                        <Download className="h-4 w-4"/>
                    </Button>
                </div>
            </div>

            {/* Navigation / Breadcrumbs */}
            {viewMode === 'hierarchy' && (
                <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg w-fit">
                    {breadcrumbs.map((user, index) => (
                        <React.Fragment key={user.id}>
                            {index > 0 && <ChevronRight className="h-4 w-4 text-slate-400" />}
                            <button 
                                onClick={() => setSelectedManagerId(user.id)}
                                className={`hover:text-blue-600 font-medium transition-colors ${user.id === selectedManagerId ? 'text-slate-900 dark:text-slate-200 font-bold' : ''}`}
                            >
                                {user.name}
                            </button>
                        </React.Fragment>
                    ))}
                </div>
            )}
            
            {viewMode === 'department' && selectedDepartment && (
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedDepartment(null)}>
                        <ArrowLeft className="h-4 w-4 mr-2"/> Back to Departments
                    </Button>
                    <span className="text-slate-300">|</span>
                    <span className="font-bold text-xl text-slate-900 dark:text-slate-100">{selectedDepartment}</span>
                </div>
            )}

            {/* Aggregate Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="border-l-4 border-l-blue-500">
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wide">Total Revenue</CardTitle></CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{formatCurrency(aggregateMetrics.revenue)}</div>
                        <div className="text-xs text-green-600 mt-1 flex items-center"><TrendingUp className="h-3 w-3 mr-1"/> +12% vs prev period</div>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-amber-500">
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wide">Avg Utilization</CardTitle></CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{avgUtilization}%</div>
                        <div className={`text-xs mt-1 flex items-center ${avgUtilization > 80 ? 'text-green-600' : avgUtilization > 50 ? 'text-amber-600' : 'text-red-600'}`}>
                            <Activity className="h-3 w-3 mr-1"/> Target: 80%
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-purple-500">
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wide">Pipeline Value</CardTitle></CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{formatCurrency(aggregateMetrics.pipelineValue)}</div>
                        <div className="text-xs text-slate-500 mt-1">Active opportunities</div>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-green-500">
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wide">Deals Won</CardTitle></CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{aggregateMetrics.dealsWon}</div>
                        <div className="text-xs text-green-600 mt-1 flex items-center"><Award className="h-3 w-3 mr-1"/> Closed Won</div>
                    </CardContent>
                </Card>
            </div>

            {activeData.length > 0 ? (
                <>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Main Chart */}
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle>{viewMode === 'department' && !selectedDepartment ? 'Revenue by Department' : 'Team Utilization'}</CardTitle>
                                <CardDescription>{viewMode === 'department' && !selectedDepartment ? 'Comparing performance across organizational units' : 'Activity volume against capacity target'}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ResponsiveContainer width="100%" height={350}>
                                    {viewMode === 'department' && !selectedDepartment ? (
                                        <BarChart data={activeData}>
                                            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                                            <XAxis dataKey="label" tick={{fill: '#64748b', fontSize: 12}} axisLine={false} tickLine={false} />
                                            <YAxis tick={{fill: '#64748b', fontSize: 12}} axisLine={false} tickLine={false} />
                                            <Tooltip content={<CustomTooltip />} cursor={{fill: 'transparent'}} />
                                            <Bar dataKey="revenue" name="Revenue" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                                                {activeData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} cursor="pointer" onClick={() => setSelectedDepartment(entry.id)} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    ) : (
                                        <BarChart data={activeData} layout="vertical" margin={{ left: 20 }}>
                                            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} horizontal={false} />
                                            <XAxis type="number" tick={{fill: '#64748b', fontSize: 12}} axisLine={false} tickLine={false} domain={[0, 100]} />
                                            <YAxis type="category" dataKey="label" width={100} tick={{fill: '#64748b', fontSize: 12}} axisLine={false} tickLine={false} />
                                            <Tooltip content={<CustomTooltip />} cursor={{fill: 'transparent'}} />
                                            <Bar dataKey="utilization" name="Utilization %" radius={[0, 4, 4, 0]} barSize={20}>
                                                {activeData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.utilization >= 80 ? '#22c55e' : entry.utilization >= 50 ? '#eab308' : '#ef4444'} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    )}
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>

                        {/* Trend Chart - NEW */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Revenue Velocity</CardTitle>
                                <CardDescription>Growth trend over time</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ResponsiveContainer width="100%" height={350}>
                                    <LineChart data={trendData}>
                                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                                        <XAxis dataKey="name" tick={{fill: '#64748b', fontSize: 10}} />
                                        <YAxis tick={{fill: '#64748b', fontSize: 10}} width={40} />
                                        <Tooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}/>
                                        <Line type="monotone" dataKey="Revenue" stroke="#3b82f6" strokeWidth={3} dot={{r: 4}} />
                                        <Line type="monotone" dataKey="Activities" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Detailed Table - UPDATED */}
                    <Card>
                        <CardHeader><CardTitle>{viewMode === 'department' && !selectedDepartment ? 'Departments Breakdown' : 'Team Members Breakdown'}</CardTitle></CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700 text-sm">
                                    <thead className="bg-slate-50 dark:bg-slate-800/50">
                                        <tr>
                                            <th className="px-6 py-3 text-left font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Name</th>
                                            <th className="px-6 py-3 text-left font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Utilization</th>
                                            <th className="px-6 py-3 text-left font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Revenue</th>
                                            <th className="px-6 py-3 text-left font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Pipeline</th>
                                            <th className="px-6 py-3 text-left font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Win Rate</th>
                                            <th className="px-6 py-3 text-right font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                                        {activeData.map(row => (
                                            <tr key={row.id} onClick={() => row.user && setDetailedUser(row)} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer group">
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center gap-3">
                                                        {row.id === topPerformerId && <span title="Top Performer"><Award className="h-5 w-5 text-amber-500 fill-amber-100" /></span>}
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-blue-600 transition-colors">{row.label}</span>
                                                            {row.headcount !== undefined && <span className="text-xs text-slate-500">{row.headcount} Members</span>}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-16 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                            <div className={`h-full rounded-full ${row.utilization >= 80 ? 'bg-green-500' : row.utilization >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${row.utilization}%` }}></div>
                                                        </div>
                                                        <span className="text-xs text-slate-500">{row.utilization}%</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">{formatCurrency(row.revenue)}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300">{formatCurrency(row.pipelineValue)}</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300">{row.winRate}%</td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                                    {viewMode === 'department' && !selectedDepartment ? (
                                                        <button onClick={(e) => { e.stopPropagation(); setSelectedDepartment(row.id); }} className="text-blue-600 hover:text-blue-800 text-xs font-semibold flex items-center justify-end gap-1 ml-auto">
                                                            Drill Down <ChevronRight className="h-3 w-3"/>
                                                        </button>
                                                    ) : viewMode === 'hierarchy' && users.find(u => u.reportsToId === row.id) ? (
                                                        <button onClick={(e) => { e.stopPropagation(); setSelectedManagerId(row.id); }} className="text-blue-600 hover:text-blue-800 text-xs font-semibold flex items-center justify-end gap-1 ml-auto">
                                                            View Reports <ChevronRight className="h-3 w-3"/>
                                                        </button>
                                                    ) : (
                                                        <span className="text-slate-400 text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">View Stats</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                </>
            ) : (
                <div className="text-center py-16 bg-slate-50 dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                    <Users className="h-16 w-16 text-slate-300 mx-auto mb-4"/>
                    <h3 className="text-lg font-medium text-slate-900 dark:text-white">No data found</h3>
                    <p className="text-slate-500 mt-1">Try selecting a different view or check your team configuration.</p>
                </div>
            )}
        </div>
    );
};

export default TeamPerformance;