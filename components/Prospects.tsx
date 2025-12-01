
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { Prospect, ProspectList, Deal, Product, ProspectStatus, DealLineItem, NewProspectData, ConfidenceScore, DealStatus, User, Note } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useToasts } from '../contexts/ToastContext';
import { usePermissions } from '../contexts/PermissionContext';
import { generateProspectIntelligence, generateNextSteps } from '../services/aiService';
import Skeleton from './ui/Skeleton';
import { databaseService } from '../services/databaseService';
import { Search, PlusCircle, X, Sparkles, Loader2, Lightbulb, CheckCircle, FileUp, FileDown, Trash2, LayoutGrid, List, MoreVertical, TrendingUp, TrendingDown, Minus, Check, BrainCircuit, Zap, Key, MessageSquare, Newspaper, DollarSign, Building, Edit, GripVertical, Phone, FileText, Mail, Calendar, User as UserIcon, FolderPlus } from 'lucide-react';

const confidenceScoreMap: Record<ConfidenceScore, number> = { 'High': 8, 'Medium': 5, 'Low': 2 };

const formatCurrency = (value: number) => {
    if (isNaN(value)) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(value);
};

const DealBuilderModal: React.FC<{
    prospect: Prospect;
    dealToEdit: Deal | null;
    products: Product[];
    onSave: (deal: Omit<Deal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => void;
    onClose: () => void;
}> = ({ prospect, dealToEdit, products, onSave, onClose }) => {
    const [name, setName] = useState(dealToEdit?.name || `${prospect.company} - New Deal`);
    const [status, setStatus] = useState<Deal['status']>(dealToEdit?.status || 'Proposal');
    const [lineItems, setLineItems] = useState<DealLineItem[]>(dealToEdit?.lineItems || []);

    const handleAddProduct = (productId: string) => {
        if (!productId) return;
        const product = products.find(p => p.id === productId);
        if (product && !lineItems.find(li => li.productId === productId)) {
            setLineItems([...lineItems, {
                id: `new-li-${Date.now()}`,
                productId: product.id,
                name: product.name,
                basePrice: product.basePrice,
                commissionRate: product.commissionRate,
                billingType: product.billingType,
            }]);
        }
    };
    
    const handleLineItemChange = (itemId: string, field: 'negotiatedCommissionRate' | 'discountRate', value: string) => {
        const numericValue = parseFloat(value) || 0;
        setLineItems(prev => prev.map(item => {
            if (item.id === itemId) {
                if (field === 'negotiatedCommissionRate') {
                    return { ...item, negotiatedCommissionRate: numericValue / 100 };
                }
                if (field === 'discountRate') {
                    return { ...item, discountRate: numericValue };
                }
            }
            return item;
        }));
    };

    const handleRemoveLineItem = (itemId: string) => {
        setLineItems(prev => prev.filter(item => item.id !== itemId));
    };

    const totals = useMemo(() => {
        return lineItems.reduce((acc, item) => {
            const commission = item.negotiatedCommissionRate ?? item.commissionRate;
            const discount = item.discountRate ?? 0;
            const totalPrice = item.basePrice * (1 + commission);
            const discountedPrice = totalPrice * (1 - (discount / 100));
            const agentCommission = discountedPrice - item.basePrice;
            const customerSavings = totalPrice - discountedPrice;

            if (item.billingType === 'Monthly') {
                acc.totalMonthlyBasePrice += item.basePrice;
                acc.totalMonthlyPrice += totalPrice;
                acc.totalMonthlyDiscountedPrice += discountedPrice;
                acc.totalMonthlyAgentCommission += agentCommission;
                acc.totalMonthlySavings += customerSavings;
            } else {
                acc.totalOneTimeBasePrice += item.basePrice;
                acc.totalOneTimePrice += totalPrice;
                acc.totalOneTimeDiscountedPrice += discountedPrice;
                acc.totalOneTimeAgentCommission += agentCommission;
                acc.totalOneTimeSavings += customerSavings;
            }

            return acc;
        }, { 
            totalMonthlyBasePrice: 0, totalMonthlyPrice: 0, totalMonthlyDiscountedPrice: 0, totalMonthlyAgentCommission: 0, totalMonthlySavings: 0,
            totalOneTimeBasePrice: 0, totalOneTimePrice: 0, totalOneTimeDiscountedPrice: 0, totalOneTimeAgentCommission: 0, totalOneTimeSavings: 0
        });
    }, [lineItems]);

    const handleSave = () => {
        onSave({ id: dealToEdit?.id, prospectId: prospect.id, name, status, lineItems });
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-6xl max-h-[95vh] flex flex-col shadow-2xl">
                <CardHeader className="flex flex-row items-center justify-between border-b dark:border-slate-700 py-4 bg-slate-50/50 dark:bg-slate-900/50">
                    <div>
                        <CardTitle className="text-xl">{dealToEdit ? 'Edit Deal' : 'Create New Deal'}</CardTitle>
                        <CardDescription>Negotiating terms for {prospect.name} at {prospect.company}</CardDescription>
                    </div>
                     <div className="flex items-center gap-2">
                        <Button onClick={handleSave} className="shadow-md"><Check className="h-4 w-4 mr-2"/>Save Deal</Button>
                        <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5"/></Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6 overflow-y-auto p-6 bg-slate-50/30 dark:bg-slate-950/30">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                         <div className="md:col-span-2">
                             <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Deal Name</label>
                             <input value={name} onChange={e => setName(e.target.value)} className="w-full p-2.5 mt-1.5 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500"/>
                         </div>
                         <div>
                             <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Pipeline Stage</label>
                             <select value={status} onChange={e => setStatus(e.target.value as Deal['status'])} className="w-full p-2.5 mt-1.5 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500"><option>Proposal</option><option>Negotiating</option><option>Won</option><option>Lost</option></select>
                         </div>
                    </div>
                    
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2"><List className="h-4 w-4"/> Line Items</h4>
                            <div className="relative">
                                <select 
                                    onChange={e => { handleAddProduct(e.target.value); e.target.value = ''; }} 
                                    className="pl-3 pr-8 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                                >
                                    <option value="">+ Add Product</option>
                                    {products.filter(p => !lineItems.find(li => li.productId === p.id)).map(p => <option key={p.id} value={p.id} className="text-slate-900 bg-white">{p.name}</option>)}
                                </select>
                                <PlusCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-100 pointer-events-none" />
                            </div>
                        </div>
                        
                        <div className="overflow-x-auto">
                            {lineItems.length === 0 ? (
                                <div className="text-center py-16">
                                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                                        <LayoutGrid className="h-8 w-8"/>
                                    </div>
                                    <p className="text-slate-500 font-medium">No products added yet.</p>
                                    <p className="text-sm text-slate-400 mt-1">Select a product from the dropdown above to start building this deal.</p>
                                </div>
                            ) : (
                               <table className="min-w-full text-sm divide-y divide-slate-200 dark:divide-slate-700">
                                    <thead className="bg-slate-50 dark:bg-slate-800">
                                        <tr>
                                            <th className="p-3 pl-4 font-semibold text-left text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Product / Service</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Base Price</th>
                                            <th className="p-3 text-center font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 w-32">Commission %</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">List Price</th>
                                            <th className="p-3 text-center font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 w-32">Discount %</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-green-50/50 dark:bg-green-900/10">Final Price</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Agent Comm.</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Sys. Rate</th>
                                            <th className="p-3 text-right font-semibold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Savings</th>
                                            <th className="p-3 w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-900">
                                        {lineItems.map(item => {
                                            const commission = item.negotiatedCommissionRate ?? item.commissionRate;
                                            const discount = item.discountRate ?? 0;
                                            const totalPrice = item.basePrice * (1 + commission);
                                            const discountedPrice = totalPrice * (1 - (discount / 100));
                                            const agentCommission = discountedPrice - item.basePrice;
                                            const sysRate = item.basePrice > 0 ? (agentCommission / item.basePrice) * 100 : 0;
                                            const customerSavings = totalPrice - discountedPrice;
                                            return (
                                                <tr key={item.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                    <td className="p-3 pl-4">
                                                        <p className="font-bold text-slate-800 dark:text-slate-200">{item.name}</p>
                                                        <p className="text-xs text-slate-500">{item.billingType}</p>
                                                    </td>
                                                    <td className="p-3 text-right tabular-nums text-slate-600 dark:text-slate-400">{formatCurrency(item.basePrice)}</td>
                                                    <td className="p-3 text-center">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <input 
                                                                type="number" 
                                                                min="0"
                                                                max="100"
                                                                value={Math.round((item.negotiatedCommissionRate ?? item.commissionRate) * 100)} 
                                                                onChange={e => handleLineItemChange(item.id, 'negotiatedCommissionRate', e.target.value)}
                                                                className="w-16 p-1 border border-slate-300 dark:border-slate-600 rounded text-center bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none text-xs font-bold"
                                                            />
                                                            <span className="text-slate-400">%</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right tabular-nums font-medium text-slate-500 line-through decoration-slate-400">{formatCurrency(totalPrice)}</td>
                                                    <td className="p-3 text-center">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <input 
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                value={item.discountRate ?? 0}
                                                                onChange={e => handleLineItemChange(item.id, 'discountRate', e.target.value)}
                                                                className="w-16 p-1 border border-slate-300 dark:border-slate-600 rounded text-center bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none text-xs font-bold text-green-600 dark:text-green-400"
                                                            />
                                                            <span className="text-slate-400">%</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right tabular-nums font-bold text-green-700 dark:text-green-400 bg-green-50/50 dark:bg-green-900/10">{formatCurrency(discountedPrice)}</td>
                                                    <td className={`p-3 text-right tabular-nums font-medium ${agentCommission < 0 ? 'text-red-600' : 'text-slate-700 dark:text-slate-300'}`}>{formatCurrency(agentCommission)}</td>
                                                    <td className="p-3 text-right tabular-nums font-medium text-slate-600 dark:text-slate-400">{sysRate.toFixed(2)}%</td>
                                                    <td className="p-3 text-right tabular-nums font-medium text-green-600 dark:text-green-400">
                                                        {customerSavings > 0 ? formatCurrency(customerSavings) : '-'}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <button onClick={() => handleRemoveLineItem(item.id)} className="p-1.5 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors">
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                    <tfoot className="bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700">
                                        <tr>
                                            <td className="p-4 pl-4 text-right font-bold text-slate-600 dark:text-slate-300 uppercase text-xs" colSpan={5}>Totals (Monthly)</td>
                                            <td className="p-4 text-right font-bold text-lg text-green-700 dark:text-green-400 bg-green-100/30 dark:bg-green-900/20">{formatCurrency(totals.totalMonthlyDiscountedPrice)}</td>
                                            <td className="p-4 text-right font-bold text-slate-700 dark:text-slate-300">{formatCurrency(totals.totalMonthlyAgentCommission)}</td>
                                            <td className="p-4 text-right font-bold text-slate-600 dark:text-slate-400">{totals.totalMonthlyBasePrice > 0 ? ((totals.totalMonthlyAgentCommission / totals.totalMonthlyBasePrice) * 100).toFixed(2) : '0.00'}%</td>
                                            <td className="p-4 text-right font-bold text-green-600 dark:text-green-400">{formatCurrency(totals.totalMonthlySavings)}</td>
                                            <td></td>
                                        </tr>
                                        {totals.totalOneTimePrice > 0 && (
                                            <tr>
                                                <td className="p-4 pl-4 text-right font-bold text-slate-600 dark:text-slate-300 uppercase text-xs" colSpan={5}>Totals (One-time)</td>
                                                <td className="p-4 text-right font-bold text-lg text-green-700 dark:text-green-400 bg-green-100/30 dark:bg-green-900/20">{formatCurrency(totals.totalOneTimeDiscountedPrice)}</td>
                                                <td className="p-4 text-right font-bold text-slate-700 dark:text-slate-300">{formatCurrency(totals.totalOneTimeAgentCommission)}</td>
                                                <td className="p-4 text-right font-bold text-slate-600 dark:text-slate-400">{totals.totalOneTimeBasePrice > 0 ? ((totals.totalOneTimeAgentCommission / totals.totalOneTimeBasePrice) * 100).toFixed(2) : '0.00'}%</td>
                                                <td className="p-4 text-right font-bold text-green-600 dark:text-green-400">{formatCurrency(totals.totalOneTimeSavings)}</td>
                                                <td></td>
                                            </tr>
                                        )}
                                    </tfoot>
                                </table>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

const AddProspectModal: React.FC<{
    onSave: (data: NewProspectData) => void;
    onClose: () => void;
}> = ({ onSave, onClose }) => {
    const [name, setName] = useState('');
    const [company, setCompany] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [title, setTitle] = useState('');
    const [status, setStatus] = useState<ProspectStatus>('New');
    const [tags, setTags] = useState('');
    const { addToast } = useToasts();

    const handleSave = () => {
        if (!name.trim() || !company.trim() || !email.trim()) {
            addToast('Name, Company, and Email are required.', 'error');
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            addToast('Please enter a valid email address.', 'error');
            return;
        }

        onSave({
            name,
            company,
            email,
            phone,
            title,
            status,
            tags: tags.split(',').map(t => t.trim()).filter(Boolean),
            source: 'Manual Entry'
        });
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <CardHeader>
                    <CardTitle>Add New Prospect</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label>Full Name*</label><input value={name} onChange={e => setName(e.target.value)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                        <div><label>Company*</label><input value={company} onChange={e => setCompany(e.target.value)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    </div>
                     <div><label>Email*</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                     <div className="grid grid-cols-2 gap-4">
                        <div><label>Phone</label><input value={phone} onChange={e => setPhone(e.target.value)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                        <div><label>Title</label><input value={title} onChange={e => setTitle(e.target.value)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div><label>Status</label><select value={status} onChange={e => setStatus(e.target.value as ProspectStatus)} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"><option>New</option><option>Contacted</option><option>Engaged</option><option>Meeting</option><option>Closed</option></select></div>
                        <div><label>Tags</label><input value={tags} onChange={e => setTags(e.target.value)} placeholder="tag1, tag2" className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Add Prospect</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

const CreateListModal: React.FC<{
    onSave: (name: string) => void;
    onClose: () => void;
}> = ({ onSave, onClose }) => {
    const [name, setName] = useState('');
    
    const handleSubmit = () => {
        if (name.trim()) onSave(name);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle>Create New List</CardTitle>
                </CardHeader>
                <CardContent>
                    <label className="text-sm font-medium">List Name</label>
                    <input 
                        value={name} 
                        onChange={e => setName(e.target.value)} 
                        placeholder="e.g. Q4 High Value Targets"
                        className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                    />
                </CardContent>
                <CardFooter className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSubmit}>Create List</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

const ProspectDetailPanel: React.FC<{
    prospect: Prospect | null;
    deals: Deal[];
    onClose: () => void;
    onEnrich: (prospectId: string) => Promise<void>;
    onOpenDealModal: (deal: Deal | null) => void;
    onDeleteDeal: (dealId: string) => void;
    onReorderDeals: (reorderedDeals: Deal[]) => void;
    currentUser: User;
    onUpdateProspect: (prospect: Prospect) => void;
}> = ({ prospect, deals, onClose, onEnrich, onOpenDealModal, onDeleteDeal, onReorderDeals, currentUser, onUpdateProspect }) => {
    const { addToast } = useToasts();
    const [isEnriching, setIsEnriching] = useState(false);
    const [nextSteps, setNextSteps] = useState<{title: string, rationale: string}[]>([]);
    const [isGeneratingSteps, setIsGeneratingSteps] = useState(false);
    const [panelTab, setPanelTab] = useState<'intelligence' | 'deals'>('intelligence');
    const [expandedInsights, setExpandedInsights] = useState<Set<string>>(new Set(['style']));
    const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
    const [newNoteContent, setNewNoteContent] = useState('');
    const [editingNote, setEditingNote] = useState<{ id: string; content: string } | null>(null);

    const handleEnrich = async () => {
        if (!prospect) return;
        setIsEnriching(true);
        try {
            await onEnrich(prospect.id);
        } finally {
            setIsEnriching(false);
        }
    };
    
    const handleGenerateNextSteps = useCallback(async () => {
        if (prospect) {
            setIsGeneratingSteps(true);
            setNextSteps([]);
            try {
                const steps = await generateNextSteps(prospect);
                setNextSteps(steps);
            } catch(e) {
                addToast("Could not generate next steps.", "error");
            } finally {
                setIsGeneratingSteps(false);
            }
        }
    }, [prospect, addToast]);
    
    const handleAddNote = () => {
        if (!prospect || !newNoteContent.trim()) return;
        const newNote: Note = {
            id: `note-${Date.now()}`,
            content: newNoteContent.trim(),
            createdAt: new Date().toISOString(),
            authorId: currentUser.id,
            authorName: currentUser.name,
        };
        const updatedProspect = { ...prospect, notes: [newNote, ...(prospect.notes || [])] };
        onUpdateProspect(updatedProspect);
        setNewNoteContent('');
    };

    const handleSaveEditNote = () => {
        if (!prospect || !editingNote) return;
        const updatedProspect = {
            ...prospect,
            notes: (prospect.notes || []).map(note => note.id === editingNote.id ? { ...note, content: editingNote.content } : note)
        };
        onUpdateProspect(updatedProspect);
        setEditingNote(null);
    };

    const handleDeleteNote = (noteId: string) => {
        if (!prospect || !window.confirm("Are you sure you want to delete this note?")) return;
        const updatedProspect = {
            ...prospect,
            notes: (prospect.notes || []).filter(note => note.id !== noteId)
        };
        onUpdateProspect(updatedProspect);
    };

    useEffect(() => {
        if (prospect?.isEnriched) {
            handleGenerateNextSteps();
        } else {
            setNextSteps([]);
        }
    }, [prospect, handleGenerateNextSteps]);
    
    useEffect(() => {
        setPanelTab('intelligence');
    }, [prospect?.id]);

    if (!prospect) return null;
    
    const prospectDeals = deals.filter(d => d.prospectId === prospect.id);
    const insightItems = [
        { id: 'style', icon: MessageSquare, title: 'Communication Style', content: prospect.aiAnalysis?.communicationStyle },
        { id: 'motivations', icon: Key, title: 'Key Motivations', content: prospect.aiAnalysis?.motivations?.join(', ') },
        { id: 'painPoints', icon: Zap, title: 'Potential Pain Points', content: prospect.aiAnalysis?.painPoints?.join(', ') },
        { id: 'company', icon: Building, title: 'Company Intelligence', content: prospect.companyDetails?.description },
        { id: 'news', icon: Newspaper, title: 'Recent News', content: Array.isArray(prospect.recentNews) ? prospect.recentNews.join('\n') : prospect.recentNews },
    ];
    
    const interactionIcons: Record<string, React.ElementType> = {
        Email: Mail,
        Call: Phone,
        Meeting: Calendar,
        'Live Call Practice': Phone,
    };
    
    const calculateDealTotal = (deal: Deal): number => {
        return deal.lineItems.reduce((sum, item) => {
            const commission = item.negotiatedCommissionRate ?? item.commissionRate;
            const discount = item.discountRate ?? 0;
            const totalPrice = item.basePrice * (1 + commission);
            const discountedPrice = totalPrice * (1 - (discount / 100));
            return sum + discountedPrice;
        }, 0);
    };

    const getDealStatusBadgeVariant = (status: DealStatus) => ({
        'Proposal': 'secondary' as const,
        'Negotiating': 'primary' as const,
        'Won': 'success' as const,
        'Lost': 'destructive' as const,
    }[status] || 'secondary');
    
    const handleDelete = (dealId: string) => {
        if (window.confirm('Are you sure you want to delete this deal?')) {
            onDeleteDeal(dealId);
        }
    };

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, dealId: string) => {
        setDraggedDealId(dealId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetDealId: string) => {
        e.preventDefault();
        if (!draggedDealId || draggedDealId === targetDealId) {
            setDraggedDealId(null);
            return;
        }

        const reordered = Array.from(prospectDeals);
        const draggedIndex = reordered.findIndex((d: Deal) => d.id === draggedDealId);
        const targetIndex = reordered.findIndex((d: Deal) => d.id === targetDealId);

        if (draggedIndex === -1 || targetIndex === -1) return;

        const [removed] = reordered.splice(draggedIndex, 1);
        reordered.splice(targetIndex, 0, removed);
        
        onReorderDeals(reordered);
        setDraggedDealId(null);
    };


    return (
        <div className="fixed top-0 right-0 h-full w-full max-w-sm bg-white dark:bg-slate-900 shadow-2xl z-40 transform transition-transform translate-x-0 border-l border-slate-200 dark:border-slate-700 flex flex-col">
            <header className="p-4 border-b dark:border-slate-700 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4"><div style={{backgroundColor: prospect.avatarColor}} className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-lg">{prospect.initials}</div><div><h2 className="text-lg font-bold">{prospect.name}</h2><p className="text-sm text-slate-500">{prospect.title} @ {prospect.company}</p></div></div>
                <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5"/></Button>
            </header>
             <div className="p-2 border-b dark:border-slate-700"><div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button onClick={() => setPanelTab('intelligence')} className={`flex-1 capitalize text-sm font-semibold py-1.5 rounded-md ${panelTab === 'intelligence' ? 'bg-white dark:bg-slate-900 shadow' : ''}`}>Intelligence</button>
                <button onClick={() => setPanelTab('deals')} className={`flex-1 capitalize text-sm font-semibold py-1.5 rounded-md ${panelTab === 'deals' ? 'bg-white dark:bg-slate-900 shadow' : ''}`}>Deals ({prospectDeals.length})</button>
            </div></div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {panelTab === 'intelligence' && (
                    <>
                        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><Lightbulb className="h-5 w-5 text-blue-500"/>AI-Suggested Next Steps</CardTitle></CardHeader><CardContent>
                           {isGeneratingSteps ? <Skeleton className="h-20 w-full"/> : nextSteps.length > 0 ? <ul className="list-disc pl-5 space-y-2 text-sm">{nextSteps.map((step, i) => <li key={i}><strong>{step.title}:</strong> {step.rationale}</li>)}</ul> : <Button onClick={handleGenerateNextSteps} disabled={isGeneratingSteps} className="w-full"><Sparkles className="h-4 w-4 mr-2"/>Generate Next Best Action</Button>}
                        </CardContent></Card>
                        
                        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2">At a Glance</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-4">
                           <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-center"><p className="text-sm font-semibold">Decision Authority</p><p className="text-2xl font-bold">{prospect.decisionAuthorityScore || 'N/A'}/10</p></div>
                           <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-center"><p className="text-sm font-semibold">Confidence</p><p className={`text-2xl font-bold flex items-center justify-center gap-1 ${prospect.confidenceScore === 'High' ? 'text-green-500' : prospect.confidenceScore === 'Medium' ? 'text-amber-500' : 'text-red-500'}`}><Check className="h-6 w-6"/>{prospect.confidenceScore}</p></div>
                        </CardContent></Card>
                        
                        <Card>
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><UserIcon className="h-5 w-5 text-blue-500"/>Agent Notes</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <div className="space-y-2">
                                    <textarea value={newNoteContent} onChange={e => setNewNoteContent(e.target.value)} placeholder="Add a new note..." rows={3} className="w-full p-2 border rounded bg-white dark:bg-slate-800 text-sm"/>
                                    <Button onClick={handleAddNote} size="sm" disabled={!newNoteContent.trim()} className="w-full">Add Note</Button>
                                </div>
                                <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                                    {(prospect.notes || []).length > 0 ? (prospect.notes || []).map(note => (
                                        <div key={note.id} className="text-sm border-b last:border-b-0 border-slate-200 dark:border-slate-700 pb-3 last:pb-0">
                                            <div className="flex justify-between items-center text-xs text-slate-500 mb-1">
                                                <span>{note.authorName}</span>
                                                <span>{new Date(note.createdAt).toLocaleString()}</span>
                                            </div>
                                            {editingNote?.id === note.id ? (
                                                <div className="space-y-2">
                                                    <textarea value={editingNote.content} onChange={e => setEditingNote({...editingNote, content: e.target.value})} rows={3} className="w-full p-2 border rounded bg-white dark:bg-slate-700 text-sm"/>
                                                    <div className="flex gap-2">
                                                         <Button onClick={handleSaveEditNote} size="sm">Save</Button>
                                                         <Button onClick={() => setEditingNote(null)} size="sm" variant="secondary">Cancel</Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                 <>
                                                    <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{note.content}</p>
                                                    {note.authorId === currentUser.id && (
                                                        <div className="flex gap-1 mt-1">
                                                             <Button onClick={() => setEditingNote({id: note.id, content: note.content})} size="sm" variant="ghost" className="h-6 px-1 text-xs">Edit</Button>
                                                             <Button onClick={() => handleDeleteNote(note.id)} size="sm" variant="ghost" className="h-6 px-1 text-xs text-red-500 hover:text-red-600">Delete</Button>
                                                        </div>
                                                    )}
                                                 </>
                                            )}
                                        </div>
                                    )) : <p className="text-sm text-slate-500 text-center py-2">No notes yet.</p>}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><FileText className="h-5 w-5 text-blue-500"/>Interaction History</CardTitle></CardHeader>
                            <CardContent className="space-y-3 max-h-48 overflow-y-auto pr-2">
                                {(prospect.contactHistory || []).length > 0 ? (
                                    prospect.contactHistory?.map((item, index) => {
                                        const Icon = interactionIcons[item.type] || FileText;
                                        return (
                                            <div key={index} className="text-sm border-b last:border-b-0 border-slate-200 dark:border-slate-700 pb-2 last:pb-0">
                                                <div className="flex justify-between items-center">
                                                    <p className="font-semibold flex items-center gap-2"><Icon className="h-4 w-4 text-slate-500"/>{item.type}</p>
                                                    <p className="text-xs text-slate-500">{item.date}</p>
                                                </div>
                                                <p>{item.outcome}</p>
                                                {item.aiInsight && <p className="text-xs text-slate-500 mt-1 italic"><strong>AI Insight:</strong> {item.aiInsight}</p>}
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="text-sm text-slate-500">No interaction history recorded.</p>
                                )}
                            </CardContent>
                        </Card>
                       
                        <Card><CardHeader><CardTitle className="text-base flex items-center gap-2"><BrainCircuit className="h-5 w-5 text-blue-500"/>AI-Powered Intelligence</CardTitle></CardHeader><CardContent className="space-y-2">
                           {insightItems.map(item => item.content ? (
                               <div key={item.id} className="text-sm border-b last:border-b-0 border-slate-200 dark:border-slate-700 pb-2 last:pb-0">
                                   <button className="w-full flex justify-between items-center font-semibold" onClick={() => setExpandedInsights(p => { const n = new Set(p); n.has(item.id) ? n.delete(item.id) : n.add(item.id); return n; })}>
                                        <span className="flex items-center gap-2"><item.icon className="h-4 w-4"/>{item.title}</span>
                                        {expandedInsights.has(item.id) ? <Minus className="h-4 w-4"/> : <PlusCircle className="h-4 w-4"/>}
                                   </button>
                                   {expandedInsights.has(item.id) && <p className="mt-1 pl-6 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{item.content}</p>}
                               </div>
                           ) : null)}
                        </CardContent></Card>
                    </>
                )}
                 {panelTab === 'deals' && (
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle className="text-base">Deals</CardTitle>
                            <Button size="sm" onClick={() => onOpenDealModal(null)}>
                                <PlusCircle className="h-4 w-4 mr-2"/>Create New Deal
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-2">
                        {prospectDeals.length > 0 ? prospectDeals.map(deal => (
                            <div 
                                key={deal.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, deal.id)}
                                onDrop={(e) => handleDrop(e, deal.id)}
                                onDragOver={(e) => e.preventDefault()}
                                className={`w-full p-3 bg-slate-50 dark:bg-slate-800/50 rounded-md transition-all flex items-center gap-2 ${draggedDealId === deal.id ? 'opacity-50' : 'opacity-100'}`}>
                                <GripVertical className="h-5 w-5 text-slate-400 cursor-move shrink-0" />
                                <div className="flex-grow cursor-pointer" onClick={() => onOpenDealModal(deal)}>
                                    <div className="flex justify-between items-center">
                                       <p className="font-semibold">{deal.name}</p>
                                       <Badge variant={getDealStatusBadgeVariant(deal.status)}>{deal.status}</Badge>
                                   </div>
                                   <div className="flex justify-between items-center mt-1 text-sm">
                                       <p className="text-slate-500">{deal.lineItems.length} line item(s)</p>
                                       <p className="font-bold text-slate-800 dark:text-slate-200">{formatCurrency(calculateDealTotal(deal))}</p>
                                   </div>
                                </div>
                                <div className="flex items-center shrink-0">
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onOpenDealModal(deal)}><Edit className="h-4 w-4"/></Button>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={(e) => { e.stopPropagation(); handleDelete(deal.id); }}><Trash2 className="h-4 w-4"/></Button>
                                </div>
                            </div>
                        )) : <p className="text-sm text-slate-500 text-center py-4">No deals added for this prospect yet.</p>}
                    </CardContent></Card>
                )}
            </div>
            <footer className="p-4 border-t dark:border-slate-700 shrink-0">
                <div className="flex justify-between items-center">
                    <p className="text-xs text-slate-500">Data sources: Gemini AI, Google Search</p>
                    <Button variant="secondary" onClick={handleEnrich} disabled={isEnriching}>
                        {isEnriching ? <Loader2 className="h-4 w-4 mr-2 animate-spin"/> : <Sparkles className="h-4 w-4 mr-2" />}
                        {isEnriching ? 'Refreshing...' : 'Refresh Data'}
                    </Button>
                </div>
            </footer>
        </div>
    );
};

const ProspectCard: React.FC<{
    prospect: Prospect;
    onClick: () => void;
}> = ({ prospect, onClick }) => {
    const confidence = {
        'High': { icon: TrendingUp, color: 'text-green-500' },
        'Medium': { icon: Minus, color: 'text-amber-500' },
        'Low': { icon: TrendingDown, color: 'text-red-500' }
    }[prospect.confidenceScore];

    return (
        <div onClick={onClick} className="p-3 bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 cursor-pointer hover:shadow-md hover:border-blue-500 dark:hover:border-blue-500 transition-shadow">
            <div className="flex items-center gap-3 mb-2">
                <div style={{ backgroundColor: prospect.avatarColor }} className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-white font-bold text-sm">
                    {prospect.initials}
                </div>
                <div>
                    <p className="font-semibold text-sm leading-tight">{prospect.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{prospect.company}</p>
                </div>
            </div>
            <div className="flex items-center justify-between mt-3 text-xs">
                <div className={`flex items-center gap-1 font-semibold ${confidence.color}`}>
                    <confidence.icon className="h-4 w-4" />
                    {prospect.confidenceScore}
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                    {prospect.tags.slice(0, 2).map(tag => (
                        <Badge key={tag} variant="secondary" className="px-1.5 py-0.5 text-[10px]">{tag}</Badge>
                    ))}
                </div>
            </div>
        </div>
    );
};

const ProspectBoardView: React.FC<{
    prospects: Prospect[];
    onProspectClick: (prospect: Prospect) => void;
    onProspectStatusChange: (prospectId: string, newStatus: ProspectStatus) => void;
}> = ({ prospects, onProspectClick, onProspectStatusChange }) => {
    const statuses: ProspectStatus[] = ['New', 'Contacted', 'Engaged', 'Meeting', 'Closed'];
    const [dragOverStatus, setDragOverStatus] = useState<ProspectStatus | null>(null);

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, prospectId: string) => {
        e.dataTransfer.setData("prospectId", prospectId);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>, status: ProspectStatus) => {
        e.preventDefault();
        setDragOverStatus(status);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOverStatus(null);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>, newStatus: ProspectStatus) => {
        e.preventDefault();
        const prospectId = e.dataTransfer.getData("prospectId");
        if (prospectId) {
            onProspectStatusChange(prospectId, newStatus);
        }
        setDragOverStatus(null);
    };

    const statusColors: Record<ProspectStatus, string> = {
        New: 'border-slate-400',
        Contacted: 'border-blue-500',
        Engaged: 'border-amber-500',
        Meeting: 'border-purple-500',
        Closed: 'border-green-500',
    };

    return (
        <div className="flex gap-4 p-4 overflow-x-auto h-full">
            {statuses.map(status => (
                <div
                    key={status}
                    onDragOver={(e) => handleDragOver(e, status)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, status)}
                    className={`w-72 flex-shrink-0 rounded-lg transition-colors ${dragOverStatus === status ? 'bg-blue-50 dark:bg-blue-900/20' : 'bg-slate-100 dark:bg-slate-800/50'}`}
                >
                    <h3 className={`font-semibold p-3 border-t-4 ${statusColors[status]} rounded-t-lg`}>
                        {status}
                        <span className="ml-2 text-sm font-normal text-slate-500">
                            ({prospects.filter(p => p.status === status).length})
                        </span>
                    </h3>
                    <div className="p-2 space-y-2 overflow-y-auto h-[calc(100%-4rem)]">
                        {prospects
                            .filter(p => p.status === status)
                            .map(prospect => (
                                <div
                                    key={prospect.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, prospect.id)}
                                >
                                    <ProspectCard
                                        prospect={prospect}
                                        onClick={() => onProspectClick(prospect)}
                                    />
                                </div>
                            ))}
                    </div>
                </div>
            ))}
        </div>
    );
};


const ProspectsView: React.FC<{
    prospects: Prospect[]; setProspects: React.Dispatch<React.SetStateAction<Prospect[]>>;
    prospectLists: ProspectList[]; setProspectLists: React.Dispatch<React.SetStateAction<ProspectList[]>>;
    deals: Deal[]; setDeals: React.Dispatch<React.SetStateAction<Deal[]>>;
    products: Product[];
    currentUser: User;
}> = (props) => {
    const { prospects, setProspects, prospectLists, setProspectLists, deals, setDeals, products, currentUser } = props;
    const { addToast } = useToasts();
    const { create: canCreate } = usePermissions('Prospects');
    const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
    const [filters, setFilters] = useState({ keyword: '', status: 'All', confidence: 'All', tags: 'All' });
    const [detailedProspect, setDetailedProspect] = useState<Prospect | null>(null);
    const [isAddProspectModalOpen, setIsAddProspectModalOpen] = useState(false);
    const [isCreateListModalOpen, setIsCreateListModalOpen] = useState(false);
    const [dealModalState, setDealModalState] = useState<{ isOpen: boolean; deal: Deal | null; prospect: Prospect | null }>({ isOpen: false, deal: null, prospect: null });
    const [activeListId, setActiveListId] = useState<string>('all');
    const [selectedProspectIds, setSelectedProspectIds] = useState<Set<string>>(new Set());

    const filteredProspects = useMemo(() => {
        let listFiltered = activeListId === 'all' ? prospects : prospects.filter(p => prospectLists.find(l => l.id === activeListId)?.prospectIds.includes(p.id));
        return listFiltered.filter(p => {
            const keywordMatch = filters.keyword ? (p.name.toLowerCase().includes(filters.keyword.toLowerCase()) || p.company.toLowerCase().includes(filters.keyword.toLowerCase())) : true;
            const statusMatch = filters.status === 'All' || p.status === filters.status;
            const confidenceMatch = filters.confidence === 'All' || p.confidenceScore === filters.confidence;
            const tagsMatch = filters.tags === 'All' || p.tags.includes(filters.tags);
            return keywordMatch && statusMatch && confidenceMatch && tagsMatch;
        });
    }, [prospects, prospectLists, filters, activeListId]);

    const handleSelectRow = (id: string, selected: boolean) => {
        setSelectedProspectIds(prev => {
            const next = new Set(prev);
            if (selected) next.add(id); else next.delete(id);
            return next;
        });
    };

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedProspectIds(new Set(filteredProspects.map(p => p.id)));
        } else {
            setSelectedProspectIds(new Set());
        }
    };

    const handleAddToList = (listId: string) => {
        const list = prospectLists.find(l => l.id === listId);
        if (!list) return;
        
        const currentIds = new Set(list.prospectIds);
        const newIds = Array.from(selectedProspectIds).filter(id => !currentIds.has(id));
        
        if (newIds.length === 0) {
            addToast("Selected prospects are already in this list.", "info");
            return;
        }

        setProspectLists(prev => prev.map(l => l.id === listId ? { ...l, prospectIds: [...l.prospectIds, ...newIds] } : l));
        addToast(`${newIds.length} prospects added to ${list.name}.`, "success");
        setSelectedProspectIds(new Set());
    };

    const handleEnrichProspect = useCallback(async (prospectId: string) => {
        const prospectToEnrich = prospects.find(p => p.id === prospectId);
        if(!prospectToEnrich) return;
        try {
            const { intelligence, sources } = await generateProspectIntelligence(prospectToEnrich);
            const updatedProspect = {
                ...prospectToEnrich, isEnriched: true,
                decisionAuthorityScore: intelligence.decisionAuthorityScore,
                aiAnalysis: { communicationStyle: intelligence.communicationStyle, motivations: intelligence.motivations, painPoints: intelligence.painPoints },
                companyDetails: { ...prospectToEnrich.companyDetails, description: intelligence.companyDescription },
                recentNews: Array.isArray(intelligence.recentNews) ? intelligence.recentNews : (typeof intelligence.recentNews === 'string' ? [intelligence.recentNews] : []),
                contactHistory: [...(intelligence.contactHistory || []), ...(prospectToEnrich.contactHistory || [])],
                groundingSources: sources,
            };
            setProspects(prev => prev.map(p => p.id === prospectId ? updatedProspect : p));
            databaseService.saveProspect(updatedProspect);
            if (detailedProspect?.id === prospectId) {
                 setDetailedProspect(updatedProspect);
            }
            addToast(`${prospectToEnrich.name} enriched!`, 'success');
        } catch (error) {
            console.error(error);
            addToast(`Failed to enrich ${prospectToEnrich.name}.`, 'error');
        }
    }, [prospects, setProspects, addToast, detailedProspect?.id]);

    const handleOpenDealModal = (prospect: Prospect, deal: Deal | null) => {
        setDealModalState({ isOpen: true, prospect, deal });
    };

    const handleCloseDealModal = () => {
        setDealModalState({ isOpen: false, deal: null, prospect: null });
    };
    
    const handleUpdateProspect = (updatedProspect: Prospect) => {
        setProspects(prev => prev.map(p => p.id === updatedProspect.id ? updatedProspect : p));
        databaseService.saveProspect(updatedProspect);
        if (detailedProspect?.id === updatedProspect.id) {
            setDetailedProspect(updatedProspect);
        }
    };

    const handleSaveDeal = useCallback(async (dealData: Omit<Deal, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
        let savedDeal: Deal;
        if(dealData.id) {
            const existingDeal = deals.find(d => d.id === dealData.id);
            if (!existingDeal) return;
            savedDeal = { ...existingDeal, ...dealData, updatedAt: new Date() };
            setDeals(prev => prev.map(d => d.id === dealData.id ? savedDeal : d));
        } else {
            savedDeal = { ...dealData, id: `deal-${Date.now()}`, createdAt: new Date(), updatedAt: new Date() } as Deal;
            setDeals(prev => [...prev, savedDeal]);
        }
        
        try {
            const success = await databaseService.saveDeal(savedDeal);
            if (success) {
                addToast(dealData.id ? 'Deal updated!' : 'Deal created!', 'success');
            } else {
                throw new Error("Database save failed");
            }
        } catch (e) {
            addToast('Failed to save deal to database.', 'error');
        }
    }, [deals, setDeals, addToast]);
    
    const handleDeleteDeal = useCallback(async (dealId: string) => {
        try {
            const success = await databaseService.deleteDeal(dealId);
            if (success) {
                setDeals(prev => prev.filter(d => d.id !== dealId));
                addToast('Deal deleted!', 'success');
            } else {
                throw new Error("Database delete failed");
            }
        } catch (e) {
            addToast('Failed to delete deal from database.', 'error');
        }
    }, [setDeals, addToast]);

    const handleReorderDeals = useCallback((reorderedDealsForProspect: Deal[]) => {
        const prospectIdToUpdate = reorderedDealsForProspect[0]?.prospectId;
        if (!prospectIdToUpdate) return;

        setDeals(currentDeals => {
            const unchangedDeals = currentDeals.filter(d => d.prospectId !== prospectIdToUpdate);
            const newDeals = [...unchangedDeals, ...reorderedDealsForProspect];
            // Persist reordered state if needed, though order usually isn't critical for backend unless specified
            // For now, we just update local state
            return newDeals;
        });
    }, [setDeals]);

    const handleAddProspect = (newProspectData: NewProspectData) => {
        if (prospects.some(p => p.email.toLowerCase() === newProspectData.email.toLowerCase())) {
            addToast(`Prospect with email ${newProspectData.email} already exists.`, 'error');
            return;
        }
        const name = newProspectData.name;
        const newProspect: Prospect = {
            id: `prospect-${Date.now()}-${Math.random()}`,
            name,
            initials: name.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2),
            avatarColor: `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`,
            ...newProspectData,
            lastContact: 'Never',
            lastContactDate: new Date(),
            isEnriched: false,
            confidenceScore: 'Low',
        };
        setProspects(prev => [newProspect, ...prev]);
        databaseService.saveProspect(newProspect);
        addToast('New prospect added!', 'success');
        setIsAddProspectModalOpen(false);
    };

    const handleCreateList = (name: string) => {
        const newList: ProspectList = {
            id: `list-${Date.now()}`,
            name,
            prospectIds: [],
            createdAt: new Date().toLocaleDateString(),
        };
        setProspectLists(prev => [...prev, newList]);
        databaseService.saveList(newList);
        setActiveListId(newList.id);
        addToast(`List "${name}" created.`, 'success');
        setIsCreateListModalOpen(false);
    };
    
    const handleProspectStatusChange = (prospectId: string, newStatus: ProspectStatus) => {
        const prospect = prospects.find(p => p.id === prospectId);
        if (prospect) {
            const updated = { ...prospect, status: newStatus, lastContactDate: new Date() };
            setProspects(prev => prev.map(p => p.id === prospectId ? updated : p));
            databaseService.saveProspect(updated);
            addToast('Prospect status updated!', 'info');
        }
    };

    const allTags = useMemo(() => [...new Set(prospects.flatMap(p => p.tags))], [prospects]);
    const getStatusBadgeVariant = (status: ProspectStatus) => ({'New':'secondary', 'Contacted':'primary', 'Engaged':'warning', 'Meeting':'purple', 'Closed':'success'}[status] || 'secondary') as any;
    const confidenceDisplay: Record<ConfidenceScore, { icon: React.ElementType, color: string }> = {
        'High': { icon: TrendingUp, color: 'text-green-500' },
        'Medium': { icon: Minus, color: 'text-amber-500' },
        'Low': { icon: TrendingDown, color: 'text-red-500' }
    };
    const statuses: ProspectStatus[] = ['New', 'Contacted', 'Engaged', 'Meeting', 'Closed'];

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 h-full flex flex-col">
            {dealModalState.isOpen && dealModalState.prospect && (
                <DealBuilderModal 
                    prospect={dealModalState.prospect}
                    dealToEdit={dealModalState.deal}
                    products={products}
                    onSave={handleSaveDeal}
                    onClose={handleCloseDealModal}
                />
            )}
            {detailedProspect && <ProspectDetailPanel 
                prospect={detailedProspect} 
                deals={deals} 
                onClose={() => setDetailedProspect(null)} 
                onEnrich={handleEnrichProspect} 
                onOpenDealModal={(deal) => detailedProspect && handleOpenDealModal(detailedProspect, deal)}
                onDeleteDeal={handleDeleteDeal}
                onReorderDeals={handleReorderDeals}
                currentUser={currentUser}
                onUpdateProspect={handleUpdateProspect}
                 />}
            {isAddProspectModalOpen && <AddProspectModal onSave={handleAddProspect} onClose={() => setIsAddProspectModalOpen(false)} />}
            {isCreateListModalOpen && <CreateListModal onSave={handleCreateList} onClose={() => setIsCreateListModalOpen(false)} />}
            
            <header className="flex-shrink-0">
                <div className="flex justify-between items-center mb-4">
                    <div><h1 className="text-3xl font-bold">Prospects</h1><p className="mt-1 text-slate-500">Manage and research your leads and potential customers.</p></div>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary"><FileUp className="h-4 w-4 mr-2"/>Import</Button>
                        <Button variant="secondary"><FileDown className="h-4 w-4 mr-2"/>Export</Button>
                        <Button onClick={() => setIsAddProspectModalOpen(true)} disabled={!canCreate}><PlusCircle className="h-5 w-5 mr-2" />Add Prospect</Button>
                    </div>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700 overflow-x-auto">
                    <button onClick={() => setActiveListId('all')} className={`py-2 px-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${activeListId === 'all' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>All Prospects <Badge variant="secondary">{prospects.length}</Badge></button>
                    {prospectLists.map(list => <button key={list.id} onClick={() => setActiveListId(list.id)} className={`py-2 px-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${activeListId === list.id ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{list.name} <Badge variant="secondary">{list.prospectIds.length}</Badge></button>)}
                    <button onClick={() => setIsCreateListModalOpen(true)} className="ml-auto py-2 px-3 text-sm font-medium text-blue-600 whitespace-nowrap hover:bg-blue-50 dark:hover:bg-slate-800 rounded-t-md transition-colors">+ New List</button>
                </div>
            </header>

            <main className="flex-1 min-h-0 pt-4">
                 <Card className="h-full flex flex-col">
                     <CardHeader className="flex-shrink-0 pb-4">
                         <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                            <div className="relative w-full md:w-1/3"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><input value={filters.keyword} onChange={e => setFilters(f => ({...f, keyword: e.target.value}))} placeholder="Search by name, company..." className="w-full p-2 pl-9 border rounded bg-white dark:bg-slate-700"/></div>
                            <div className="flex items-center gap-4 w-full md:w-auto">
                                <select value={filters.status} onChange={e => setFilters(f => ({...f, status: e.target.value}))} className="w-full p-2 border rounded bg-white dark:bg-slate-700"><option value="All">All Statuses</option>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select>
                                <select value={filters.confidence} onChange={e => setFilters(f => ({...f, confidence: e.target.value}))} className="w-full p-2 border rounded bg-white dark:bg-slate-700"><option value="All">All Confidence</option><option>High</option><option>Medium</option><option>Low</option></select>
                                <select value={filters.tags} onChange={e => setFilters(f => ({...f, tags: e.target.value}))} className="w-full p-2 border rounded bg-white dark:bg-slate-700"><option value="All">All Tags</option>{allTags.map(t => <option key={t} value={t}>{t}</option>)}</select>
                                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"><button onClick={() => setViewMode('list')} className={`p-2 rounded ${viewMode === 'list' ? 'bg-white dark:bg-slate-900 shadow' : ''}`}><List/></button><button onClick={() => setViewMode('board')} className={`p-2 rounded ${viewMode === 'board' ? 'bg-white dark:bg-slate-900 shadow' : ''}`}><LayoutGrid/></button></div>
                            </div>
                         </div>
                         {selectedProspectIds.size > 0 && (
                            <div className="mt-4 flex items-center gap-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-900 animate-in fade-in slide-in-from-top-2">
                                <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">{selectedProspectIds.size} selected</span>
                                <div className="h-4 w-px bg-blue-300 dark:bg-blue-700"></div>
                                <div className="relative group">
                                    <Button size="sm" className="h-8 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border hover:bg-slate-50 dark:hover:bg-slate-700">
                                        <FolderPlus className="h-4 w-4 mr-2"/> Add to List
                                    </Button>
                                    <div className="absolute left-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 rounded-md shadow-lg border border-slate-200 dark:border-slate-700 hidden group-hover:block z-50">
                                        {prospectLists.map(list => (
                                            <button key={list.id} onClick={() => handleAddToList(list.id)} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                                                {list.name}
                                            </button>
                                        ))}
                                        <button onClick={() => setIsCreateListModalOpen(true)} className="w-full text-left px-4 py-2 text-sm text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 border-t dark:border-slate-700 font-medium">
                                            + Create New List
                                        </button>
                                    </div>
                                </div>
                                <Button size="sm" variant="ghost" className="h-8 text-slate-500" onClick={() => setSelectedProspectIds(new Set())}>Clear Selection</Button>
                            </div>
                         )}
                     </CardHeader>
                     <CardContent className="p-0 flex-1 min-h-0 overflow-auto">
                        {viewMode === 'list' ? (
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y dark:divide-slate-700">
                                    <thead className="bg-gray-50 dark:bg-slate-800/50"><tr>
                                        <th className="p-4 w-10"><input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4" onChange={(e) => handleSelectAll(e.target.checked)} checked={selectedProspectIds.size === filteredProspects.length && filteredProspects.length > 0} /></th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Name</th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Company</th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Status</th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Tags</th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Confidence</th>
                                        <th className="p-4 text-left text-xs font-medium uppercase text-slate-500">Last Contact</th>
                                        <th className="p-4 w-20"></th>
                                    </tr></thead>
                                    <tbody className="divide-y dark:divide-slate-700">{filteredProspects.map(p => {
                                        const confidence = confidenceDisplay[p.confidenceScore];
                                        const isSelected = selectedProspectIds.has(p.id);
                                        return (
                                            <tr key={p.id} onClick={() => setDetailedProspect(p)} className={`cursor-pointer group hover:bg-slate-50 dark:hover:bg-slate-800/50 ${isSelected ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}>
                                                <td className="p-4"><input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4" onClick={e => e.stopPropagation()} onChange={(e) => handleSelectRow(p.id, e.target.checked)} checked={isSelected} /></td>
                                                <td className="p-4 font-medium"><div className="flex items-center gap-3">
                                                    <div style={{backgroundColor: p.avatarColor}} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm">{p.initials}</div>
                                                    <div><p className="font-semibold">{p.name}</p><p className="text-xs text-slate-500">{p.email}</p></div>
                                                </div></td>
                                                <td className="p-4"><p className="font-medium">{p.company}</p><p className="text-xs text-slate-500">{p.title}</p></td>
                                                <td className="p-4"><Badge variant={getStatusBadgeVariant(p.status)}>{p.status}</Badge></td>
                                                <td className="p-4"><div className="flex flex-wrap gap-1">{p.tags.map(t => <Badge key={t} variant="secondary">{t}</Badge>)}</div></td>
                                                <td className="p-4"><div className={`flex items-center gap-1 font-semibold ${confidence.color}`}><confidence.icon className="h-4 w-4" />{p.confidenceScore}</div></td>
                                                <td className="p-4 text-sm text-slate-500">{p.lastContact}</td>
                                                <td className="p-4">
                                                    <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                                                        {!p.isEnriched && <Button variant="secondary" size="sm" onClick={e => {e.stopPropagation(); handleEnrichProspect(p.id)}}><Sparkles className="h-4 w-4 mr-2"/>Enrich with AI</Button>}
                                                        <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4"/></Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}</tbody>
                                </table>
                            </div>
                        ) : (
                            <ProspectBoardView
                                prospects={filteredProspects}
                                onProspectClick={setDetailedProspect}
                                onProspectStatusChange={handleProspectStatusChange}
                            />
                        )}
                     </CardContent>
                 </Card>
            </main>
        </div>
    );
};

export default ProspectsView;
