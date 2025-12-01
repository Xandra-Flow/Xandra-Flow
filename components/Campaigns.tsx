
import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import type { Prospect, ProspectList, Campaign, CampaignStep, Template, ProspectStatus, User, ChannelType } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { PlusCircle, Rocket, BarChart, Users, Send, Eye, Edit, Trash2, Mail, MessageSquare, Phone, List, Settings, Search, FileDown, Loader2, Sparkles, ChevronLeft, GripVertical, Copy, Check, Trophy, X, CheckCircle, Filter, CheckSquare, Square, UserCheck, Share2, Calendar, Clock, AlertTriangle, FileText, MessageCircle, Smartphone, Bold, Italic, Underline, Strikethrough, List as ListIcon, ListOrdered, Link as LinkIcon, Eraser, AlignLeft, AlignCenter, AlignRight, FolderOpen, Tag, Globe, Zap, Hourglass } from 'lucide-react';
import { usePermissions } from '../contexts/PermissionContext';
import { useToasts } from '../contexts/ToastContext';
import { generatePersonalizedEmail, generateTemplateContent } from '../services/aiService';
import CampaignWorkflow from './CampaignWorkflow';
import { FunnelChart, Funnel, LabelList, Tooltip, ResponsiveContainer } from 'recharts';
import Skeleton from './ui/Skeleton';
import { Badge } from './ui/Badge';
import { RichTextEditor } from './ui/RichTextEditor';

const stepIcons: { [key in ChannelType]: React.ElementType } = { Email: Mail, LinkedIn: MessageSquare, Call: Phone, SMS: Smartphone, Task: List };

const ABWinnerBadge: React.FC<{ isWinner: boolean }> = ({ isWinner }) => {
    if (!isWinner) return null;
    return (
        <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300 flex items-center">
            <Trophy className="h-3 w-3 mr-1" />
            Winner
        </span>
    );
};

const ABTestAnalytics: React.FC<{ 
    analytics: NonNullable<CampaignStep['analytics']>, 
    version: 'A' | 'B',
    isWinner?: { opens: boolean; clicks: boolean }
}> = ({ analytics, version, isWinner }) => {
    const { sentA, opensA, clicksA, sentB, opensB, clicksB } = analytics;
    
    const sent = version === 'A' ? sentA : sentB;
    const opens = version === 'A' ? opensA : opensB;
    const clicks = version === 'A' ? clicksA : clicksB;

    const openRate = sent > 0 ? ((opens / sent) * 100).toFixed(1) : '0.0';
    const clickRate = opens > 0 ? ((clicks / opens) * 100).toFixed(1) : '0.0';
    
    return (
        <div className="mt-2 text-xs space-y-1 text-slate-600 dark:text-slate-400">
            <div className="flex justify-between items-center">
                <span><strong>Opens:</strong> {opens} ({openRate}%)</span>
                {isWinner?.opens && <ABWinnerBadge isWinner={true} />}
            </div>
            <div className="flex justify-between items-center">
                <span><strong>Clicks:</strong> {clicks} ({clickRate}%)</span>
                {isWinner?.clicks && <ABWinnerBadge isWinner={true} />}
            </div>
        </div>
    );
};

const AIGeneratorModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onGenerate: (prompt: string) => void;
    isLoading: boolean;
    title?: string;
}> = ({ isOpen, onClose, onGenerate, isLoading, title = "AI Template Generator" }) => {
    const [prompt, setPrompt] = useState('');
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[70] p-4 animate-in fade-in">
            <Card className="w-full max-w-md shadow-2xl">
                <CardHeader className="pb-3 border-b dark:border-slate-800">
                    <CardTitle className="flex items-center gap-2 text-lg"><Sparkles className="h-5 w-5 text-blue-500 fill-blue-100 dark:fill-blue-900"/> {title}</CardTitle>
                    <CardDescription>Describe the template you want to create.</CardDescription>
                </CardHeader>
                <CardContent className="pt-4">
                    <textarea 
                        value={prompt} 
                        onChange={e => setPrompt(e.target.value)} 
                        className="w-full p-3 border rounded-lg bg-slate-50 dark:bg-slate-900 focus:ring-2 focus:ring-blue-500 min-h-[120px] text-sm" 
                        placeholder="e.g. Write a follow-up email for a prospect who clicked a link but didn't reply. Focus on providing value and asking for a quick chat." 
                    />
                </CardContent>
                <CardFooter className="justify-end gap-2 pt-0">
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button onClick={() => onGenerate(prompt)} disabled={!prompt || isLoading} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white border-0">
                        {isLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin"/> : <Sparkles className="h-4 w-4 mr-2 fill-white/20"/>} 
                        Generate
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
};

const TemplateManagerModal: React.FC<{
    templates: Template[];
    onSave: (template: Template) => void;
    onDelete: (id: string) => void;
    onClose: () => void;
}> = ({ templates, onSave, onDelete, onClose }) => {
    const [activeChannel, setActiveChannel] = useState<ChannelType>('Email');
    const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState<Partial<Template>>({});
    const [searchTerm, setSearchTerm] = useState('');
    const [isAIModalOpen, setIsAIModalOpen] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const { addToast } = useToasts();

    const filteredTemplates = useMemo(() => {
        return templates.filter(t => 
            t.type === activeChannel && 
            (t.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
             t.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
             t.body.toLowerCase().includes(searchTerm.toLowerCase()) ||
             t.category?.toLowerCase().includes(searchTerm.toLowerCase()))
        );
    }, [templates, activeChannel, searchTerm]);

    const groupedTemplates = useMemo((): Record<string, Template[]> => {
        const groups: Record<string, Template[]> = {};
        filteredTemplates.forEach(t => {
            const cat = t.category || 'Uncategorized';
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(t);
        });
        return groups;
    }, [filteredTemplates]);

    const uniqueCategories = useMemo(() => {
        return Array.from(new Set(templates.map(t => t.category).filter(Boolean) as string[]));
    }, [templates]);

    const handleCreate = () => {
        setEditForm({ type: activeChannel, name: '', body: '', subject: '', category: '' });
        setSelectedTemplate(null);
        setIsEditing(true);
    };

    const handleEdit = (template: Template) => {
        setEditForm({ ...template });
        setSelectedTemplate(template);
        setIsEditing(true);
    };

    const handleFormSave = () => {
        if (!editForm.name || !editForm.body) {
            addToast("Name and content are required.", "error");
            return;
        }
        const newTemplate = {
            id: selectedTemplate?.id || `temp-${Date.now()}`,
            type: activeChannel,
            ...editForm
        } as Template;
        
        onSave(newTemplate);
        setIsEditing(false);
        setSelectedTemplate(null);
        addToast("Template saved.", "success");
    };

    const insertVariable = (variable: string) => {
        if (activeChannel === 'Email') {
            document.execCommand('insertText', false, variable);
        } else {
            setEditForm(prev => ({ ...prev, body: (prev.body || '') + variable }));
        }
    };

    const handleAIGenerate = async (prompt: string) => {
        setIsGenerating(true);
        try {
            const result = await generateTemplateContent(activeChannel, prompt);
            setEditForm(prev => ({
                ...prev,
                subject: result.subject || prev.subject,
                body: result.body || prev.body
            }));
            addToast("Template generated!", "success");
            setIsAIModalOpen(false);
        } catch (error) {
            addToast("Failed to generate template.", "error");
        } finally {
            setIsGenerating(false);
        }
    };

    const variableList: string[] = ['{{first_name}}', '{{last_name}}', '{{company}}', '{{title}}', '{{industry}}', '{{sender_name}}', '{{sender_company}}'];

    return (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
            <AIGeneratorModal 
                isOpen={isAIModalOpen} 
                onClose={() => setIsAIModalOpen(false)} 
                onGenerate={handleAIGenerate} 
                isLoading={isGenerating}
                title={`Auto-Write ${activeChannel} Template`}
            />
            <Card className="w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden shadow-2xl border-0 ring-1 ring-white/10">
                <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                    <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="h-5 w-5 text-blue-600"/> Template Manager</h2>
                    <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5"/></Button>
                </div>
                <div className="flex flex-1 min-h-0">
                    {/* Sidebar */}
                    <div className="w-72 border-r border-slate-200 dark:border-slate-700 flex flex-col bg-white dark:bg-slate-900">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 space-y-3">
                            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto hide-scrollbar">
                                {(['Email', 'LinkedIn', 'Call', 'SMS', 'Task'] as ChannelType[]).map(type => (
                                    <button 
                                        key={type} 
                                        onClick={() => { setActiveChannel(type); setIsEditing(false); setSelectedTemplate(null); }}
                                        className={`flex items-center justify-center p-2 rounded-md text-xs font-medium transition-all flex-1 ${activeChannel === type ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700/50'}`}
                                        title={type}
                                    >
                                        {React.createElement(stepIcons[type], { className: "h-4 w-4" })}
                                    </button>
                                ))}
                            </div>
                            <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <input 
                                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 transition-colors" 
                                    placeholder={`Search ${activeChannel} templates...`}
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-3 space-y-4">
                            <Button className="w-full mb-2 border-dashed border-2 border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 bg-transparent text-slate-500 hover:text-blue-600 dark:text-slate-400" variant="ghost" onClick={handleCreate}><PlusCircle className="h-4 w-4 mr-2"/> New Template</Button>
                            
                            {Object.keys(groupedTemplates).length === 0 ? (
                                <div className="text-center py-8 text-slate-400">
                                    <p className="text-sm">No templates found.</p>
                                </div>
                            ) : (
                                Object.entries(groupedTemplates).map(([category, items]: [string, Template[]]) => (
                                    <div key={category}>
                                        <div className="flex items-center gap-2 px-2 mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                                            <FolderOpen className="h-3 w-3" />
                                            <span>{category}</span>
                                        </div>
                                        <div className="space-y-1">
                                            {items.map(t => (
                                                <div 
                                                    key={t.id} 
                                                    onClick={() => handleEdit(t)}
                                                    className={`p-2.5 rounded-md cursor-pointer transition-all text-left group relative ${selectedTemplate?.id === t.id ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                                                >
                                                    <p className="font-medium text-sm truncate">{t.name}</p>
                                                    <p className="text-xs opacity-70 truncate mt-0.5">{t.subject || (t.body ? t.body.replace(/<[^>]*>?/gm, '').substring(0, 40) : 'No content')}...</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-950">
                        {isEditing ? (
                            <div className="flex-1 flex flex-col p-8 overflow-y-auto">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">{selectedTemplate ? 'Edit Template' : 'New Template'}</h3>
                                        <p className="text-sm text-slate-500 capitalize">{activeChannel} Message</p>
                                    </div>
                                    <div className="flex gap-2">
                                        {selectedTemplate && <Button variant="destructive" onClick={() => { onDelete(selectedTemplate.id); setIsEditing(false); setSelectedTemplate(null); }}><Trash2 className="h-4 w-4 mr-2"/> Delete</Button>}
                                        <Button onClick={handleFormSave}><Check className="h-4 w-4 mr-2"/> Save Changes</Button>
                                    </div>
                                </div>
                                
                                <div className="space-y-5 max-w-4xl">
                                    <div className="grid grid-cols-3 gap-4">
                                        <div className="col-span-2">
                                            <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Template Name</label>
                                            <input 
                                                className="w-full p-2.5 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 focus:ring-2 focus:ring-blue-500 transition-shadow" 
                                                placeholder="e.g. Initial Outreach - Tech Vertical" 
                                                value={editForm.name || ''} 
                                                onChange={e => setEditForm({...editForm, name: e.target.value})}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Category</label>
                                            <div className="relative">
                                                <input 
                                                    list="categories"
                                                    className="w-full p-2.5 pl-9 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 focus:ring-2 focus:ring-blue-500 transition-shadow" 
                                                    placeholder="Select or type..."
                                                    value={editForm.category || ''} 
                                                    onChange={e => setEditForm({...editForm, category: e.target.value})}
                                                />
                                                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
                                                <datalist id="categories">
                                                    {uniqueCategories.map(c => <option key={c} value={c} />)}
                                                </datalist>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {activeChannel === 'Email' && (
                                        <div>
                                            <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Subject Line</label>
                                            <input 
                                                className="w-full p-2.5 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 focus:ring-2 focus:ring-blue-500 transition-shadow" 
                                                placeholder="e.g. Question for {{company}}" 
                                                value={editForm.subject || ''} 
                                                onChange={e => setEditForm({...editForm, subject: e.target.value})}
                                            />
                                        </div>
                                    )}
                                    
                                    <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-700 mb-2 shadow-sm">
                                        <div className="flex flex-col gap-1">
                                            <p className="px-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Variables</p>
                                            <div className="flex flex-wrap gap-2 px-2">
                                                {variableList.map(v => (
                                                    <button key={v} onClick={() => insertVariable(v)} className="text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 transition-colors font-mono">
                                                        {v}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="pl-4 border-l border-slate-200 dark:border-slate-700">
                                            <Button size="sm" variant="ghost" className="text-blue-600 dark:text-blue-400" onClick={() => setIsAIModalOpen(true)}>
                                                <Sparkles className="h-4 w-4 mr-2"/> AI Auto-Write
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex-1 flex flex-col">
                                        <label className="block text-sm font-medium mb-1.5 text-slate-700 dark:text-slate-300">Message Content</label>
                                        {activeChannel === 'Email' ? (
                                            <RichTextEditor 
                                                value={editForm.body || ''} 
                                                onChange={val => setEditForm({...editForm, body: val})}
                                                placeholder="Draft your email content here..."
                                                minHeight="250px"
                                            />
                                        ) : (
                                            <textarea 
                                                className="w-full p-4 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono text-sm h-64 focus:ring-2 focus:ring-blue-500 transition-shadow resize-none" 
                                                placeholder="Type your message..."
                                                value={editForm.body || ''} 
                                                onChange={e => setEditForm({...editForm, body: e.target.value})}
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                                <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6">
                                    <FileText className="h-10 w-10 text-slate-300 dark:text-slate-600"/>
                                </div>
                                <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-300 mb-2">No Template Selected</h3>
                                <p className="max-w-xs text-center text-slate-500">Select a template from the sidebar to edit, or create a new one to get started.</p>
                                <Button className="mt-6" onClick={handleCreate}>Create New Template</Button>
                            </div>
                        )}
                    </div>
                </div>
            </Card>
        </div>
    );
};

const CampaignBuilderModal: React.FC<{
    campaign: Campaign;
    prospects: Prospect[];
    prospectLists: ProspectList[];
    templates: Template[];
    onClose: () => void;
    onSave: (campaign: Campaign) => void;
    onSaveTemplate: (template: Template) => void;
    users: User[];
    currentUser: User;
    setProspects: React.Dispatch<React.SetStateAction<Prospect[]>>;
}> = ({ campaign, prospects, prospectLists, templates, onClose, onSave, onSaveTemplate, users, currentUser, setProspects }) => {
    const [activeTab, setActiveTab] = useState<'steps' | 'prospects' | 'team' | 'analytics' | 'settings'>('steps');
    const [editingCampaign, setEditingCampaign] = useState<Campaign>(() => ({
        ...campaign,
        schedule: campaign.schedule || { timezone: 'UTC', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], startTime: '09:00', endTime: '17:00', useProspectTimezone: true },
        config: campaign.config || { dailyLimit: 50, stopOnReply: true, trackOpens: true, trackClicks: true, sendPattern: 'distributed' }
    }));
    
    const [draggedStepId, setDraggedStepId] = useState<string | null>(null);
    const [previewState, setPreviewState] = useState<{ isLoading: boolean; content: string; sources: any[], prospectId?: string, stepId?: string, version?: 'A' | 'B' }>({ isLoading: false, content: '', sources: [] });
    const [prospectSearch, setProspectSearch] = useState('');
    const [prospectFilters, setProspectFilters] = useState({ status: 'All', tag: 'All' });
    const [selectedProspectIds, setSelectedProspectIds] = useState<Set<string>>(new Set());
    
    // AI Generation State
    const [isAIModalOpen, setIsAIModalOpen] = useState(false);
    const [isGeneratingTemplate, setIsGeneratingTemplate] = useState(false);
    const [aiTargetStepId, setAiTargetStepId] = useState<{stepId: string, version?: 'A' | 'B'} | null>(null);

    const { addToast } = useToasts();

    const safeTemplates = Array.isArray(templates) ? templates : [];

    const renderTemplateOptions = (channel: ChannelType) => {
        const relevant = safeTemplates.filter(t => t.type === channel);
        const grouped: Record<string, Template[]> = {};
        relevant.forEach(t => {
            const cat = t.category || 'Uncategorized';
            if (!grouped[cat]) grouped[cat] = [];
            grouped[cat].push(t);
        });
        const categories = Object.keys(grouped).sort();
        return (
            <>
                <option value="">Select a template...</option>
                {categories.map(cat => (
                    <optgroup key={cat} label={cat}>
                        {grouped[cat]?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </optgroup>
                ))}
            </>
        );
    };

    const handleCreateTemplateWithAI = async (prompt: string) => {
        if (!aiTargetStepId) return;
        
        setIsGeneratingTemplate(true);
        try {
            const step = editingCampaign.steps.find(s => s.id === aiTargetStepId.stepId);
            const channel = step?.type || 'Email';
            
            const result = await generateTemplateContent(channel, prompt);
            
            const newTemplate: Template = {
                id: `temp-${Date.now()}`,
                type: channel,
                name: `AI: ${prompt.substring(0, 20)}...`,
                subject: result.subject,
                body: result.body,
                category: 'AI Generated'
            };
            
            onSaveTemplate(newTemplate);
            
            const updateKey = aiTargetStepId.version === 'A' ? 'templateIdA' : aiTargetStepId.version === 'B' ? 'templateIdB' : 'templateId';
            if (aiTargetStepId.version) {
                 handleUpdateStep(aiTargetStepId.stepId, { [updateKey]: newTemplate.id });
            } else {
                 if (channel === 'Email') {
                     handleUpdateStep(aiTargetStepId.stepId, { templateId: newTemplate.id });
                 } else {
                     handleUpdateStep(aiTargetStepId.stepId, { message: newTemplate.body });
                 }
            }
            
            addToast("Template created and selected!", "success");
            setIsAIModalOpen(false);
        } catch (error) {
            addToast("Failed to generate template.", "error");
        } finally {
            setIsGeneratingTemplate(false);
            setAiTargetStepId(null);
        }
    };

    const openAIModalForStep = (stepId: string, version?: 'A' | 'B') => {
        setAiTargetStepId({ stepId, version });
        setIsAIModalOpen(true);
    };

    const campaignProspects = useMemo(() => {
        const listProspectIds = editingCampaign.prospectListIds.flatMap(listId => prospectLists.find(l => l.id === listId)?.prospectIds || []);
        const allIds = new Set([...editingCampaign.prospectIds, ...listProspectIds]);
        return prospects.filter(p => allIds.has(p.id));
    }, [editingCampaign, prospects, prospectLists]);
    
    const filteredAllProspects = useMemo(() => {
        return prospects.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(prospectSearch.toLowerCase()) || p.company.toLowerCase().includes(prospectSearch.toLowerCase());
            const matchesStatus = prospectFilters.status === 'All' || p.status === prospectFilters.status;
            const matchesTag = prospectFilters.tag === 'All' || p.tags.includes(prospectFilters.tag);
            return matchesSearch && matchesStatus && matchesTag;
        });
    }, [prospects, prospectSearch, prospectFilters]);

    const allTags = useMemo(() => [...new Set(prospects.flatMap(p => p.tags))], [prospects]);

    const getProspectStatusInCampaign = (prospectId: string): { status: 'list' | 'individual' | 'none'; listName?: string } => {
        for (const listId of editingCampaign.prospectListIds) {
            const list = prospectLists.find(l => l.id === listId);
            if (list && list.prospectIds.includes(prospectId)) {
                return { status: 'list', listName: list.name };
            }
        }
        if (editingCampaign.prospectIds.includes(prospectId)) {
            return { status: 'individual' };
        }
        return { status: 'none' };
    };

    const handleAddStep = (type: CampaignStep['type']) => {
        const newStep: CampaignStep = { id: `step-${Date.now()}`, type, delayDays: editingCampaign.steps.length > 0 ? 3 : 0 };
        setEditingCampaign(c => ({ ...c, steps: [...c.steps, newStep] }));
    };

    const handleUpdateStep = (stepId: string, updates: Partial<CampaignStep>) => {
        setEditingCampaign(c => ({ ...c, steps: c.steps.map(s => s.id === stepId ? {...s, ...updates} : s) }));
    };
    
    const handleDeleteStep = (stepId: string) => {
        setEditingCampaign(c => ({...c, steps: c.steps.filter(s => s.id !== stepId)}));
    };

    const handleTemplateSelectForMessage = (stepId: string, templateId: string) => {
        const template = safeTemplates.find(t => t.id === templateId);
        if (template) {
            handleUpdateStep(stepId, { message: template.body });
        }
    };

    const toggleABTest = (stepId: string, enable: boolean) => {
        setEditingCampaign(c => ({
            ...c,
            steps: c.steps.map(s => {
                if (s.id === stepId) {
                    if (enable) {
                        return { ...s, isABTest: true, templateIdA: s.templateId, templateIdB: undefined, templateId: undefined };
                    } else {
                        return { ...s, isABTest: false, templateId: s.templateIdA || s.templateId, templateIdA: undefined, templateIdB: undefined };
                    }
                }
                return s;
            })
        }));
    };

    const toggleAgent = (userId: string) => {
        setEditingCampaign(prev => {
            const currentAgents = prev.assignedAgentIds || [];
            const newAgents = currentAgents.includes(userId)
                ? currentAgents.filter(id => id !== userId)
                : [...currentAgents, userId];
            return { ...prev, assignedAgentIds: newAgents };
        });
    };

    const handleDistributeProspects = () => {
        const agentIds = editingCampaign.assignedAgentIds || [];
        if (agentIds.length === 0) {
            addToast("Please assign at least one agent first.", "error");
            return;
        }

        if (campaignProspects.length === 0) {
            addToast("No prospects in this campaign to distribute.", "error");
            return;
        }

        const updates: Record<string, string> = {};
        campaignProspects.forEach((p, index) => {
            updates[p.id] = agentIds[index % agentIds.length];
        });

        setProspects(prev => prev.map(p => {
            if (updates[p.id]) {
                return { ...p, assigneeId: updates[p.id] };
            }
            return p;
        }));

        addToast(`Distributed ${campaignProspects.length} prospects among ${agentIds.length} agents.`, "success");
    };

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, stepId: string) => {
        setDraggedStepId(stepId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetStepId: string) => {
        e.preventDefault();
        if (!draggedStepId) return;
        
        const draggedIndex = editingCampaign.steps.findIndex(s => s.id === draggedStepId);
        const targetIndex = editingCampaign.steps.findIndex(s => s.id === targetStepId);
        
        const newSteps = [...editingCampaign.steps];
        const [removed] = newSteps.splice(draggedIndex, 1);
        newSteps.splice(targetIndex, 0, removed);
        
        setEditingCampaign(c => ({ ...c, steps: newSteps }));
        setDraggedStepId(null);
    };

    const handleGeneratePreview = async (step: CampaignStep, version: 'A' | 'B' = 'A') => {
        const templateId = version === 'A' ? (step.isABTest ? step.templateIdA : step.templateId) : step.templateIdB;
        if (!templateId) {
            addToast("Please select an email template first.", "error");
            return;
        }
        if (campaignProspects.length === 0) {
            addToast("Add at least one prospect to the campaign to generate a preview.", "error");
            return;
        }
        const prospect = campaignProspects[0];
        const template = safeTemplates.find(t => t.id === templateId);
        if (!template) return;

        setPreviewState({ isLoading: true, content: '', sources: [], prospectId: prospect.id, stepId: step.id, version });
        try {
            const { body, sources } = await generatePersonalizedEmail(template, prospect, 'professional');
            setPreviewState(s => ({ ...s, isLoading: false, content: body, sources }));
        } catch (error: any) {
            setPreviewState({ isLoading: false, content: '<p>Error generating preview.</p>', sources: [], version });
            const errorMessage = error?.message || "Failed to generate AI preview.";
            addToast(errorMessage, "error");
        }
    };

    const toggleList = (listId: string) => {
        setEditingCampaign(prev => {
            const exists = prev.prospectListIds.includes(listId);
            return {
                ...prev,
                prospectListIds: exists
                    ? prev.prospectListIds.filter(id => id !== listId)
                    : [...prev.prospectListIds, listId]
            };
        });
    };

    const toggleIndividual = (prospectId: string) => {
        setEditingCampaign(prev => {
            const exists = prev.prospectIds.includes(prospectId);
            return {
                ...prev,
                prospectIds: exists
                    ? prev.prospectIds.filter(id => id !== prospectId)
                    : [...prev.prospectIds, prospectId]
            };
        });
    };

    const handleSelectRow = (id: string, selected: boolean) => {
        setSelectedProspectIds(prev => {
            const next = new Set(prev);
            if (selected) next.add(id); else next.delete(id);
            return next;
        });
    };

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedProspectIds(new Set(filteredAllProspects.map(p => p.id)));
        } else {
            setSelectedProspectIds(new Set());
        }
    };

    const handleBulkAdd = () => {
        const idsToAdd = (Array.from(selectedProspectIds) as string[]).filter(id => getProspectStatusInCampaign(id).status === 'none');
        setEditingCampaign(prev => ({
            ...prev,
            prospectIds: [...prev.prospectIds, ...idsToAdd]
        }));
        setSelectedProspectIds(new Set());
        addToast(`${idsToAdd.length} prospects added.`, 'success');
    };

    const handleBulkRemove = () => {
        const idsToRemove = (Array.from(selectedProspectIds) as string[]).filter(id => getProspectStatusInCampaign(id).status === 'individual');
        setEditingCampaign(prev => ({
            ...prev,
            prospectIds: prev.prospectIds.filter(id => !idsToRemove.includes(id))
        }));
        setSelectedProspectIds(new Set());
        addToast(`${idsToRemove.length} prospects removed.`, 'success');
    };

    const updateSchedule = (field: string, value: any) => {
        setEditingCampaign(prev => ({
            ...prev,
            schedule: { ...(prev.schedule || { timezone: 'UTC', days: [], startTime: '09:00', endTime: '17:00' }), [field]: value }
        }));
    };

    const toggleDay = (day: string) => {
        const currentDays = editingCampaign.schedule?.days || [];
        const newDays = currentDays.includes(day) ? currentDays.filter(d => d !== day) : [...currentDays, day];
        updateSchedule('days', newDays);
    };

    const updateConfig = (field: string, value: any) => {
        setEditingCampaign(prev => ({
            ...prev,
            config: { ...(prev.config || { dailyLimit: 50, stopOnReply: true, trackOpens: true, trackClicks: true, sendPattern: 'bulk' }), [field]: value }
        }));
    };

    const analyticsData = useMemo(() => {
        const { sent, opens, clicks, replies, conversions } = editingCampaign;
        if (sent === 0) return [];
        return [
            { name: 'Sent', value: sent },
            { name: 'Opened', value: opens },
            { name: 'Clicked', value: clicks },
            { name: 'Replied', value: replies },
            { name: 'Converted', value: conversions },
        ].map((item, index, arr) => ({ ...item, rate: index > 0 ? (item.value / arr[index-1].value * 100).toFixed(1) + '%' : '100%' }));
    }, [editingCampaign]);


    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-8">
            <AIGeneratorModal 
                isOpen={isAIModalOpen} 
                onClose={() => setIsAIModalOpen(false)} 
                onGenerate={handleCreateTemplateWithAI} 
                isLoading={isGeneratingTemplate}
                title="Create Template with AI"
            />
            <div className="bg-slate-50 dark:bg-slate-900 rounded-lg shadow-2xl w-full max-w-7xl h-[90vh] flex flex-col overflow-hidden">
                <header className="flex items-center justify-between p-4 border-b dark:border-slate-700 flex-shrink-0">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={onClose}><X/></Button>
                        <input value={editingCampaign.name} onChange={e => setEditingCampaign(c => ({...c, name: e.target.value}))} className="text-2xl font-bold bg-transparent focus:outline-none focus:ring-2 ring-blue-500 rounded-md px-2 py-1 -ml-2"/>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" onClick={() => onSave({...editingCampaign, status: 'Draft'})}>Save & Close</Button>
                        <Button onClick={() => onSave({...editingCampaign, status: 'Active'})}>Save & Activate</Button>
                    </div>
                </header>
                <div className="flex flex-1 min-h-0">
                    <aside className="w-48 py-6 pr-6 border-r dark:border-slate-700">
                        <nav className="space-y-2">
                            {(['steps', 'prospects', 'team', 'analytics', 'settings'] as const).map(tab => (
                                <button key={tab} onClick={() => setActiveTab(tab)} className={`w-full text-left p-2 rounded-md font-medium text-sm flex items-center gap-3 ${activeTab === tab ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                    {tab === 'steps' && <Rocket className="h-4 w-4"/>} 
                                    {tab === 'prospects' && <Users className="h-4 w-4"/>} 
                                    {tab === 'team' && <UserCheck className="h-4 w-4"/>} 
                                    {tab === 'analytics' && <BarChart className="h-4 w-4"/>} 
                                    {tab === 'settings' && <Settings className="h-4 w-4"/>}
                                    <span className="capitalize">{tab}</span>
                                </button>
                            ))}
                        </nav>
                    </aside>
                    <main className="flex-1 p-6 overflow-y-auto">
                        {activeTab === 'steps' && <div className="max-w-3xl mx-auto">
                            {editingCampaign.steps.map((step) => (
                                <div key={step.id} draggable onDragStart={(e) => handleDragStart(e, step.id)} onDrop={(e) => handleDrop(e, step.id)} onDragOver={e => e.preventDefault()} className={`mb-4 transition-opacity ${draggedStepId === step.id ? 'opacity-50' : ''}`}>
                                    <Card className="overflow-visible">
                                        <CardHeader className="flex flex-row justify-between items-center p-4">
                                            <div className="flex items-center gap-3">
                                                <GripVertical className="cursor-move text-slate-400"/>
                                                <div className="flex items-center gap-2 p-2 bg-slate-100 dark:bg-slate-800 rounded-md">
                                                    {React.createElement(stepIcons[step.type], { className: "h-5 w-5" })}
                                                    <span className="font-semibold">{step.type}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm">Wait <input type="number" min="0" value={step.delayDays} onChange={e => handleUpdateStep(step.id, { delayDays: parseInt(e.target.value) || 0 })} className="w-16 p-1 border rounded bg-white dark:bg-slate-700"/> days</div>
                                            </div>
                                            <Button variant="ghost" size="icon" className="text-red-500" onClick={() => handleDeleteStep(step.id)}><Trash2 className="h-4 w-4"/></Button>
                                        </CardHeader>
                                        <CardContent className="p-4 pt-0">
                                            {step.type === 'Email' && (
                                                step.isABTest ? (
                                                    <div className="space-y-4">
                                                        <div className="grid sm:grid-cols-2 gap-4">
                                                            {(['A', 'B'] as const).map(version => {
                                                                const templateId = version === 'A' ? step.templateIdA : step.templateIdB;
                                                                const updateKey = version === 'A' ? 'templateIdA' : 'templateIdB';
                                                                const analytics = step.analytics;
                                                                let winner = { opens: false, clicks: false };
                                                                if (analytics) {
                                                                    const openRateA = analytics.sentA > 0 ? analytics.opensA / analytics.sentA : 0;
                                                                    const openRateB = analytics.sentB > 0 ? analytics.opensB / analytics.sentB : 0;
                                                                    if (version === 'A' && openRateA > openRateB) winner.opens = true;
                                                                    if (version === 'B' && openRateB > openRateA) winner.opens = true;
                                                                    const clickRateA = analytics.opensA > 0 ? analytics.clicksA / analytics.opensA : 0;
                                                                    const clickRateB = analytics.opensB > 0 ? analytics.clicksB / analytics.opensB : 0;
                                                                    if (version === 'A' && clickRateA > clickRateB) winner.clicks = true;
                                                                    if (version === 'B' && clickRateB > clickRateA) winner.clicks = true;
                                                                }
                                                                return (
                                                                    <div key={version} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-md space-y-2">
                                                                        <div className="flex justify-between items-center"><h5 className="font-semibold text-sm">Version {version}</h5></div>
                                                                        <div className="flex gap-2">
                                                                            <select value={templateId || ''} onChange={e => handleUpdateStep(step.id, { [updateKey]: e.target.value })} className="flex-1 p-2 border rounded-md bg-white dark:bg-slate-700">
                                                                                {renderTemplateOptions('Email')}
                                                                            </select>
                                                                            <Button size="icon" variant="secondary" onClick={() => openAIModalForStep(step.id, version)} title="Create with AI"><Sparkles className="h-4 w-4"/></Button>
                                                                        </div>
                                                                        <Button variant="secondary" size="sm" onClick={() => handleGeneratePreview(step, version)} disabled={previewState.isLoading}><Sparkles className="h-4 w-4 mr-2"/>Preview {version}</Button>
                                                                        {analytics && <ABTestAnalytics analytics={analytics} version={version} isWinner={winner} />}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                        <Button variant="link" size="sm" className="text-red-500 p-0 h-auto" onClick={() => toggleABTest(step.id, false)}>Remove B Version</Button>
                                                        {(previewState.isLoading && previewState.stepId === step.id) && <Skeleton className="h-24 w-full mt-2"/>}
                                                        {(!previewState.isLoading && previewState.stepId === step.id) && (
                                                            <div>
                                                                <h6 className="font-semibold mt-2">Preview for Version {previewState.version}</h6>
                                                                <div className="prose prose-sm dark:prose-invert mt-2 p-2 border rounded-md" dangerouslySetInnerHTML={{__html: previewState.content}}/>
                                                                {/* Grounding Sources Display */}
                                                                {previewState.sources && previewState.sources.length > 0 && (
                                                                    <div className="mt-2 p-2 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-100 dark:border-slate-700">
                                                                        <p className="text-xs font-semibold text-slate-500 mb-1">Sources:</p>
                                                                        <ul className="space-y-1">
                                                                            {previewState.sources.map((source: any, idx: number) => (
                                                                                <li key={idx} className="text-xs truncate">
                                                                                    {source.web?.uri ? (
                                                                                        <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                                                                                            <Globe className="h-3 w-3"/> {source.web.title || source.web.uri}
                                                                                        </a>
                                                                                    ) : (
                                                                                        <span className="text-slate-500">{source.web?.title || 'Unknown Source'}</span>
                                                                                    )}
                                                                                </li>
                                                                            ))}
                                                                        </ul>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="flex gap-2 mb-2">
                                                            <select value={step.templateId || ''} onChange={e => handleUpdateStep(step.id, { templateId: e.target.value })} className="flex-1 p-2 border rounded-md bg-white dark:bg-slate-700">
                                                                {renderTemplateOptions('Email')}
                                                            </select>
                                                            <Button variant="secondary" onClick={() => openAIModalForStep(step.id)} title="Create New Template with AI"><Sparkles className="h-4 w-4 mr-2"/> Create with AI</Button>
                                                        </div>
                                                        <div className="space-x-2">
                                                            <Button variant="secondary" size="sm" onClick={() => handleGeneratePreview(step)} disabled={previewState.isLoading}><Eye className="h-4 w-4 mr-2"/>Generate Preview</Button>
                                                            <Button variant="secondary" size="sm" onClick={() => toggleABTest(step.id, true)}>+ A/B Test</Button>
                                                        </div>
                                                        {(previewState.isLoading && previewState.stepId === step.id) && <Skeleton className="h-24 w-full mt-2"/>}
                                                        {(!previewState.isLoading && previewState.stepId === step.id) && (
                                                            <div>
                                                                <div className="prose prose-sm dark:prose-invert mt-2 p-2 border rounded-md" dangerouslySetInnerHTML={{__html: previewState.content}}/>
                                                                {/* Grounding Sources Display */}
                                                                {previewState.sources && previewState.sources.length > 0 && (
                                                                    <div className="mt-2 p-2 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-100 dark:border-slate-700">
                                                                        <p className="text-xs font-semibold text-slate-500 mb-1">Sources:</p>
                                                                        <ul className="space-y-1">
                                                                            {previewState.sources.map((source: any, idx: number) => (
                                                                                <li key={idx} className="text-xs truncate">
                                                                                    {source.web?.uri ? (
                                                                                        <a href={source.web.uri} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                                                                                            <Globe className="h-3 w-3"/> {source.web.title || source.web.uri}
                                                                                        </a>
                                                                                    ) : (
                                                                                        <span className="text-slate-500">{source.web?.title || 'Unknown Source'}</span>
                                                                                    )}
                                                                                </li>
                                                                            ))}
                                                                        </ul>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </>
                                                )
                                            )}
                                            {(step.type === 'LinkedIn' || step.type === 'SMS' || step.type === 'Call' || step.type === 'Task') && <>
                                                <div className="flex justify-between mb-1 items-center">
                                                    <span className="text-xs text-slate-500 font-medium uppercase">{step.type} Content</span>
                                                    <div className="flex gap-2">
                                                        <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => openAIModalForStep(step.id)}><Sparkles className="h-3 w-3 mr-1"/> AI Write</Button>
                                                        <select 
                                                            className="text-xs p-1 border rounded bg-slate-50 dark:bg-slate-800 w-32"
                                                            onChange={(e) => { if(e.target.value) handleTemplateSelectForMessage(step.id, e.target.value); e.target.value = ''; }}
                                                        >
                                                            <option value="">Load Template...</option>
                                                            {renderTemplateOptions(step.type)}
                                                        </select>
                                                    </div>
                                                </div>
                                                <textarea value={step.message || ''} onChange={e => handleUpdateStep(step.id, { message: e.target.value })} placeholder={`Enter ${step.type} content/script...`} rows={3} className="w-full p-2 border rounded bg-white dark:bg-slate-700"/>
                                                <div className="mt-2 flex justify-end">
                                                    <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(step.message || ''); addToast('Content copied!', 'success');}}><Copy className="h-4 w-4 mr-2"/>Copy</Button>
                                                </div>
                                            </>}
                                        </CardContent>
                                    </Card>
                                </div>
                            ))}
                            <div className="flex items-center gap-2 mt-4 p-2 border-2 border-dashed rounded-lg justify-center flex-wrap">
                                <Button variant="ghost" onClick={() => handleAddStep('Email')}><Mail className="mr-2 h-4 w-4"/>Add Email</Button>
                                <Button variant="ghost" onClick={() => handleAddStep('LinkedIn')}><MessageSquare className="mr-2 h-4 w-4"/>Add LinkedIn</Button>
                                <Button variant="ghost" onClick={() => handleAddStep('Call')}><Phone className="mr-2 h-4 w-4"/>Add Call</Button>
                                <Button variant="ghost" onClick={() => handleAddStep('SMS')}><Smartphone className="mr-2 h-4 w-4"/>Add SMS</Button>
                                <Button variant="ghost" onClick={() => handleAddStep('Task')}><List className="mr-2 h-4 w-4"/>Add Task</Button>
                            </div>
                        </div>}
                        {/* ... (Other tabs remain unchanged) */}
                        {activeTab === 'prospects' && <div className="space-y-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-xl font-bold">Manage Targets ({campaignProspects.length})</h3>
                            </div>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Target Lists</CardTitle>
                                    <CardDescription>Automatically include prospects from these lists.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {prospectLists.map(list => {
                                            const isSelected = editingCampaign.prospectListIds.includes(list.id);
                                            return (
                                                <div key={list.id}
                                                     onClick={() => toggleList(list.id)}
                                                     className={`p-4 border rounded-lg cursor-pointer flex justify-between items-center transition-all ${isSelected ? 'bg-blue-50 border-blue-500 dark:bg-blue-900/20 dark:border-blue-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800 dark:border-slate-700'}`}
                                                >
                                                    <div>
                                                        <p className="font-semibold">{list.name}</p>
                                                        <p className="text-xs text-slate-500">{list.prospectIds.length} prospects</p>
                                                    </div>
                                                    {isSelected ? <CheckCircle className="h-5 w-5 text-blue-500"/> : <div className="h-5 w-5 rounded-full border-2 border-slate-300 dark:border-slate-600"/>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle>Individual Prospects</CardTitle>
                                    <div className="flex flex-col md:flex-row gap-4 mt-4">
                                        <div className="relative flex-1">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
                                            <input
                                                placeholder="Search by name or company..."
                                                className="pl-9 w-full p-2 border rounded-md bg-white dark:bg-slate-800"
                                                value={prospectSearch}
                                                onChange={e => setProspectSearch(e.target.value)}
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <select className="p-2 border rounded-md bg-white dark:bg-slate-800" value={prospectFilters.status} onChange={e => setProspectFilters(f => ({...f, status: e.target.value}))}>
                                                <option value="All">All Status</option>
                                                {['New', 'Contacted', 'Engaged', 'Meeting', 'Closed'].map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                            <select className="p-2 border rounded-md bg-white dark:bg-slate-800" value={prospectFilters.tag} onChange={e => setProspectFilters(f => ({...f, tag: e.target.value}))}>
                                                <option value="All">All Tags</option>
                                                {allTags.map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                    {selectedProspectIds.size > 0 && (
                                        <div className="flex items-center gap-3 p-2 bg-blue-50 dark:bg-blue-900/30 rounded-md mt-2">
                                            <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">{selectedProspectIds.size} selected</span>
                                            <div className="h-4 w-px bg-blue-300 dark:bg-blue-700"></div>
                                            <Button size="sm" className="h-7 text-xs" onClick={handleBulkAdd}>Add Selected</Button>
                                            <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={handleBulkRemove}>Remove Selected</Button>
                                        </div>
                                    )}
                                </CardHeader>
                                <CardContent className="max-h-96 overflow-y-auto p-0">
                                    <table className="w-full text-sm">
                                        <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0 z-10">
                                            <tr className="text-left text-slate-500 border-b dark:border-slate-700">
                                                <th className="px-4 py-3 w-10"><div className="flex items-center justify-center"><input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" onChange={(e) => handleSelectAll(e.target.checked)} checked={selectedProspectIds.size === filteredAllProspects.length && filteredAllProspects.length > 0} /></div></th>
                                                <th className="px-4 py-3 font-medium">Name</th>
                                                <th className="px-4 py-3 font-medium">Campaign Status</th>
                                                <th className="px-4 py-3 font-medium text-right">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y dark:divide-slate-700">
                                            {filteredAllProspects.map(p => {
                                                const statusInfo = getProspectStatusInCampaign(p.id);
                                                const isSelected = selectedProspectIds.has(p.id);
                                                return (
                                                    <tr key={p.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 ${isSelected ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}>
                                                        <td className="px-4 py-3 text-center">
                                                            <input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" checked={isSelected} onChange={(e) => handleSelectRow(p.id, e.target.checked)} />
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-3">
                                                                <div style={{backgroundColor: p.avatarColor}} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs">{p.initials}</div>
                                                                <div>
                                                                    <p className="font-medium">{p.name} <Badge variant="outline" className="ml-2 text-[10px] h-4 px-1">{p.status}</Badge></p>
                                                                    <p className="text-xs text-slate-500">{p.company}</p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            {statusInfo.status === 'list' && <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300">Via List: {statusInfo.listName}</span>}
                                                            {statusInfo.status === 'individual' && <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">Individual</span>}
                                                            {statusInfo.status === 'none' && <span className="text-slate-400 text-xs italic">Not Included</span>}
                                                        </td>
                                                        <td className="px-4 py-3 text-right">
                                                            {statusInfo.status === 'list' ? (
                                                                <Button size="sm" variant="ghost" disabled className="text-slate-400 cursor-not-allowed opacity-50">In List</Button>
                                                            ) : statusInfo.status === 'individual' ? (
                                                                <Button size="sm" variant="destructive" onClick={() => toggleIndividual(p.id)}>Remove</Button>
                                                            ) : (
                                                                <Button size="sm" variant="secondary" onClick={() => toggleIndividual(p.id)}>Add</Button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {filteredAllProspects.length === 0 && (
                                                <tr><td colSpan={4} className="p-4 text-center text-slate-500">No prospects found matching your search.</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        </div>}
                        {activeTab === 'team' && (
                            <Card>
                                <CardHeader>
                                    <CardTitle>Assign Team Members</CardTitle>
                                    <CardDescription>Select the agents responsible for executing this campaign.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {users.map(user => {
                                            const isAssigned = (editingCampaign.assignedAgentIds || []).includes(user.id);
                                            return (
                                                <div 
                                                    key={user.id} 
                                                    onClick={() => toggleAgent(user.id)}
                                                    className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${isAssigned ? 'bg-blue-50 border-blue-500 dark:bg-blue-900/20 dark:border-blue-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div style={{ backgroundColor: user.avatarColor }} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm">
                                                            {user.initials}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-sm">{user.name}</p>
                                                            <p className="text-xs text-slate-500">{user.role}</p>
                                                        </div>
                                                    </div>
                                                    {isAssigned ? (
                                                        <CheckCircle className="h-5 w-5 text-blue-500" />
                                                    ) : (
                                                        <div className="w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600" />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                    
                                    <div className="mt-6 border-t pt-6 dark:border-slate-700">
                                        <h4 className="font-bold mb-2">Distribution</h4>
                                        <p className="text-sm text-slate-500 mb-4">Automatically assign the {campaignProspects.length} prospects in this campaign to the selected team members evenly.</p>
                                        <Button onClick={handleDistributeProspects} disabled={campaignProspects.length === 0 || (editingCampaign.assignedAgentIds?.length || 0) === 0}>
                                            <Share2 className="mr-2 h-4 w-4" /> Distribute Prospects Equally
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                        {activeTab === 'analytics' && <div>
                            <h3 className="text-xl font-bold mb-4">Campaign Analytics</h3>
                            <div className="grid grid-cols-5 gap-4 text-center mb-8">
                                {analyticsData.map(d => <Card key={d.name}><CardHeader className="pb-2"><CardTitle className="text-2xl">{d.value}</CardTitle></CardHeader><CardContent><p className="text-sm text-slate-500">{d.name}</p><p className="text-xs font-bold">{d.rate}</p></CardContent></Card>)}
                            </div>
                            <Card>
                                <CardHeader><CardTitle>Performance Funnel</CardTitle></CardHeader>
                                <CardContent>
                                    <ResponsiveContainer width="100%" height={300}>
                                        <FunnelChart>
                                            <Tooltip />
                                            <Funnel dataKey="value" data={analyticsData.map(d => ({...d, fill: '#6366f1'}))} isAnimationActive>
                                                <LabelList position="right" fill={document.documentElement.classList.contains('dark') ? '#e2e8f0' : '#1e293b'} stroke="none" dataKey="name" />
                                                <LabelList position="center" fill="#fff" stroke="none" dataKey="value" />
                                            </Funnel>
                                        </FunnelChart>
                                    </ResponsiveContainer>
                                </CardContent>
                            </Card>
                        </div>}
                        {activeTab === 'settings' && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-bold mb-4">Campaign Configuration</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <Card>
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-blue-500"/> Schedule</CardTitle>
                                            <CardDescription>Define when emails should be sent.</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-6">
                                            <div>
                                                <label className="block text-sm font-medium mb-1">Campaign Timezone</label>
                                                <select 
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-700" 
                                                    value={editingCampaign.schedule?.timezone}
                                                    onChange={(e) => updateSchedule('timezone', e.target.value)}
                                                >
                                                    <option value="UTC">UTC</option>
                                                    <option value="America/New_York">Eastern Time (US & Canada)</option>
                                                    <option value="America/Los_Angeles">Pacific Time (US & Canada)</option>
                                                    <option value="Europe/London">London</option>
                                                </select>
                                            </div>
                                            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 flex items-start gap-3">
                                                <div className="flex items-center h-5">
                                                    <input 
                                                        type="checkbox" 
                                                        id="useProspectTimezone"
                                                        className="h-4 w-4 rounded text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-slate-600 cursor-pointer"
                                                        checked={editingCampaign.schedule?.useProspectTimezone ?? false}
                                                        onChange={(e) => updateSchedule('useProspectTimezone', e.target.checked)}
                                                    />
                                                </div>
                                                <label htmlFor="useProspectTimezone" className="cursor-pointer select-none">
                                                    <span className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                                        <Globe className="h-4 w-4 text-blue-500"/> Match Prospect's Local Time
                                                    </span>
                                                </label>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium mb-2">Active Days</label>
                                                <div className="flex gap-2">
                                                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                                                        <button 
                                                            key={day}
                                                            onClick={() => toggleDay(day)}
                                                            className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold transition-all ${editingCampaign.schedule?.days.includes(day) ? 'bg-blue-500 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                                                        >
                                                            {day[0]}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Start Time</label>
                                                    <input type="time" className="w-full p-2 border rounded bg-white dark:bg-slate-700" value={editingCampaign.schedule?.startTime} onChange={(e) => updateSchedule('startTime', e.target.value)} />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">End Time</label>
                                                    <input type="time" className="w-full p-2 border rounded bg-white dark:bg-slate-700" value={editingCampaign.schedule?.endTime} onChange={(e) => updateSchedule('endTime', e.target.value)} />
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <div className="space-y-6">
                                        <Card>
                                            <CardHeader>
                                                <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500"/> Limits & Safety</CardTitle>
                                            </CardHeader>
                                            <CardContent className="space-y-6">
                                                <div>
                                                    <label className="block text-sm font-medium mb-1">Daily Send Limit</label>
                                                    <div className="flex items-center gap-2">
                                                        <input 
                                                            type="number" 
                                                            className="w-24 p-2 border rounded bg-white dark:bg-slate-700 font-mono text-right" 
                                                            value={editingCampaign.config?.dailyLimit}
                                                            onChange={(e) => updateConfig('dailyLimit', parseInt(e.target.value))}
                                                        />
                                                        <span className="text-sm text-slate-500">emails / day</span>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium mb-3">Sending Pattern</label>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <button 
                                                            className={`p-4 border rounded-xl text-left transition-all relative overflow-hidden group ${editingCampaign.config?.sendPattern === 'bulk' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                                            onClick={() => updateConfig('sendPattern', 'bulk')}
                                                        >
                                                            <span className={`font-bold flex items-center gap-2 mb-1 ${editingCampaign.config?.sendPattern === 'bulk' ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-200'}`}>
                                                                <Zap className="h-4 w-4 fill-current"/> Bulk
                                                            </span>
                                                        </button>
                                                        <button 
                                                            className={`p-4 border rounded-xl text-left transition-all relative overflow-hidden group ${editingCampaign.config?.sendPattern === 'distributed' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                                            onClick={() => updateConfig('sendPattern', 'distributed')}
                                                        >
                                                            <span className={`font-bold flex items-center gap-2 mb-1 ${editingCampaign.config?.sendPattern === 'distributed' ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-200'}`}>
                                                                <Hourglass className="h-4 w-4"/> Distributed
                                                            </span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </div>
                                </div>
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
};

const Campaigns: React.FC<{
    campaigns: Campaign[];
    onSaveCampaign: (campaign: Campaign) => void;
    onDeleteCampaign: (id: string) => void;
    prospects: Prospect[];
    setProspects: React.Dispatch<React.SetStateAction<Prospect[]>>;
    prospectLists: ProspectList[];
    connectedIntegrations: Set<string>;
    users: User[];
    currentUser: User;
    templates: Template[];
    setTemplates: React.Dispatch<React.SetStateAction<Template[]>>;
}> = ({ campaigns, onSaveCampaign, onDeleteCampaign, prospects, setProspects, prospectLists, connectedIntegrations, users, currentUser, templates, setTemplates }) => {
    const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
    const { addToast } = useToasts();

    const visibleCampaigns = useMemo(() => {
        if (currentUser.role === 'Super Admin' || currentUser.role === 'Admin' || currentUser.role === 'Manager') {
            return campaigns;
        }
        return campaigns.filter(c => !c.assignedAgentIds || c.assignedAgentIds.length === 0 || c.assignedAgentIds.includes(currentUser.id));
    }, [campaigns, currentUser]);

    const handleSave = (updatedCampaign: Campaign) => {
        onSaveCampaign(updatedCampaign);
        setIsModalOpen(false);
        setSelectedCampaign(null);
    };

    const handleDelete = (id: string) => {
        if(window.confirm("Are you sure you want to delete this campaign?")) {
            onDeleteCampaign(id);
        }
    };

    const handleCreateCampaign = () => {
        const newCampaign: Campaign = {
            id: `temp-${Date.now()}`,
            name: 'New Campaign',
            status: 'Draft',
            sent: 0, opens: 0, clicks: 0, replies: 0, conversions: 0,
            createdDate: new Date().toISOString().split('T')[0],
            steps: [],
            prospectIds: [],
            prospectListIds: [],
            assignedAgentIds: [],
            schedule: { timezone: 'UTC', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], startTime: '09:00', endTime: '17:00', useProspectTimezone: false },
            config: { dailyLimit: 50, stopOnReply: true, trackOpens: true, trackClicks: true, sendPattern: 'distributed' }
        };
        setSelectedCampaign(newCampaign);
        setIsModalOpen(true);
    };

    const handleEditCampaign = (campaign: Campaign) => {
        setSelectedCampaign(campaign);
        setIsModalOpen(true);
    };

    const handleSaveTemplate = (template: Template) => {
        setTemplates(prev => {
            const existing = prev.findIndex(t => t.id === template.id);
            if (existing >= 0) {
                const updated = [...prev];
                updated[existing] = template;
                return updated;
            }
            return [...prev, template];
        });
    };

    const handleDeleteTemplate = (id: string) => {
        if (window.confirm("Delete this template?")) {
            setTemplates(prev => prev.filter(t => t.id !== id));
            addToast("Template deleted.", "success");
        }
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {isTemplateManagerOpen && (
                <TemplateManagerModal
                    templates={templates}
                    onSave={handleSaveTemplate}
                    onDelete={handleDeleteTemplate}
                    onClose={() => setIsTemplateManagerOpen(false)}
                />
            )}
            {isModalOpen && selectedCampaign && (
                <CampaignBuilderModal
                    campaign={selectedCampaign}
                    prospects={prospects}
                    prospectLists={prospectLists}
                    templates={templates}
                    onClose={() => setIsModalOpen(false)}
                    onSave={handleSave}
                    onSaveTemplate={handleSaveTemplate}
                    users={users}
                    currentUser={currentUser}
                    setProspects={setProspects}
                />
            )}

            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100">Campaigns</h1>
                    <p className="mt-1 text-gray-600 dark:text-slate-400">Manage your outreach sequences and track performance.</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setIsTemplateManagerOpen(true)}>
                        <FileText className="h-5 w-5 mr-2" />
                        Manage Templates
                    </Button>
                    <Button onClick={handleCreateCampaign}>
                        <PlusCircle className="h-5 w-5 mr-2" />
                        New Campaign
                    </Button>
                </div>
            </div>

            <CampaignWorkflow />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {visibleCampaigns.map(campaign => {
                    const assignedAgents = users.filter(u => (campaign.assignedAgentIds || []).includes(u.id));
                    
                    return (
                        <Card key={campaign.id} className="flex flex-col">
                            <CardHeader>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <CardTitle className="text-lg">{campaign.name}</CardTitle>
                                        <CardDescription className="mt-1 text-xs">Created: {campaign.createdDate}</CardDescription>
                                    </div>
                                    <Badge variant={campaign.status === 'Active' ? 'success' : campaign.status === 'Completed' ? 'secondary' : 'warning'}>
                                        {campaign.status}
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="flex-grow space-y-4">
                                <div className="grid grid-cols-2 gap-4 text-center">
                                    <div className="bg-slate-50 dark:bg-slate-800 p-2 rounded">
                                        <p className="text-xs text-slate-500">Sent</p>
                                        <p className="font-bold">{campaign.sent}</p>
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-800 p-2 rounded">
                                        <p className="text-xs text-slate-500">Open Rate</p>
                                        <p className="font-bold text-blue-600">{campaign.sent > 0 ? Math.round((campaign.opens / campaign.sent) * 100) : 0}%</p>
                                    </div>
                                </div>
                                <div className="text-sm text-slate-600 dark:text-slate-400">
                                    <p><strong>Steps:</strong> {campaign.steps.length}</p>
                                    <p><strong>Prospects:</strong> {campaign.prospectIds.length + campaign.prospectListIds.reduce((acc, listId) => acc + (prospectLists.find(l => l.id === listId)?.prospectIds.length || 0), 0)}</p>
                                </div>
                                {assignedAgents.length > 0 && (
                                    <div className="flex items-center mt-2">
                                        <span className="text-xs text-slate-500 mr-2">Team:</span>
                                        <div className="flex -space-x-2">
                                            {assignedAgents.map(agent => (
                                                <div key={agent.id} title={agent.name} style={{ backgroundColor: agent.avatarColor }} className="w-6 h-6 rounded-full flex items-center justify-center text-white font-bold text-[10px] border-2 border-white dark:border-slate-800">
                                                    {agent.initials}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                            <CardFooter className="justify-between border-t pt-4 dark:border-slate-700">
                                <Button variant="ghost" size="sm" onClick={() => handleEditCampaign(campaign)}>
                                    <Edit className="h-4 w-4 mr-2" /> Edit
                                </Button>
                                <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(campaign.id)}>
                                    <Trash2 className="h-4 w-4 mr-2" /> Delete
                                </Button>
                            </CardFooter>
                        </Card>
                    );
                })}
                {visibleCampaigns.length === 0 && (
                    <div className="col-span-full text-center py-12 text-slate-500 bg-slate-50 dark:bg-slate-800/50 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700">
                        <p>No campaigns found.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Campaigns;
