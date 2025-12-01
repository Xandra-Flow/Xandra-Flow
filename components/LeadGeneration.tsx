
import React, { useState, useMemo, useCallback } from 'react';
import type { Prospect, ResearchResult } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/Card';
import { Button } from './ui/Button';
import Skeleton from './ui/Skeleton';
import { useToasts } from '../contexts/ToastContext';
import { usePermissions } from '../contexts/PermissionContext';
import { findCompaniesAndExecutives, generateOutreachPlan } from '../services/aiService';
import { Telescope, Search, PlusCircle, Sparkles, Loader2, Link, BookOpen, Mail, MessageSquare, Globe, Briefcase, Building, Users, Hash, ArrowUpDown, ChevronDown, ChevronRight, Copy, Check, Download, ExternalLink } from 'lucide-react';
import { Badge } from './ui/Badge';

const CopyButton: React.FC<{ textToCopy: string }> = ({ textToCopy }) => {
    const [isCopied, setIsCopied] = useState(false);
    const { addToast } = useToasts();
    const handleCopy = () => {
        if (!textToCopy) return;
        navigator.clipboard.writeText(textToCopy).then(() => {
            setIsCopied(true);
            addToast('Copied to clipboard!', 'success');
            setTimeout(() => setIsCopied(false), 2000);
        });
    };
    return (
        <Button variant="ghost" size="sm" onClick={handleCopy} className="absolute top-2 right-2 h-7 px-2">
            {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
        </Button>
    );
};

const OutreachPlanPanel: React.FC<{
    result: ResearchResult;
    onGenerate: (result: ResearchResult) => void;
}> = ({ result, onGenerate }) => {
    return (
        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 space-y-6">
            {!result.isOutreachGenerated && !result.isGeneratingOutreach && (
                <div className="text-center">
                    <Button onClick={() => onGenerate(result)}>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Generate Outreach Plan
                    </Button>
                </div>
            )}
            {result.isGeneratingOutreach && (
                 <div className="text-center flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 mr-3 animate-spin text-blue-500" />
                    <p className="font-semibold">AI is analyzing and crafting your outreach plan...</p>
                </div>
            )}
            {result.isOutreachGenerated && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <h4 className="font-bold flex items-center"><BookOpen className="h-5 w-5 mr-2 text-blue-500"/>Company Analysis & Talking Points</h4>
                        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                           {(result.talkingPoints || []).map((point, i) => <li key={i}>{point}</li>)}
                        </ul>
                        <h4 className="font-bold flex items-center"><PlusCircle className="h-5 w-5 mr-2 text-green-500"/>Recommended Products</h4>
                        <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                           {(result.recommendedProducts || []).map((prod, i) => <li key={i}>{prod}</li>)}
                        </ul>
                    </div>
                    <div className="space-y-4">
                        <div className="relative">
                            <h4 className="font-bold flex items-center mb-2"><Mail className="h-5 w-5 mr-2 text-purple-500"/>Personalized Email</h4>
                            <CopyButton textToCopy={result.personalizedEmail || ''}/>
                            <div className="p-3 text-sm border rounded-md bg-white dark:bg-slate-700 whitespace-pre-wrap font-mono text-xs">{result.personalizedEmail}</div>
                        </div>
                         <div className="relative">
                            <h4 className="font-bold flex items-center mb-2"><MessageSquare className="h-5 w-5 mr-2 text-sky-500"/>LinkedIn Sequence</h4>
                            <CopyButton textToCopy={[result.linkedinMessage1, result.linkedinMessage2, result.linkedinMessage3].join('\n\n')}/>
                            <div className="space-y-2 text-sm p-3 border rounded-md bg-white dark:bg-slate-700 font-mono text-xs">
                                <p><strong>Message 1:</strong> {result.linkedinMessage1}</p>
                                <p><strong>Message 2:</strong> {result.linkedinMessage2}</p>
                                <p><strong>Message 3:</strong> {result.linkedinMessage3}</p>
                            </div>
                        </div>
                    </div>
                     <div className="lg:col-span-2 text-xs text-slate-500">
                        <strong>Sources:</strong> {(result.outreachSources || []).map((s, i) => <a key={i} href={s.web.uri} target="_blank" rel="noopener noreferrer" className="underline ml-2">{s.web.title}</a>)}
                    </div>
                </div>
            )}
        </div>
    );
};


const LeadGeneration: React.FC<{
    onAddProspects: (newProspects: Prospect[]) => void;
    prospects: Prospect[];
}> = ({ onAddProspects, prospects }) => {
    const { create: canCreate } = usePermissions('Lead Generation');
    const { addToast } = useToasts();
    const [criteria, setCriteria] = useState({ city: 'San Francisco', companySize: 'SMEs (51-500)', industry: 'SaaS', count: 5, executiveLevel: 'VP-Level', customPrompt: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [results, setResults] = useState<ResearchResult[]>([]);
    const [sources, setSources] = useState<any[]>([]);
    const [expandedResultId, setExpandedResultId] = useState<string | null>(null);
    const [selectedResultIds, setSelectedResultIds] = useState<Set<string>>(new Set());
    const [filters, setFilters] = useState({ keyword: '', confidence: 0, industry: '', companySize: '', executiveLevel: '' });
    const [sortConfig, setSortConfig] = useState<{ key: keyof ResearchResult, direction: 'asc' | 'desc' } | null>(null);

    const handleSearch = async () => {
        setIsLoading(true);
        setResults([]);
        setSources([]);
        setExpandedResultId(null);
        setSelectedResultIds(new Set());
        try {
            const { results: foundResults, sources: foundSources } = await findCompaniesAndExecutives(criteria.city, criteria.companySize, criteria.industry, criteria.count, criteria.executiveLevel, criteria.customPrompt);
            setResults(foundResults.map(r => ({ ...r, id: `res-${Math.random()}` })));
            setSources(foundSources);
            addToast(`Found ${foundResults.length} new leads!`, 'success');
        } catch (error) {
            console.error(error);
            addToast('Failed to find leads. See console for details.', 'error');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleGenerateOutreach = useCallback(async (result: ResearchResult) => {
        setResults(prev => prev.map(r => r.id === result.id ? { ...r, isGeneratingOutreach: true } : r));
        try {
            const { plan, sources: outreachSources } = await generateOutreachPlan(result);
            setResults(prev => prev.map(r => r.id === result.id ? { 
                ...r, 
                ...plan,
                isGeneratingOutreach: false, 
                isOutreachGenerated: true,
                outreachSources: outreachSources
            } : r));
        } catch (error) {
             console.error(error);
            addToast('Failed to generate outreach plan.', 'error');
            setResults(prev => prev.map(r => r.id === result.id ? { ...r, isGeneratingOutreach: false } : r));
        }
    }, []);

    const filteredAndSortedResults = useMemo(() => {
        let filtered = [...results].filter(res => {
            const keywordMatch = filters.keyword ? (res.companyName.toLowerCase().includes(filters.keyword.toLowerCase()) || res.executiveName.toLowerCase().includes(filters.keyword.toLowerCase())) : true;
            const confidenceMatch = filters.confidence ? (res.dataConfidenceScore >= filters.confidence) : true;
            const industryMatch = filters.industry ? res.industry.toLowerCase().includes(filters.industry.toLowerCase()) : true;
            return keywordMatch && confidenceMatch && industryMatch;
        });

        if (sortConfig) {
            filtered.sort((a, b) => {
                const aVal = a[sortConfig.key];
                const bVal = b[sortConfig.key];
                if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return filtered;
    }, [results, filters, sortConfig]);

    const handleSort = (key: keyof ResearchResult) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };
    
    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedResultIds(new Set(filteredAndSortedResults.map(r => r.id)));
        } else {
            setSelectedResultIds(new Set());
        }
    };
    
    const handleSelectRow = (id: string, isSelected: boolean) => {
        setSelectedResultIds(prev => {
            const newSet = new Set(prev);
            if (isSelected) newSet.add(id);
            else newSet.delete(id);
            return newSet;
        });
    };

    const handleAddSelectedProspects = () => {
        const existingEmails = new Set(prospects.map(p => p.email));
        const newProspects: Prospect[] = [];
        let skippedCount = 0;

        results.forEach(res => {
            if (selectedResultIds.has(res.id)) {
                if (existingEmails.has(res.executiveEmail)) {
                    skippedCount++;
                } else {
                    newProspects.push({
                        id: `prospect-${Date.now()}-${Math.random()}`,
                        name: res.executiveName,
                        initials: res.executiveName.split(' ').map(n => n[0]).join(''),
                        avatarColor: `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`,
                        company: res.companyName, email: res.executiveEmail, phone: res.directPhone, title: res.executivePosition,
                        status: 'New', lastContact: 'Never', lastContactDate: new Date(), tags: ['ai-lead'], isEnriched: false,
                        confidenceScore: 'Medium', linkedInUrl: res.linkedInProfile,
                        companyDetails: { industry: res.industry, revenue: res.annualRevenue, employeeCount: res.employeeCount },
                        source: 'AI Lead Generation',
                    });
                }
            }
        });

        if (newProspects.length > 0) {
            onAddProspects(newProspects);
        }
        
        let toastMessage = '';
        if (newProspects.length > 0) toastMessage += `${newProspects.length} prospect(s) added. `;
        if (skippedCount > 0) toastMessage += `${skippedCount} duplicate(s) skipped.`;
        if (toastMessage) addToast(toastMessage, 'info');

        setSelectedResultIds(new Set());
    };

    const handleExport = () => {
        const headers = ['Company', 'Website', 'Executive', 'Title', 'Email', 'Phone', 'Industry', 'Employees', 'Revenue', 'Confidence'];
        const rows = results.filter(r => selectedResultIds.has(r.id)).map(r => 
            [r.companyName, r.website, r.executiveName, r.executivePosition, r.executiveEmail, r.directPhone, r.industry, r.employeeCount, r.annualRevenue, r.dataConfidenceScore].map(field => `"${String(field || '').replace(/"/g, '""')}"`).join(',')
        );
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "xandra_flow_leads.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        addToast(`${rows.length} leads exported.`, 'success');
    };

    const getConfidenceBadgeVariant = (score: number) => {
        if (score >= 8) return 'success';
        if (score >= 5) return 'primary';
        return 'destructive';
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100 flex items-center"><Telescope className="mr-3 h-8 w-8 text-blue-600"/>AI Lead Generation</h1>
                <p className="mt-1 text-gray-600 dark:text-slate-400">Discover new prospects and generate personalized outreach plans instantly.</p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Define Your Ideal Customer Profile</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                        <div className="relative"><Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><label className="text-sm font-medium">City/Region</label><input value={criteria.city} onChange={e => setCriteria({...criteria, city: e.target.value})} className="w-full mt-1 p-2 pl-10 border rounded-md bg-white dark:bg-slate-700"/></div>
                        <div className="relative"><Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><label className="text-sm font-medium">Industry</label><input value={criteria.industry} onChange={e => setCriteria({...criteria, industry: e.target.value})} className="w-full mt-1 p-2 pl-10 border rounded-md bg-white dark:bg-slate-700"/></div>
                        <div className="relative"><Building className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><label className="text-sm font-medium">Company Size</label><select value={criteria.companySize} onChange={e => setCriteria({...criteria, companySize: e.target.value})} className="w-full mt-1 p-2 pl-10 border rounded-md bg-white dark:bg-slate-700"><option>Startups (1-50)</option><option>SMEs (51-500)</option><option>Large Enterprises (501+)</option></select></div>
                        <div className="relative"><Users className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><label className="text-sm font-medium">Executive Level</label><select value={criteria.executiveLevel} onChange={e => setCriteria({...criteria, executiveLevel: e.target.value})} className="w-full mt-1 p-2 pl-10 border rounded-md bg-white dark:bg-slate-700"><option>C-Level</option><option>VP-Level</option><option>Director-Level</option></select></div>
                        <div className="relative"><Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" /><label className="text-sm font-medium"># of Companies</label><input type="number" min="1" max="10" value={criteria.count} onChange={e => setCriteria({...criteria, count: parseInt(e.target.value, 10)})} className="w-full mt-1 p-2 pl-10 border rounded-md bg-white dark:bg-slate-700"/></div>
                    </div>
                    
                    <div>
                        <label className="text-sm font-medium flex items-center gap-2 mb-1"><Sparkles className="h-3 w-3 text-blue-500"/> AI Instructions (Optional)</label>
                        <textarea 
                            value={criteria.customPrompt} 
                            onChange={e => setCriteria({...criteria, customPrompt: e.target.value})} 
                            className="w-full p-2 border rounded-md bg-white dark:bg-slate-700 text-sm"
                            placeholder="E.g., Focus on companies that have recently raised funding, or prioritize companies using HubSpot."
                            rows={2}
                        />
                    </div>

                    <Button onClick={handleSearch} disabled={isLoading || !canCreate} className="w-full h-10">
                        {isLoading ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <Search className="h-5 w-5 mr-2" />}
                        {isLoading ? 'Researching...' : 'Start Research'}
                    </Button>
                </CardContent>
            </Card>
            
             <Card>
                <CardHeader>
                    <CardTitle>Generated Leads</CardTitle>
                    <CardDescription>Found {results.length} potential leads. Select leads to add them to your prospects list.</CardDescription>
                </CardHeader>
                <CardContent>
                    {/* Filters and Bulk Actions */}
                     <div className="flex flex-col md:flex-row gap-4 mb-4">
                        <input type="text" placeholder="Filter by keyword..." value={filters.keyword} onChange={e => setFilters(f => ({...f, keyword: e.target.value}))} className="p-2 border rounded-md bg-white dark:bg-slate-700 md:w-1/3"/>
                        <select value={filters.industry} onChange={e => setFilters(f => ({...f, industry: e.target.value}))} className="p-2 border rounded-md bg-white dark:bg-slate-700">
                             <option value="">All Industries</option>
                             {[...new Set(results.map(r => r.industry))].map(i => <option key={i} value={i}>{i}</option>)}
                        </select>
                        <div className="flex items-center gap-2">
                             <label className="text-sm">Confidence ≥</label>
                             <input type="range" min="0" max="10" value={filters.confidence} onChange={e => setFilters(f => ({...f, confidence: Number(e.target.value)}))} />
                             <span>{filters.confidence}</span>
                        </div>
                    </div>

                    {selectedResultIds.size > 0 && (
                        <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-md mb-4 flex items-center gap-4">
                            <p className="font-semibold text-sm">{selectedResultIds.size} selected</p>
                            <Button size="sm" onClick={handleAddSelectedProspects}><PlusCircle className="h-4 w-4 mr-2"/>Add to Prospects</Button>
                            <Button size="sm" variant="secondary" onClick={handleExport}><Download className="h-4 w-4 mr-2"/>Export Results</Button>
                        </div>
                    )}
                    
                    <div className="overflow-x-auto">
                         <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
                            <thead className="bg-gray-50 dark:bg-slate-800/50">
                                <tr>
                                    <th className="p-4"><input type="checkbox" onChange={handleSelectAll} checked={selectedResultIds.size === filteredAndSortedResults.length && filteredAndSortedResults.length > 0} className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500"/></th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase cursor-pointer" onClick={() => handleSort('companyName')}>Company <ArrowUpDown className="inline h-3 w-3" /></th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase cursor-pointer" onClick={() => handleSort('executiveName')}>Executive <ArrowUpDown className="inline h-3 w-3" /></th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Contact</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Details</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium uppercase cursor-pointer" onClick={() => handleSort('dataConfidenceScore')}>Confidence <ArrowUpDown className="inline h-3 w-3" /></th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-slate-800 divide-y divide-gray-200 dark:divide-slate-700">
                                {isLoading && Array.from({length: criteria.count}).map((_, i) => (
                                    <tr key={i}><td colSpan={7} className="p-4"><Skeleton className="h-10 w-full"/></td></tr>
                                ))}
                                {!isLoading && filteredAndSortedResults.length === 0 && (
                                    <tr><td colSpan={7} className="text-center py-8 text-slate-500">{results.length > 0 ? 'No results match your filters.' : 'No leads found. Refine your search and try again.'}</td></tr>
                                )}
                                {filteredAndSortedResults.map(res => (
                                    <React.Fragment key={res.id}>
                                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                                            <td className="p-4"><input type="checkbox" checked={selectedResultIds.has(res.id)} onChange={e => handleSelectRow(res.id, e.target.checked)} className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500"/></td>
                                            <td className="px-4 py-4 whitespace-nowrap"><a href={res.website} target="_blank" rel="noopener noreferrer" className="font-bold hover:underline text-blue-500 flex items-center">{res.companyName} <ExternalLink className="h-3 w-3 ml-1.5"/></a></td>
                                            <td className="px-4 py-4 whitespace-nowrap"><p className="font-bold">{res.executiveName}</p><p className="text-sm text-slate-500">{res.executivePosition}</p></td>
                                            <td className="px-4 py-4 whitespace-nowrap text-sm"><a href={`mailto:${res.executiveEmail}`} className="text-blue-500 hover:underline block">{res.executiveEmail}</a><p>{res.directPhone}</p></td>
                                            <td className="px-4 py-4 whitespace-nowrap text-sm text-slate-500"><p>{res.industry}</p><p>{res.employeeCount} employees</p><p>{res.annualRevenue}</p></td>
                                            <td className="px-4 py-4 whitespace-nowrap"><Badge variant={getConfidenceBadgeVariant(res.dataConfidenceScore)}>{res.dataConfidenceScore}/10</Badge></td>
                                            <td className="px-4 py-4"><Button variant="ghost" size="icon" onClick={() => setExpandedResultId(expandedResultId === res.id ? null : res.id)}>{expandedResultId === res.id ? <ChevronDown/> : <ChevronRight/>}</Button></td>
                                        </tr>
                                        {expandedResultId === res.id && (
                                            <tr><td colSpan={7}><OutreachPlanPanel result={res} onGenerate={handleGenerateOutreach} /></td></tr>
                                        )}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default LeadGeneration;
