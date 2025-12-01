
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Inbox, Send, FileText, Trash2, Edit, Search, Sparkles, Loader2, Paperclip, Smile, Eye, X, PenTool, AlertTriangle, RefreshCw, CloudOff, AlertCircle, ArrowRight, Archive, ExternalLink, Settings as SettingsIcon, ChevronDown, Copy, Minus, Maximize2, MoreHorizontal, Reply, Forward, Printer, MailOpen } from 'lucide-react';
import type { Email, EmailSignature, User, EmailSettings, Template } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from './ui/Card';
import { generateAdHocContent } from '../services/aiService';
import { useToasts } from '../contexts/ToastContext';
import { Button } from './ui/Button';
import { RichTextEditor } from './ui/RichTextEditor';
import { databaseService } from '../services/databaseService';

const folderIcons = {
    Inbox: Inbox,
    Sent: Send,
    Drafts: FileText,
    Trash: Trash2,
};

const getFolderIcon = (folder: 'Inbox' | 'Sent' | 'Drafts' | 'Trash') => {
    return folderIcons[folder] || Inbox;
};

// --- ADVANCED EMAIL PARSING ---

const decodeQuotedPrintable = (str: string): string => {
    return str.replace(/=([\dA-F]{2})/gi, (_match, hex) => 
        String.fromCharCode(parseInt(hex, 16))
    ).replace(/=\r?\n/g, '');
};

const cleanBody = (body: string | undefined): string => {
    if (!body) return '';
    let cleaned = body;
    if (cleaned.includes('=3D') || cleaned.includes('=\n')) {
        cleaned = decodeQuotedPrintable(cleaned);
    }
    const boundaryMatch = cleaned.match(/^--([\w-]+)/m);
    if (boundaryMatch) {
        const boundary = boundaryMatch[1];
        const parts = cleaned.split(`--${boundary}`);
        const htmlPart = parts.find(p => p.includes('Content-type: text/html') || p.includes('Content-Type: text/html'));
        if (htmlPart) {
            const contentMatch = htmlPart.split(/\r?\n\r?\n/);
            if (contentMatch.length > 1) return contentMatch.slice(1).join('\n').trim();
        }
        const textPart = parts.find(p => p.includes('Content-type: text/plain') || p.includes('Content-Type: text/plain'));
        if (textPart) {
             const contentMatch = textPart.split(/\r?\n\r?\n/);
             if (contentMatch.length > 1) return contentMatch.slice(1).join('\n').trim();
        }
    }
    return cleaned.replace(/Content-Type:.*$/gmi, '').replace(/Content-Transfer-Encoding:.*$/gmi, '').replace(/boundary=".*"/gmi, '').replace(/^--.*$/gm, '').trim();
};

const getPreviewText = (body: string | undefined): string => {
    if (!body) return '';
    const cleaned = cleanBody(body);
    const textOnly = cleaned.replace(/<[^>]*>?/gm, ' ');
    return textOnly.substring(0, 100).replace(/\s+/g, ' ').trim() + '...';
};

// --- SHADOW DOM RENDERER ---
const ShadowContent: React.FC<{ content: string }> = ({ content }) => {
    const rootRef = useRef<HTMLDivElement>(null);
    const shadowRootRef = useRef<ShadowRoot | null>(null);

    useEffect(() => {
        if (rootRef.current && !shadowRootRef.current) {
            shadowRootRef.current = rootRef.current.attachShadow({ mode: 'open' });
        }
        if (shadowRootRef.current) {
            // Reset and inject styles + content
            shadowRootRef.current.innerHTML = `
                <style>
                    body { font-family: sans-serif; margin: 0; padding: 1rem; color: #333; }
                    img { max-width: 100%; height: auto; }
                    a { color: #0066cc; text-decoration: none; }
                    a:hover { text-decoration: underline; }
                    p { margin-bottom: 1em; }
                </style>
                ${content}
            `;
        }
    }, [content]);

    return <div ref={rootRef} style={{ width: '100%', height: '100%', overflow: 'auto' }} />;
};

// --- COMPONENTS ---

interface ComposeModalProps {
    onClose: () => void;
    signatures: EmailSignature[];
    templates: Template[];
    onSend: (to: string, subject: string, body: string, cc?: string, bcc?: string) => Promise<void>;
    defaultTo?: string;
    defaultSubject?: string;
    defaultBody?: string;
}

const ComposeModal: React.FC<ComposeModalProps> = ({onClose, signatures, templates, onSend, defaultTo = '', defaultSubject = '', defaultBody = ''}) => {
    const [to, setTo] = useState(defaultTo);
    const [cc, setCc] = useState('');
    const [bcc, setBcc] = useState('');
    const [showCcBcc, setShowCcBcc] = useState(false);
    const [subject, setSubject] = useState(defaultSubject);
    const [body, setBody] = useState(defaultBody);
    const [isSending, setIsSending] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [attachments, setAttachments] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { addToast } = useToasts();

    useEffect(() => {
        if (!body && !defaultBody) {
            const defaultSig = signatures.find(s => s.useForNew || s.isDefault);
            if (defaultSig) setBody(`<br><br>${defaultSig.content}`);
        }
    }, []);

    const handleSend = async () => {
        if (!to || !subject) {
            addToast('Please fill in To and Subject fields.', 'error');
            return;
        }
        setIsSending(true);
        try {
            await onSend(to, subject, body, cc, bcc);
            onClose();
        } catch (error) {
            setIsSending(false);
        }
    };

    const handleInsertSignature = (sigId: string) => {
        const sig = signatures.find(s => s.id === sigId);
        if (sig) setBody(prev => prev + `<br>${sig.content}`);
    };

    const handleLoadTemplate = (templateId: string) => {
        const template = templates.find(t => t.id === templateId);
        if (template) {
            if (template.subject) setSubject(template.subject);
            setBody(template.body);
            addToast("Template loaded.", "success");
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const newFiles = Array.from(e.target.files).map((f: File) => f.name);
            setAttachments(prev => [...prev, ...newFiles]);
            addToast(`${newFiles.length} file(s) attached (Visual only).`, "info");
        }
    };

    const modalContent = isMinimized ? (
        <div className="fixed bottom-0 right-8 w-72 bg-white dark:bg-slate-800 shadow-2xl rounded-t-lg border border-slate-200 dark:border-slate-700 animate-in slide-in-from-bottom-10" style={{ zIndex: 99999 }}>
            <div className="flex items-center justify-between p-3 bg-slate-800 text-white rounded-t-lg cursor-pointer" onClick={() => setIsMinimized(false)}>
                <span className="font-bold text-sm truncate pr-2">{subject || 'New Message'}</span>
                <div className="flex gap-2">
                    <button className="hover:bg-slate-700 p-1 rounded"><Maximize2 className="h-3 w-3"/></button>
                    <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="hover:bg-slate-700 p-1 rounded"><X className="h-3 w-3"/></button>
                </div>
            </div>
        </div>
    ) : (
        <div className="fixed inset-0 bg-black/40 flex items-end justify-end p-0 sm:items-center sm:justify-center sm:p-4" style={{ zIndex: 99999 }}>
            <Card className="w-full sm:max-w-3xl h-full sm:h-[600px] flex flex-col shadow-2xl border-0 ring-1 ring-black/10 animate-in fade-in duration-200 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-800 text-white rounded-t-xl shadow-sm">
                    <h3 className="font-bold text-sm">New Message</h3>
                    <div className="flex gap-1">
                        <button onClick={() => setIsMinimized(true)} className="p-1.5 hover:bg-slate-700 rounded transition-colors"><Minus className="h-4 w-4"/></button>
                        <button onClick={onClose} className="p-1.5 hover:bg-red-600 rounded transition-colors"><X className="h-4 w-4"/></button>
                    </div>
                </div>
                
                <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
                    <div className="px-4 py-2 space-y-1 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-500 w-12">To</span>
                            <input 
                                value={to} 
                                onChange={e => setTo(e.target.value)} 
                                type="text" 
                                className="flex-1 py-1 bg-transparent border-none focus:ring-0 text-sm font-medium placeholder:text-slate-300"
                                placeholder="recipient@example.com"
                                autoFocus
                            />
                            <button onClick={() => setShowCcBcc(!showCcBcc)} className="text-xs text-slate-400 hover:text-blue-600 font-medium px-2">Cc/Bcc</button>
                        </div>
                        
                        {showCcBcc && (
                            <>
                                <div className="flex items-center gap-2 animate-in slide-in-from-top-1">
                                    <span className="text-sm font-medium text-slate-500 w-12">Cc</span>
                                    <input value={cc} onChange={e => setCc(e.target.value)} className="flex-1 py-1 bg-transparent border-none focus:ring-0 text-sm text-slate-600 dark:text-slate-300"/>
                                </div>
                                <div className="flex items-center gap-2 animate-in slide-in-from-top-1">
                                    <span className="text-sm font-medium text-slate-500 w-12">Bcc</span>
                                    <input value={bcc} onChange={e => setBcc(e.target.value)} className="flex-1 py-1 bg-transparent border-none focus:ring-0 text-sm text-slate-600 dark:text-slate-300"/>
                                </div>
                            </>
                        )}

                        <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-1">
                            <span className="text-sm font-medium text-slate-500 w-12">Subject</span>
                            <input 
                                value={subject} 
                                onChange={e => setSubject(e.target.value)} 
                                type="text" 
                                className="flex-1 py-1.5 bg-transparent border-none focus:ring-0 font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-300"
                                placeholder="Subject line..."
                            />
                        </div>
                    </div>

                    <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2 overflow-x-auto">
                        <select 
                            className="text-xs p-1.5 border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 max-w-[150px]"
                            onChange={(e) => { if(e.target.value) handleLoadTemplate(e.target.value); e.target.value=''; }}
                        >
                            <option value="">Load Template...</option>
                            {templates.filter(t => t.type === 'Email').map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                        
                        <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1"></div>

                        <div className="relative group">
                            <button className="text-xs flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700">
                                <PenTool className="h-3 w-3"/> Signature
                            </button>
                            <div className="absolute top-full left-0 mt-1 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-lg hidden group-hover:block z-10">
                                {signatures.length > 0 ? signatures.map(sig => (
                                    <button key={sig.id} onClick={() => handleInsertSignature(sig.id)} className="block w-full text-left px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-700">
                                        {sig.name}
                                    </button>
                                )) : <p className="text-xs px-4 py-2 text-slate-500">No signatures</p>}
                            </div>
                        </div>
                    </div>
                    
                    {attachments.length > 0 && (
                        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border-b dark:border-slate-700 flex flex-wrap gap-2">
                            {attachments.map((name, i) => (
                                <div key={i} className="flex items-center gap-1 text-xs bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded-full">
                                    <Paperclip className="h-3 w-3"/> {name}
                                    <button onClick={() => setAttachments(p => p.filter((_, idx) => idx !== i))} className="hover:text-red-500"><X className="h-3 w-3"/></button>
                                </div>
                            ))}
                             <p className="text-xs text-amber-500 italic ml-2 pt-1">* Attachments are visual only.</p>
                        </div>
                    )}

                    <div className="flex-1 overflow-hidden relative flex flex-col">
                        <RichTextEditor 
                            value={body} 
                            onChange={setBody} 
                            placeholder="Write your message..." 
                            className="border-0 rounded-none flex-1"
                            minHeight="100%"
                        />
                    </div>
                </div>

                <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 rounded-b-xl flex justify-between items-center">
                    <div className="flex gap-2">
                        <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileChange}/>
                        <Button variant="ghost" size="icon" title="Attach Files" onClick={() => fileInputRef.current?.click()}><Paperclip className="h-5 w-5 text-slate-500"/></Button>
                    </div>
                    <div className="flex gap-3">
                        <Button variant="ghost" onClick={onClose} disabled={isSending} className="text-slate-500 hover:text-slate-700">Discard</Button>
                        <Button onClick={handleSend} disabled={isSending} className="bg-blue-600 hover:bg-blue-700 text-white px-6 shadow-md min-w-[120px]">
                            {isSending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending...</> : <><Send className="h-4 w-4 mr-2"/> Send</>}
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );

    return createPortal(modalContent, document.body);
};

// Expanded View Modal
const EmailDetailModal: React.FC<{
    email: Email;
    onClose: () => void;
    onReply: () => void;
    onDelete: () => void;
    onMove: (folder: string) => void;
}> = ({ email, onClose, onReply, onDelete, onMove }) => {
    // Prefer cleanBody, but if it's complex, use ShadowContent for isolation
    const bodyContent = cleanBody(email.body);
    
    return createPortal(
        <div className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
            <Card className="w-full max-w-6xl h-[95vh] flex flex-col shadow-2xl border-0 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-t-xl">
                     <div className="flex items-center gap-4 overflow-hidden">
                        <div style={{ backgroundColor: email.avatarColor || '#ccc' }} className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                             {email.initials || '?'}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">{email.subject}</h2>
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <span className="font-medium text-slate-700 dark:text-slate-300">{email.from}</span>
                                <span>to</span>
                                <span className="text-slate-700 dark:text-slate-300">{email.to}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="h-8 w-px bg-slate-300 dark:bg-slate-700 mx-2"></div>
                        <Button variant="ghost" size="sm" onClick={onReply} title="Reply"><Reply className="h-5 w-5 text-slate-600"/></Button>
                        <Button variant="ghost" size="sm" title="Forward"><Forward className="h-5 w-5 text-slate-600"/></Button>
                        <Button variant="ghost" size="sm" title="Print" onClick={() => window.print()}><Printer className="h-5 w-5 text-slate-600"/></Button>
                        <Button variant="ghost" size="sm" onClick={onDelete} title="Delete" className="hover:text-red-600"><Trash2 className="h-5 w-5"/></Button>
                        <Button variant="ghost" size="icon" onClick={onClose} className="ml-2"><X className="h-6 w-6"/></Button>
                    </div>
                </div>
                
                <div className="flex-1 overflow-hidden bg-white">
                    {/* Shadow DOM Renderer for Isolation */}
                    <ShadowContent content={bodyContent || '<p style="color: #888; font-style: italic;">No content available.</p>'} />
                </div>
                
                <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex justify-end gap-3 rounded-b-xl">
                    <Button variant="secondary" onClick={() => onMove('Archive')}>Archive</Button>
                    <Button onClick={onReply} className="bg-blue-600 hover:bg-blue-700 text-white px-6"><Reply className="h-4 w-4 mr-2"/> Reply</Button>
                </div>
            </Card>
        </div>,
        document.body
    );
};

const EmailInbox: React.FC<{ signatures: EmailSignature[], currentUser: User, templates?: Template[] }> = ({ signatures = [], currentUser, templates = [] }) => {
    const [emails, setEmails] = useState<Email[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
    const [activeFolder, setActiveFolder] = useState<'Inbox' | 'Sent' | 'Drafts' | 'Trash'>('Inbox');
    const [isComposing, setIsComposing] = useState(false);
    const [composeState, setComposeState] = useState<{to: string, subject: string, body: string} | null>(null);
    const [isExpandedView, setIsExpandedView] = useState(false);
    const { addToast } = useToasts();
    const [syncError, setSyncError] = useState<string | null>(null);
    const [isLocalOnly, setIsLocalOnly] = useState(false);
    const [isMoving, setIsMoving] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const emailSettings = (currentUser?.emailSettings || { isConnected: false, server: {} as any }) as EmailSettings;
    const clientType = emailSettings.clientType || 'builtin';
    const webmailUrl = emailSettings.webmailUrl;
    const isConnected = emailSettings.isConnected || false;
    const isLocalMode = localStorage.getItem('xf_mode') === 'local'; 

    const loadEmails = async () => {
        if (clientType === 'external') return;

        setIsLoading(true);
        setSyncError(null);
        setIsLocalOnly(false);
        try {
            const serverConfig = emailSettings.server;
            if (!serverConfig && !isLocalMode) throw new Error("Server configuration missing");

            const result = await databaseService.getEmails(serverConfig as any, activeFolder);
            
            if (result && result.emails) {
                const normalizedEmails = result.emails.map(e => ({
                    ...e,
                    to: e.to || '(Unknown)',
                    from: e.from || '(Unknown Sender)',
                    subject: e.subject || '(No Subject)',
                    body: e.body || '',
                    preview: getPreviewText(e.body),
                    tracking: e.tracking || { opened: false, clicked: false, replied: false },
                    avatarColor: e.avatarColor || '#94a3b8',
                    initials: e.initials || (e.from ? e.from.charAt(0).toUpperCase() : '?'),
                    read: e.read !== undefined ? e.read : true,
                    folder: activeFolder
                }));

                setEmails(normalizedEmails);
                
                if (result.imapStatus === 'unavailable') {
                    setIsLocalOnly(true);
                } else if (result.error) {
                    setSyncError(result.error);
                }
            } else {
                setEmails([]);
            }
        } catch (e: any) {
            console.error("Load Emails Error", e);
            setSyncError(e.message || "Failed to connect to mail server.");
            addToast(e.message || "Failed to load emails", "error");
            setEmails([]);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if ((isConnected || isLocalMode) && clientType === 'builtin') {
            loadEmails();
        }
    }, [isConnected, clientType, isLocalMode, activeFolder]);

    const handleComposeClick = () => {
        setComposeState(null); // Reset to empty
        setTimeout(() => setIsComposing(true), 0);
    };

    const handleReplyClick = () => {
        if (!selectedEmail) return;
        // Extract email from "Name <email>" format
        const toMatch = selectedEmail.from.match(/<([^>]+)>/);
        const to = toMatch ? toMatch[1] : selectedEmail.from;

        setComposeState({
            to: to,
            subject: selectedEmail.subject.startsWith('Re:') ? selectedEmail.subject : `Re: ${selectedEmail.subject}`,
            body: `<br><br><blockquote>On ${new Date(selectedEmail.fullTime).toLocaleString()}, ${selectedEmail.from} wrote:<br>${cleanBody(selectedEmail.body)}</blockquote>`
        });
        setIsComposing(true);
    };

    const handleSendEmail = async (to: string, subject: string, body: string, cc?: string, bcc?: string) => {
        const senderEmail = emailSettings.server?.username || currentUser.email;
        const senderName = emailSettings.senderName || currentUser.name; 
        const fromHeader = senderEmail ? `${senderName} <${senderEmail}>` : senderName;

        const newEmail: any = {
            id: `email-${Date.now()}`,
            from: fromHeader,
            to,
            subject,
            body,
            cc, 
            bcc,
            fromName: senderName, // Explicitly pass for SimpleSMTP
            preview: body.replace(/<[^>]*>?/gm, '').substring(0, 100) + '...',
            time: 'Just now',
            fullTime: new Date().toISOString(),
            read: true,
            hasAttachment: false,
            isImportant: false,
            threadCount: 1,
            status: 'sent',
            tracking: { opened: false, clicked: false, replied: false },
            avatarColor: currentUser.avatarColor,
            initials: currentUser.initials,
            folder: 'Sent',
            isNew: false
        };

        try {
            await databaseService.sendEmail(newEmail, emailSettings.server as any);
            if (activeFolder === 'Sent') {
                setEmails(prev => [newEmail, ...prev]);
            }
            addToast('Email sent successfully.', 'success');
        } catch (e: any) {
            addToast(e.message || 'Failed to send email. Check your SMTP settings.', 'error');
            throw e; 
        }
    };

    const handleMoveEmail = async (targetFolder: string) => {
        if (!selectedEmail) return;
        setIsMoving(true);
        const emailId = selectedEmail.id;
        setEmails(prev => prev.map(e => e.id === emailId ? { ...e, folder: targetFolder as any } : e));
        
        if (isExpandedView) setIsExpandedView(false);
        setSelectedEmail(null);
        
        try {
            await databaseService.moveEmail(emailId, targetFolder, emailSettings.server as any);
            addToast(`Moved to ${targetFolder}`, 'success');
        } catch (e: any) {
            addToast(`Failed to move: ${e.message}`, 'error');
            loadEmails(); 
        } finally {
            setIsMoving(false);
        }
    };

    const handleDeleteEmail = async () => {
        if (!selectedEmail) return;
        setIsMoving(true);
        const emailId = selectedEmail.id;
        setEmails(prev => prev.filter(e => e.id !== emailId));
        
        if (isExpandedView) setIsExpandedView(false);
        setSelectedEmail(null);

        try {
            if (activeFolder === 'Trash') {
                await databaseService.deleteEmail(emailId, emailSettings.server as any);
                addToast('Deleted permanently.', 'success');
            } else {
                await databaseService.moveEmail(emailId, 'Trash', emailSettings.server as any);
                addToast('Moved to Trash.', 'success');
            }
        } catch (e: any) {
            console.warn(`Backend delete error: ${e.message}`);
        } finally {
            setIsMoving(false);
        }
    };

    // ... (External / Config Check) ...
     if (!emailSettings || (!isConnected && !isLocalMode && !webmailUrl)) {
        return <div className="flex items-center justify-center h-full bg-slate-50 dark:bg-slate-900"><Card className="w-full max-w-md text-center p-8"><SettingsIcon className="h-8 w-8 mx-auto mb-4 text-blue-600"/><CardTitle className="mb-2">Setup Your Inbox</CardTitle><p className="text-slate-500">Connect your email in Settings.</p></Card></div>;
    }
    if (clientType === 'external' && webmailUrl) {
        return <div className="flex h-full flex-col"><div className="bg-white p-2 shadow-sm z-10 flex justify-between px-4"><span className="text-sm font-medium">External Webmail</span><a href={webmailUrl} target="_blank" className="text-sm text-blue-600 hover:underline">Open New Tab</a></div><div className="flex-1 relative"><iframe src={webmailUrl} className="w-full h-full border-0" title="Webmail"/></div></div>;
    }

    const filteredEmails = useMemo(() => {
        if (!searchQuery) return emails;
        const lower = searchQuery.toLowerCase();
        return emails.filter(e => e.subject.toLowerCase().includes(lower) || e.from.toLowerCase().includes(lower));
    }, [emails, searchQuery]);

    return (
        <div className="flex h-full bg-slate-50 dark:bg-slate-900 flex-col">
            {isExpandedView && selectedEmail && (
                <EmailDetailModal 
                    email={selectedEmail}
                    onClose={() => setIsExpandedView(false)}
                    onReply={handleReplyClick}
                    onDelete={handleDeleteEmail}
                    onMove={(folder) => handleMoveEmail(folder)}
                />
            )}
            {/* ... Status Bars ... */}
            {isLocalOnly && (
                <div className="bg-blue-50 dark:bg-blue-900/20 p-1.5 text-xs text-blue-800 dark:text-blue-200 text-center border-b border-blue-200 dark:border-blue-800 flex items-center justify-center gap-2">
                    <AlertCircle className="h-3 w-3" />
                    <span><strong>Local Mode:</strong> Sending enabled via SMTP. Receiving is simulated/local because IMAP is unavailable.</span>
                </div>
            )}
            {syncError && !isLocalOnly && (
                <div className="bg-red-50 dark:bg-red-900/20 p-1.5 text-xs text-red-800 dark:text-red-200 text-center border-b border-red-200 dark:border-red-800 flex items-center justify-center gap-2">
                    <CloudOff className="h-3 w-3" />
                    <span>Sync Error: {syncError}</span>
                </div>
            )}

             <div className="flex flex-1 min-h-0">
                {/* Sidebar */}
                <div className="w-16 md:w-64 border-r border-slate-200 dark:border-slate-700 flex flex-col bg-white dark:bg-slate-800/50">
                    <div className="p-4">
                        <Button onClick={handleComposeClick} className="w-full md:flex hidden shadow-sm bg-blue-600 hover:bg-blue-700 text-white"><Edit className="h-4 w-4 mr-2"/> Compose</Button>
                        <Button onClick={handleComposeClick} size="icon" className="w-full md:hidden flex bg-blue-600 hover:bg-blue-700 text-white"><Edit className="h-4 w-4"/></Button>
                    </div>
                    <nav className="space-y-1 px-2">
                         {['Inbox', 'Sent', 'Drafts', 'Trash'].map((folder: any) => {
                             const Icon = getFolderIcon(folder);
                             return (
                                <button key={folder} onClick={() => { setActiveFolder(folder); setSelectedEmail(null); setSearchQuery(''); }} className={`w-full flex items-center justify-between p-2 rounded-md text-sm font-medium transition-colors ${activeFolder === folder ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
                                    <div className="flex items-center gap-3"><Icon className="h-5 w-5" /><span className="hidden md:inline">{folder}</span></div>
                                </button>
                             );
                        })}
                    </nav>
                </div>

                {/* List */}
                <div className={`${selectedEmail ? 'hidden lg:flex' : 'flex'} w-full lg:w-96 border-r border-slate-200 dark:border-slate-700 flex-col bg-white dark:bg-slate-900`}>
                     <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col gap-3">
                        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><input type="text" placeholder="Search mail..." className="w-full pl-9 p-2 text-sm border rounded-lg" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div>
                        <div className="flex justify-between items-center px-1"><span className="text-[10px] font-bold uppercase text-slate-400">{activeFolder}</span><Button variant="ghost" size="sm" onClick={loadEmails} disabled={isLoading} className="h-6 text-[10px]"><RefreshCw className={`h-3 w-3 mr-1 ${isLoading?'animate-spin':''}`}/> Sync</Button></div>
                    </div>
                    <ul className="overflow-y-auto flex-1">
                         {filteredEmails.map(email => (
                            <li key={email.id} onClick={() => setSelectedEmail(email)} className={`p-4 border-b cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 ${selectedEmail?.id === email.id ? 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-l-blue-500' : ''}`}>
                                <div className="flex justify-between text-xs text-slate-500 mb-1"><span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">{activeFolder === 'Sent' ? `To: ${email.to}` : email.from}</span><span>{new Date(email.fullTime).toLocaleDateString()}</span></div>
                                <p className="text-sm font-semibold truncate text-slate-900 dark:text-slate-100">{email.subject}</p>
                                <p className="text-xs text-slate-500 truncate">{getPreviewText(email.body)}</p>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Reading Pane */}
                <div className={`${selectedEmail ? 'flex' : 'hidden lg:flex'} flex-1 flex-col bg-white dark:bg-slate-900 overflow-hidden relative`}>
                    {selectedEmail ? (
                        <>
                            <div className="p-3 border-b flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                                <div className="flex items-center gap-2">
                                    <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSelectedEmail(null)}><ArrowRight className="h-5 w-5 rotate-180"/></Button>
                                    <Button variant="ghost" size="sm" onClick={handleDeleteEmail} className="text-slate-500 hover:text-red-600"><Trash2 className="h-4 w-4"/></Button>
                                </div>
                                <div className="flex items-center gap-2">
                                     <Button variant="ghost" size="sm" onClick={handleReplyClick} className="text-slate-600 hover:text-blue-600"><Reply className="h-4 w-4 mr-1"/> Reply</Button>
                                     <Button variant="ghost" size="icon" onClick={() => setIsExpandedView(true)}><Maximize2 className="h-4 w-4 text-blue-600"/></Button>
                                </div>
                            </div>
                            <div className="p-6 border-b">
                                <h2 className="font-bold text-xl mb-2">{selectedEmail.subject}</h2>
                                <div className="flex justify-between items-center text-sm text-slate-500">
                                    <div><span className="font-semibold text-slate-900 dark:text-white">{selectedEmail.from}</span> to {selectedEmail.to}</div>
                                    <div>{new Date(selectedEmail.fullTime).toLocaleString()}</div>
                                </div>
                            </div>
                            <div className="flex-1 overflow-auto">
                                {/* Inline Shadow DOM for isolated style rendering */}
                                <ShadowContent content={cleanBody(selectedEmail.body)} />
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-400"><Inbox className="h-12 w-12 mb-4 opacity-20"/><p>Select an email to read</p></div>
                    )}
                </div>
             </div>

             {isComposing && <ComposeModal onClose={() => setIsComposing(false)} signatures={signatures} templates={templates} onSend={handleSendEmail} defaultTo={composeState?.to} defaultSubject={composeState?.subject} defaultBody={composeState?.body} />}
        </div>
    );
};

export default EmailInbox;
