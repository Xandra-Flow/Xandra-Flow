
import React, { useState, useRef, useEffect } from 'react';
import type { User, RolePermissions, CertificateSettings, EmailSignature, SystemSettings, ProfileUpdateRequest, UserRole, EmailServerConfig, View, AIProvider, ApiKeys } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useToasts } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import { RichTextEditor } from './ui/RichTextEditor';
import { User as UserIcon, Users, Shield, Award, X, Mail, Monitor, RefreshCw, AlertTriangle, Lock, Palette, Loader2, Settings as SettingsIcon, CreditCard, Bell, GitBranch, Server, WifiOff, Wifi, ExternalLink, CheckSquare, Upload, Check, Send, Plus, Trash2, Eye, Edit2, Download, Zap, PenTool, Bot, Cpu } from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { testConnection } from '../services/aiService';

interface SettingsProps {
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    currentUser: User;
    setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
    onInviteUser: (name: string, email: string, role: UserRole, password?: string) => { success: boolean; message: string };
    onDeleteUser: (userId: string) => void;
    rolePermissions: RolePermissions;
    setRolePermissions: (permissions: RolePermissions) => void;
    onLogout: () => void;
    certificateSettings: CertificateSettings;
    setCertificateSettings: (settings: CertificateSettings) => void;
    isDbConnected: boolean;
    emailSignatures: EmailSignature[];
    setEmailSignatures: React.Dispatch<React.SetStateAction<EmailSignature[]>>;
    systemSettings: SystemSettings;
    setSystemSettings: React.Dispatch<React.SetStateAction<SystemSettings>>;
    profileRequests: ProfileUpdateRequest[];
    onRequestUpdate: (changes: Partial<User>) => void;
    onApproveRequest: (requestId: string) => void;
    onRejectRequest: (requestId: string) => void;
}

type TabId = 'profile' | 'team' | 'roles' | 'billing' | 'notifications' | 'appearance' | 'connections' | 'certificates' | 'system' | 'approvals' | 'email' | 'ai-provider';

const ImageUploader = ({ label, value, onChange, onRemove, description }: { label: string, value: string | null, onChange: (val: string) => void, onRemove?: () => void, description?: string }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (ev) => { if (ev.target?.result) onChange(ev.target.result as string); };
            reader.readAsDataURL(e.target.files[0]);
        }
    };
    return (
        <div>
            <label className="block text-sm font-medium mb-1">{label}</label>
            <div className="flex items-start gap-4">
                {value ? (
                    <div className="w-20 h-20 border rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 shadow-sm relative group">
                        <img src={value} alt="Preview" className="w-full h-full object-cover" />
                        {onRemove && <button onClick={onRemove} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"><X className="h-3 w-3"/></button>}
                    </div>
                ) : (
                    <div className="w-20 h-20 border border-dashed rounded-lg flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-300 shrink-0"><Upload className="h-6 w-6"/></div>
                )}
                <div className="flex-1">
                    <div className="flex gap-2 mb-2">
                        <input type="text" value={value || ''} onChange={e => onChange(e.target.value)} placeholder="https://..." className="flex-1 p-2 text-sm border rounded-md bg-white dark:bg-slate-800"/>
                        <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4 mr-2"/> Upload</Button>
                        <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange}/>
                    </div>
                    {description && <p className="text-xs text-slate-500">{description}</p>}
                </div>
            </div>
        </div>
    );
};

const SignatureEditorModal: React.FC<{
    signature: EmailSignature | null;
    onSave: (sig: EmailSignature) => void;
    onClose: () => void;
}> = ({ signature, onSave, onClose }) => {
    const [name, setName] = useState(signature?.name || '');
    const [content, setContent] = useState(signature?.content || '');
    const [useForNew, setUseForNew] = useState(signature?.useForNew || false);
    const [useForReply, setUseForReply] = useState(signature?.useForReply || false);

    const handleSave = () => {
        onSave({
            id: signature?.id || `sig-${Date.now()}`,
            name,
            content,
            useForNew,
            useForReply
        });
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
            <Card className="w-full max-w-2xl flex flex-col max-h-[90vh]">
                <CardHeader className="border-b dark:border-slate-800">
                    <CardTitle>{signature ? 'Edit Signature' : 'Create Signature'}</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto space-y-4 p-6">
                    <div>
                        <label className="block text-sm font-medium mb-1">Signature Name</label>
                        <input value={name} onChange={e => setName(e.target.value)} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="e.g. Work Standard"/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Content</label>
                        <RichTextEditor value={content} onChange={setContent} minHeight="200px" placeholder="Type your signature..."/>
                    </div>
                    <div className="flex gap-4 pt-2">
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={useForNew} onChange={e => setUseForNew(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500"/>
                            Use for New Emails
                        </label>
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input type="checkbox" checked={useForReply} onChange={e => setUseForReply(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500"/>
                            Use for Replies
                        </label>
                    </div>
                </CardContent>
                <CardFooter className="justify-end gap-2 border-t dark:border-slate-800">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Save Signature</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

export const Settings: React.FC<SettingsProps> = ({
    users, setUsers, currentUser, setCurrentUser, onInviteUser, onDeleteUser,
    rolePermissions, setRolePermissions, onLogout,
    certificateSettings, setCertificateSettings, isDbConnected, emailSignatures, setEmailSignatures,
    systemSettings, setSystemSettings, profileRequests, onRequestUpdate, onApproveRequest, onRejectRequest
}) => {
    const [activeTab, setActiveTab] = useState<TabId>('profile');
    const { addToast } = useToasts();
    const { theme, setTheme } = useTheme();
    
    // Profile State
    const [profileForm, setProfileForm] = useState({ name: currentUser.name, email: currentUser.email, phone: currentUser.phone || '', title: currentUser.title || '', avatarUrl: currentUser.avatarUrl || '' });
    const [newPassword, setNewPassword] = useState('');
    
    // Email Config State
    const [emailConfig, setEmailConfig] = useState<EmailServerConfig>(currentUser.emailSettings?.server || {
        provider: 'custom', incomingProtocol: 'imap', imapHost: '', imapPort: 993, smtpHost: '', smtpPort: 587, username: '', security: 'tls', useSSL: true
    });
    const [emailClientType, setEmailClientType] = useState<'builtin' | 'external'>(currentUser.emailSettings?.clientType || 'builtin');
    const [webmailUrl, setWebmailUrl] = useState<string>(currentUser.emailSettings?.webmailUrl || '');
    const [isTestingEmail, setIsTestingEmail] = useState(false);
    const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
    const [imapError, setImapError] = useState<string | null>(null);

    // AI Provider State
    const [aiProvider, setAiProvider] = useState<AIProvider>('gemini');
    const [apiKeys, setApiKeys] = useState<ApiKeys>({});
    const [isTestingAI, setIsTestingAI] = useState(false);

    // Signature State
    const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
    const [editingSignature, setEditingSignature] = useState<EmailSignature | null>(null);

    // Invite User State
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'Member' as UserRole, password: '' });

    // Roles State
    const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<UserRole>('Member');

    // Integrations Mock State
    const [integrations, setIntegrations] = useState([
        { id: 'slack', name: 'Slack', icon: 'MessageSquare', connected: true, description: 'Receive notifications in Slack channels.' },
        { id: 'gcal', name: 'Google Calendar', icon: 'Calendar', connected: true, description: 'Sync meetings and tasks.' },
        { id: 'salesforce', name: 'Salesforce', icon: 'Cloud', connected: false, description: 'Two-way sync with Salesforce CRM.' },
        { id: 'hubspot', name: 'HubSpot', icon: 'Database', connected: false, description: 'Import contacts from HubSpot.' },
    ]);

    const canEditSystem = rolePermissions[currentUser.role]['Settings - System']?.edit;
    const canEditEmail = rolePermissions[currentUser.role]['Settings - Email']?.edit;
    const canManageTeam = rolePermissions[currentUser.role]['Settings - Team']?.edit;
    const canManageRoles = rolePermissions[currentUser.role]['Settings - Roles']?.edit;

    // Load local settings on mount
    useEffect(() => {
        const storedSigs = localStorage.getItem('xandraflow_signatures');
        if (storedSigs && emailSignatures.length === 0) {
            setEmailSignatures(JSON.parse(storedSigs));
        }
        
        const storedProvider = localStorage.getItem('xf_provider') as AIProvider;
        if (storedProvider) setAiProvider(storedProvider);
        
        const storedKeys = localStorage.getItem('xf_api_keys');
        if (storedKeys) setApiKeys(JSON.parse(storedKeys));
    }, []);

    // --- Handlers ---

    const handleProfileUpdate = () => {
        onRequestUpdate(profileForm);
        if (newPassword) { databaseService.updatePassword(currentUser.id, newPassword); setNewPassword(''); }
        addToast('Profile update requested/saved.', 'success');
    };
    
    const handleInviteSubmit = () => {
        if (!inviteForm.name || !inviteForm.email) return addToast("Name and Email required", "error");
        const res = onInviteUser(inviteForm.name, inviteForm.email, inviteForm.role, inviteForm.password);
        if (res.success) {
            addToast(res.message, "success");
            setIsInviteModalOpen(false);
            setInviteForm({ name: '', email: '', role: 'Member', password: '' });
        } else {
            addToast("Failed to invite user", "error");
        }
    };

    const handlePermissionToggle = (role: UserRole, view: View, action: 'view' | 'create' | 'edit' | 'delete') => {
        const newPermissions = { ...rolePermissions };
        if (!newPermissions[role][view]) newPermissions[role][view] = { view: false, create: false, edit: false, delete: false };
        // @ts-ignore
        newPermissions[role][view][action] = !newPermissions[role][view][action];
        setRolePermissions(newPermissions);
    };

    const handleIntegrationToggle = (id: string) => {
        setIntegrations(prev => prev.map(i => i.id === id ? { ...i, connected: !i.connected } : i));
        addToast("Integration setting updated.", "success");
    };

    const handleSaveSignature = (sig: EmailSignature) => {
        const newSignatures = editingSignature 
            ? emailSignatures.map(s => s.id === sig.id ? sig : s)
            : [...emailSignatures, sig];
        
        if (sig.useForNew) newSignatures.forEach(s => { if (s.id !== sig.id) s.useForNew = false; });
        if (sig.useForReply) newSignatures.forEach(s => { if (s.id !== sig.id) s.useForReply = false; });

        setEmailSignatures(newSignatures);
        localStorage.setItem('xandraflow_signatures', JSON.stringify(newSignatures));
        addToast("Signature saved.", "success");
        setEditingSignature(null);
    };

    const handleDeleteSignature = (id: string) => {
        if (!window.confirm("Delete this signature?")) return;
        const newSignatures = emailSignatures.filter(s => s.id !== id);
        setEmailSignatures(newSignatures);
        localStorage.setItem('xandraflow_signatures', JSON.stringify(newSignatures));
        addToast("Signature deleted.", "success");
    };

    const handleTestEmail = async () => {
        setIsTestingEmail(true); setImapError(null);
        try {
            const result = await databaseService.testEmailConfiguration(emailConfig);
            if (result.success) {
                if (result.warning === 'imap_missing') { addToast("SMTP Connected! Incoming simulated.", "warning"); setImapError("Incoming sync disabled (Server missing IMAP ext). SMTP is Active."); } 
                else { addToast("Connection successful!", "success"); }
                const updatedUser: User = { ...currentUser, emailSettings: { ...currentUser.emailSettings, isConnected: true, server: emailConfig, lastSync: new Date().toISOString(), syncFrequency: currentUser.emailSettings?.syncFrequency || '15min', clientType: emailClientType, webmailUrl: webmailUrl } };
                setCurrentUser(updatedUser); databaseService.saveUser(updatedUser);
            } else { if (result.message.includes('111')) setImapError("Connection Refused: Firewall block."); addToast(`Connection failed: ${result.message}`, "error"); }
        } catch (e) { addToast("Test failed.", "error"); } finally { setIsTestingEmail(false); }
    };
    const handleSendTestEmail = async () => {
        setIsSendingTestEmail(true); try { const result = await databaseService.sendTestEmail(emailConfig, currentUser.email); addToast(result.success ? "Test email sent!" : `Failed: ${result.message}`, result.success ? "success" : "error"); } catch(e) { addToast("Sending failed.", "error"); } finally { setIsSendingTestEmail(false); }
    };
    const handleSaveEmailConfig = () => {
        const updatedUser: User = { ...currentUser, emailSettings: { ...currentUser.emailSettings, isConnected: true, lastSync: new Date().toISOString(), syncFrequency: currentUser.emailSettings?.syncFrequency || '15min', server: emailConfig, clientType: emailClientType, webmailUrl: webmailUrl } };
        setCurrentUser(updatedUser); databaseService.saveUser(updatedUser); addToast("Email settings saved.", "success");
    };

    const handleSaveAIConfig = () => {
        localStorage.setItem('xf_provider', aiProvider);
        localStorage.setItem('xf_api_keys', JSON.stringify(apiKeys));
        addToast(`AI settings saved. Provider: ${aiProvider.toUpperCase()}`, 'success');
    };

    const handleTestAI = async () => {
        setIsTestingAI(true);
        try {
            // Persist first to ensure service reads latest values
            localStorage.setItem('xf_provider', aiProvider);
            localStorage.setItem('xf_api_keys', JSON.stringify(apiKeys));
            
            const result = await testConnection();
            if (result.success) {
                addToast(`Success! Latency: ${result.latencyMs}ms. Model: ${result.modelUsed}`, 'success');
            } else {
                addToast(`Connection failed: ${result.message}`, 'error');
            }
        } catch (e) {
            addToast("Test failed.", 'error');
        } finally {
            setIsTestingAI(false);
        }
    };

    const renderTabContent = () => {
        switch (activeTab) {
            case 'profile':
                return (
                    <div className="space-y-6 max-w-2xl animate-in fade-in">
                        <div>
                            <h3 className="text-lg font-medium mb-4">Personal Information</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div><label className="block text-sm font-medium mb-1">Full Name</label><input value={profileForm.name} onChange={e => setProfileForm({...profileForm, name: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                <div><label className="block text-sm font-medium mb-1">Email</label><input value={profileForm.email} onChange={e => setProfileForm({...profileForm, email: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                <div><label className="block text-sm font-medium mb-1">Phone</label><input value={profileForm.phone} onChange={e => setProfileForm({...profileForm, phone: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                <div><label className="block text-sm font-medium mb-1">Job Title</label><input value={profileForm.title} onChange={e => setProfileForm({...profileForm, title: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                            </div>
                        </div>
                        <ImageUploader label="Profile Picture" value={profileForm.avatarUrl} onChange={(val) => setProfileForm({...profileForm, avatarUrl: val})} onRemove={() => setProfileForm({...profileForm, avatarUrl: ''})}/>
                        <div className="pt-4 border-t dark:border-slate-700">
                            <h3 className="text-lg font-medium mb-4 flex items-center gap-2"><Lock className="h-5 w-5 text-slate-500"/> Security & Password</h3>
                            <div>
                                <label className="block text-sm font-medium mb-1">New Password</label>
                                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="Enter new password to change..." autoComplete="new-password"/>
                                <p className="text-xs text-slate-500 mt-1">Leave blank to keep your current password.</p>
                            </div>
                        </div>
                        <div className="pt-4"><Button onClick={handleProfileUpdate}>Save Changes</Button></div>
                    </div>
                );
            case 'team':
                return (
                    <div className="space-y-6 animate-in fade-in">
                        <div className="flex justify-between items-center">
                            <div><h3 className="text-lg font-bold">Team Management</h3><p className="text-sm text-slate-500">Manage users and their roles.</p></div>
                            {canManageTeam && <Button onClick={() => setIsInviteModalOpen(true)}><Plus className="h-4 w-4 mr-2"/>Invite User</Button>}
                        </div>
                        <div className="overflow-x-auto border rounded-lg dark:border-slate-700">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-800">
                                    <tr className="text-left"><th className="p-3">User</th><th className="p-3">Role</th><th className="p-3">Department</th><th className="p-3 text-right">Actions</th></tr>
                                </thead>
                                <tbody className="divide-y dark:divide-slate-700">
                                    {users.map(user => (
                                        <tr key={user.id} className="group hover:bg-slate-50 dark:hover:bg-slate-900">
                                            <td className="p-3 flex items-center gap-3">
                                                <div style={{backgroundColor: user.avatarColor}} className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs">{user.initials}</div>
                                                <div><div className="font-medium">{user.name}</div><div className="text-xs text-slate-500">{user.email}</div></div>
                                            </td>
                                            <td className="p-3"><Badge variant="secondary">{user.role}</Badge></td>
                                            <td className="p-3">{user.department || '-'}</td>
                                            <td className="p-3 text-right">
                                                {canManageTeam && user.id !== currentUser.id && (
                                                    <Button variant="ghost" size="icon" className="text-red-500 opacity-0 group-hover:opacity-100" onClick={() => onDeleteUser(user.id)}><Trash2 className="h-4 w-4"/></Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        
                        {/* Invite Modal Overlay */}
                        {isInviteModalOpen && (
                            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                                <Card className="w-full max-w-md">
                                    <CardHeader><CardTitle>Invite New User</CardTitle></CardHeader>
                                    <CardContent className="space-y-3">
                                        <input className="w-full p-2 border rounded" placeholder="Full Name" value={inviteForm.name} onChange={e => setInviteForm({...inviteForm, name: e.target.value})}/>
                                        <input className="w-full p-2 border rounded" placeholder="Email Address" value={inviteForm.email} onChange={e => setInviteForm({...inviteForm, email: e.target.value})}/>
                                        <select className="w-full p-2 border rounded" value={inviteForm.role} onChange={e => setInviteForm({...inviteForm, role: e.target.value as UserRole})}>
                                            <option value="Member">Member</option><option value="Manager">Manager</option><option value="Admin">Admin</option>
                                        </select>
                                        <input className="w-full p-2 border rounded" type="password" placeholder="Temporary Password" value={inviteForm.password} onChange={e => setInviteForm({...inviteForm, password: e.target.value})}/>
                                    </CardContent>
                                    <CardFooter className="justify-end gap-2"><Button variant="ghost" onClick={() => setIsInviteModalOpen(false)}>Cancel</Button><Button onClick={handleInviteSubmit}>Send Invite</Button></CardFooter>
                                </Card>
                            </div>
                        )}
                    </div>
                );
            case 'roles':
                if (!canManageRoles) return <div className="p-8 text-center text-slate-500">You do not have permission to manage roles.</div>;
                return (
                    <div className="space-y-6 animate-in fade-in">
                        <div className="flex items-center gap-4 border-b pb-4 dark:border-slate-700 overflow-x-auto">
                            {(Object.keys(rolePermissions) as UserRole[]).map(role => (
                                <button key={role} onClick={() => setSelectedRoleForEdit(role)} className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${selectedRoleForEdit === role ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'}`}>
                                    {role}
                                </button>
                            ))}
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {Object.entries(rolePermissions[selectedRoleForEdit]).map(([view, perms]) => (
                                <Card key={view} className="border dark:border-slate-700">
                                    <CardContent className="p-4 flex items-center justify-between">
                                        <span className="font-medium text-sm">{view}</span>
                                        <div className="flex items-center gap-2">
                                            {['view', 'create', 'edit', 'delete'].map(action => (
                                                <button 
                                                    key={action}
                                                    onClick={() => handlePermissionToggle(selectedRoleForEdit, view as View, action as any)}
                                                    className={`px-2 py-1 text-[10px] uppercase font-bold rounded border transition-colors ${perms[action as keyof typeof perms] ? 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800' : 'bg-slate-50 text-slate-400 border-slate-200 dark:bg-slate-800 dark:border-slate-700'}`}
                                                >
                                                    {action}
                                                </button>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                );
            case 'billing':
                return (
                    <div className="space-y-6 animate-in fade-in max-w-4xl">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-none">
                                <CardContent className="p-6">
                                    <div className="flex justify-between items-start mb-6">
                                        <div><p className="text-blue-100 text-sm font-medium mb-1">Current Plan</p><h3 className="text-3xl font-bold">Enterprise</h3></div>
                                        <Badge className="bg-white/20 text-white border-0">Active</Badge>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-sm text-blue-100"><span>Seats Used</span><span>{users.length} / 20</span></div>
                                        <div className="w-full h-2 bg-blue-900/30 rounded-full overflow-hidden"><div className="h-full bg-white/80 rounded-full" style={{width: `${(users.length/20)*100}%`}}></div></div>
                                        <div className="flex justify-between text-sm text-blue-100 pt-2"><span>Storage</span><span>45GB / 1TB</span></div>
                                        <div className="w-full h-2 bg-blue-900/30 rounded-full overflow-hidden"><div className="h-full bg-white/80 rounded-full" style={{width: '4.5%'}}></div></div>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardHeader><CardTitle className="text-base">Payment Method</CardTitle></CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-center gap-3 p-3 border rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                        <div className="w-10 h-6 bg-slate-800 rounded flex items-center justify-center text-white text-[10px] font-bold">VISA</div>
                                        <div className="flex-1"><p className="text-sm font-medium">•••• •••• •••• 4242</p><p className="text-xs text-slate-500">Expires 12/25</p></div>
                                        <Button variant="ghost" size="sm">Edit</Button>
                                    </div>
                                    <div className="pt-2"><p className="text-sm text-slate-500 mb-2">Next invoice: $499.00 on Aug 1, 2024</p><Button variant="outline" size="sm" className="w-full"><Download className="h-4 w-4 mr-2"/> Download Invoices</Button></div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                );
            case 'appearance':
                return (
                    <div className="space-y-8 animate-in fade-in max-w-2xl">
                        <div>
                            <h3 className="text-lg font-medium mb-4">Theme</h3>
                            <div className="grid grid-cols-3 gap-4">
                                {['light', 'dark', 'system'].map((t) => (
                                    <button 
                                        key={t} 
                                        onClick={() => setTheme(t as any)} 
                                        className={`p-4 rounded-xl border-2 flex flex-col items-center gap-3 transition-all ${theme === t ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-slate-200 dark:border-slate-700 hover:border-blue-300'}`}
                                    >
                                        <div className={`w-full h-24 rounded-lg shadow-sm border ${t === 'dark' ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'}`}>
                                            <div className="w-full h-4 border-b flex items-center px-2 gap-1">
                                                <div className="w-2 h-2 rounded-full bg-red-400"></div><div className="w-2 h-2 rounded-full bg-yellow-400"></div><div className="w-2 h-2 rounded-full bg-green-400"></div>
                                            </div>
                                            <div className="p-2 space-y-2">
                                                <div className="w-3/4 h-2 rounded bg-slate-200 dark:bg-slate-700"></div>
                                                <div className="w-1/2 h-2 rounded bg-slate-200 dark:bg-slate-700"></div>
                                            </div>
                                        </div>
                                        <span className="capitalize font-medium text-sm">{t}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <h3 className="text-lg font-medium mb-4">Interface Density</h3>
                            <div className="p-4 border rounded-lg bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                                <div><p className="font-medium text-sm">Compact Mode</p><p className="text-xs text-slate-500">Reduce spacing for higher information density.</p></div>
                                <input type="checkbox" className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500"/>
                            </div>
                        </div>
                    </div>
                );
            case 'connections':
                return (
                    <div className="space-y-6 animate-in fade-in max-w-3xl">
                        <div className="flex justify-between items-center mb-2">
                            <div><h3 className="text-lg font-bold">Integrations</h3><p className="text-sm text-slate-500">Connect your tools to Xandra Flow.</p></div>
                        </div>
                        <div className="grid gap-4">
                            {integrations.map(integration => (
                                <div key={integration.id} className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 border rounded-lg shadow-sm">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${integration.connected ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                                            {/* Icons would dynamically map here, using placeholder for simplicity */}
                                            <Zap className="h-6 w-6"/>
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-sm">{integration.name}</h4>
                                            <p className="text-xs text-slate-500">{integration.description}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        {integration.connected ? <span className="text-xs text-green-600 font-medium flex items-center"><Check className="h-3 w-3 mr-1"/> Active</span> : <span className="text-xs text-slate-400">Inactive</span>}
                                        <button 
                                            onClick={() => handleIntegrationToggle(integration.id)}
                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${integration.connected ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                        >
                                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${integration.connected ? 'translate-x-6' : 'translate-x-1'}`}/>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            case 'certificates':
                return (
                    <div className="space-y-6 animate-in fade-in max-w-3xl">
                        <h3 className="text-lg font-bold">Certificate Template</h3>
                        <Card>
                            <CardContent className="p-6 space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div><label className="block text-sm font-medium mb-1">Organization Name</label><input value={certificateSettings.organizationName} onChange={e => setCertificateSettings({...certificateSettings, organizationName: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                    <div><label className="block text-sm font-medium mb-1">Proctor / Signatory Name</label><input value={certificateSettings.proctorName} onChange={e => setCertificateSettings({...certificateSettings, proctorName: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                </div>
                                <div><label className="block text-sm font-medium mb-1">Custom Message</label><textarea value={certificateSettings.customMessage} onChange={e => setCertificateSettings({...certificateSettings, customMessage: e.target.value})} rows={2} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <ImageUploader label="Organization Logo" value={certificateSettings.logoUrl} onChange={(val) => setCertificateSettings({...certificateSettings, logoUrl: val})} onRemove={() => setCertificateSettings({...certificateSettings, logoUrl: null})}/>
                                    <ImageUploader label="Digital Signature" value={certificateSettings.signatureUrl} onChange={(val) => setCertificateSettings({...certificateSettings, signatureUrl: val})} onRemove={() => setCertificateSettings({...certificateSettings, signatureUrl: null})}/>
                                </div>
                                <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded border">
                                    <input type="checkbox" checked={certificateSettings.includeSignature} onChange={e => setCertificateSettings({...certificateSettings, includeSignature: e.target.checked})} className="h-4 w-4"/>
                                    <label className="text-sm font-medium">Include Signature on Certificate</label>
                                </div>
                            </CardContent>
                            <CardFooter className="justify-end"><Button onClick={() => addToast("Certificate settings saved.", "success")}>Save Template</Button></CardFooter>
                        </Card>
                    </div>
                );
            case 'system':
                if (!canEditSystem) return <div className="p-8 text-center text-slate-500">Access Denied</div>;
                return (
                    <div className="space-y-6 animate-in fade-in max-w-2xl">
                        <h3 className="text-lg font-bold">System Configuration</h3>
                        <Card>
                            <CardContent className="p-6 space-y-6">
                                <div><label className="block text-sm font-medium mb-1">System Name (Branding)</label><input value={systemSettings.systemName} onChange={e => setSystemSettings({...systemSettings, systemName: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/></div>
                                <ImageUploader label="System Logo" value={systemSettings.logoUrl} onChange={(val) => setSystemSettings({...systemSettings, logoUrl: val})} onRemove={() => setSystemSettings({...systemSettings, logoUrl: null})}/>
                                <div className="flex items-center justify-between p-3 border rounded-lg bg-slate-50 dark:bg-slate-800/50">
                                    <div><p className="font-medium text-sm">Public Signup</p><p className="text-xs text-slate-500">Allow users to register accounts themselves.</p></div>
                                    <input type="checkbox" checked={systemSettings.allowSignup} onChange={e => setSystemSettings({...systemSettings, allowSignup: e.target.checked})} className="h-5 w-5 text-blue-600 rounded"/>
                                </div>
                            </CardContent>
                            <CardFooter className="justify-end"><Button onClick={() => { databaseService.saveSystemSettings(systemSettings); addToast("System settings saved.", "success"); }}>Save Configuration</Button></CardFooter>
                        </Card>
                    </div>
                );
            case 'approvals':
                return (
                    <div className="space-y-4 animate-in fade-in max-w-4xl">
                        <h3 className="text-lg font-bold">Pending Approvals</h3>
                        {profileRequests.length === 0 ? (
                            <div className="text-center py-12 bg-slate-50 dark:bg-slate-900 rounded-lg border-dashed border-2">
                                <CheckSquare className="h-10 w-10 text-slate-300 mx-auto mb-3"/>
                                <p className="text-slate-500">No pending approval requests.</p>
                            </div>
                        ) : (
                            <div className="grid gap-4">
                                {profileRequests.map(req => (
                                    <Card key={req.id}>
                                        <CardContent className="p-4 flex items-center justify-between">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-bold">{req.requesterName}</span>
                                                    <Badge variant="warning">Profile Update</Badge>
                                                </div>
                                                <p className="text-sm text-slate-500">Requested on {new Date(req.requestDate).toLocaleDateString()}</p>
                                                <div className="mt-2 text-sm bg-slate-100 dark:bg-slate-800 p-2 rounded">
                                                    {Object.entries(req.requestedChanges).map(([key, val]) => (
                                                        <div key={key} className="flex gap-2">
                                                            <span className="font-semibold capitalize w-24">{key}:</span>
                                                            <span className="text-slate-400 line-through mr-2">{(req.currentValues as any)[key]}</span>
                                                            <span className="text-green-600 font-medium">{val as any}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button size="sm" variant="destructive" onClick={() => onRejectRequest(req.id)}>Reject</Button>
                                                <Button size="sm" onClick={() => onApproveRequest(req.id)} className="bg-green-600 hover:bg-green-700 text-white">Approve</Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                );
            case 'notifications':
                return (
                    <div className="space-y-6 animate-in fade-in max-w-2xl">
                        <h3 className="text-lg font-bold">Notification Preferences</h3>
                        <Card>
                            <CardContent className="p-6 divide-y dark:divide-slate-700">
                                {[
                                    { label: "New Lead Alerts", desc: "When a new lead is assigned to you." },
                                    { label: "Deal Updates", desc: "When a deal stage changes." },
                                    { label: "Task Reminders", desc: "Daily digest of pending tasks." },
                                    { label: "System Announcements", desc: "Maintenance and feature updates." }
                                ].map((item, i) => (
                                    <div key={i} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                                        <div>
                                            <p className="font-medium text-sm">{item.label}</p>
                                            <p className="text-xs text-slate-500">{item.desc}</p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-slate-400">Email</span>
                                            <input type="checkbox" defaultChecked className="h-4 w-4 rounded"/>
                                            <span className="text-xs text-slate-400 ml-2">In-App</span>
                                            <input type="checkbox" defaultChecked className="h-4 w-4 rounded"/>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                            <CardFooter className="justify-end"><Button onClick={() => addToast("Preferences saved.", "success")}>Save Preferences</Button></CardFooter>
                        </Card>
                    </div>
                );
            case 'ai-provider':
                return (
                    <div className="space-y-6 max-w-3xl animate-in fade-in">
                        <div className="mb-4">
                            <h3 className="text-lg font-bold flex items-center gap-2"><Bot className="h-5 w-5 text-blue-600"/> AI Provider Settings</h3>
                            <p className="text-sm text-slate-500">Configure which AI model powers the system's intelligence features.</p>
                        </div>

                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2"><Cpu className="h-4 w-4"/> Active Provider</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 pt-4">
                                <div>
                                    <label className="text-xs font-bold uppercase text-slate-500 mb-2 block">Select Provider</label>
                                    <select 
                                        value={aiProvider} 
                                        onChange={(e) => setAiProvider(e.target.value as AIProvider)}
                                        className="w-full p-2.5 border rounded-md bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="gemini">Google Gemini (Recommended)</option>
                                        <option value="openai">OpenAI (GPT-4)</option>
                                        <option value="anthropic">Anthropic (Claude)</option>
                                        <option value="glm">GLM (Zhipu AI)</option>
                                        <option value="custom">Custom / Other (OpenAI Compatible)</option>
                                        <option value="mock">Mock Service (Testing)</option>
                                    </select>
                                </div>

                                {/* Dynamic Configuration Area */}
                                <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                                    {aiProvider === 'gemini' && (
                                        <div className="flex items-center gap-3 text-sm text-green-700 dark:text-green-400">
                                            <Shield className="h-5 w-5"/>
                                            <div>
                                                <p className="font-bold">Managed Configuration</p>
                                                <p>API Key is securely managed via system environment variables.</p>
                                            </div>
                                        </div>
                                    )}

                                    {aiProvider === 'mock' && (
                                        <div className="flex items-center gap-3 text-sm text-amber-700 dark:text-amber-400">
                                            <Zap className="h-5 w-5"/>
                                            <div>
                                                <p className="font-bold">Simulation Mode</p>
                                                <p>Uses local simulated responses. No API key required.</p>
                                            </div>
                                        </div>
                                    )}

                                    {(aiProvider === 'openai' || aiProvider === 'anthropic' || aiProvider === 'grok' || aiProvider === 'mistral') && (
                                        <div className="space-y-3 animate-in fade-in">
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">API Key</label>
                                                <input 
                                                    type="password" 
                                                    value={apiKeys[aiProvider] || ''} 
                                                    onChange={e => setApiKeys({ ...apiKeys, [aiProvider]: e.target.value })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 font-mono text-sm" 
                                                    placeholder={`Enter your ${aiProvider} API key`}
                                                />
                                            </div>
                                            {aiProvider === 'openai' && (
                                                <div>
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Model Name</label>
                                                    <input 
                                                        type="text" 
                                                        value={apiKeys.models?.[aiProvider] || 'gpt-4o'} 
                                                        onChange={e => setApiKeys({ ...apiKeys, models: { ...apiKeys.models, [aiProvider]: e.target.value } })}
                                                        className="w-full p-2 border rounded bg-white dark:bg-slate-900 text-sm" 
                                                        placeholder="gpt-4o"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {aiProvider === 'glm' && (
                                        <div className="space-y-3 animate-in fade-in">
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">API Key</label>
                                                <input 
                                                    type="password" 
                                                    value={apiKeys.glm || ''} 
                                                    onChange={e => setApiKeys({ ...apiKeys, glm: e.target.value })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 font-mono text-sm" 
                                                    placeholder="Enter your GLM API Key"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Model Name</label>
                                                <input 
                                                    type="text" 
                                                    value={apiKeys.models?.glm || 'glm-4'} 
                                                    onChange={e => setApiKeys({ ...apiKeys, models: { ...apiKeys.models, glm: e.target.value } })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 text-sm" 
                                                    placeholder="glm-4"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {aiProvider === 'custom' && (
                                        <div className="space-y-3 animate-in fade-in">
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Base URL</label>
                                                <input 
                                                    type="text" 
                                                    value={apiKeys.customConfig?.baseUrl || ''} 
                                                    onChange={e => setApiKeys({ ...apiKeys, customConfig: { ...apiKeys.customConfig, baseUrl: e.target.value } as any })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 font-mono text-sm" 
                                                    placeholder="https://api.example.com/v1"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">API Key</label>
                                                <input 
                                                    type="password" 
                                                    value={apiKeys.customConfig?.apiKey || ''} 
                                                    onChange={e => setApiKeys({ ...apiKeys, customConfig: { ...apiKeys.customConfig, apiKey: e.target.value } as any })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 font-mono text-sm" 
                                                    placeholder="sk-..."
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Model Name</label>
                                                <input 
                                                    type="text" 
                                                    value={apiKeys.customConfig?.modelName || ''} 
                                                    onChange={e => setApiKeys({ ...apiKeys, customConfig: { ...apiKeys.customConfig, modelName: e.target.value } as any })}
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-900 text-sm" 
                                                    placeholder="llama-3-70b"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                            <CardFooter className="justify-between border-t pt-4 dark:border-slate-800">
                                <Button variant="secondary" onClick={handleTestAI} disabled={isTestingAI}>
                                    {isTestingAI ? <Loader2 className="h-4 w-4 mr-2 animate-spin"/> : <RefreshCw className="h-4 w-4 mr-2"/>}
                                    Test Connection
                                </Button>
                                <Button onClick={handleSaveAIConfig}>Save Configuration</Button>
                            </CardFooter>
                        </Card>
                    </div>
                );
            case 'email':
                return (
                    <div className="space-y-6 max-w-4xl animate-in fade-in">
                        {isSignatureModalOpen && (
                            <SignatureEditorModal 
                                signature={editingSignature} 
                                onSave={handleSaveSignature} 
                                onClose={() => { setIsSignatureModalOpen(false); setEditingSignature(null); }} 
                            />
                        )}
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold flex items-center gap-2"><Mail className="h-5 w-5"/> Email Configuration</h3>
                                <p className="text-sm text-slate-500">Configure IMAP/POP3 & SMTP for syncing emails and AI automation.</p>
                            </div>
                            <Badge variant={currentUser.emailSettings?.isConnected ? 'success' : 'destructive'}>
                                {currentUser.emailSettings?.isConnected ? 'Connected' : 'Disconnected'}
                            </Badge>
                        </div>
                        
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <Card>
                                    <CardHeader className="pb-3 border-b dark:border-slate-800">
                                        <div className="flex justify-between">
                                            <CardTitle className="text-base flex items-center gap-2"><Server className="h-4 w-4"/> Server Settings</CardTitle>
                                            {emailConfig.provider === 'simulation' && <Badge variant="warning">Offline Mode</Badge>}
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4 pt-4">
                                        <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-lg flex flex-col gap-2 mb-2">
                                            <label className="text-xs font-bold uppercase text-slate-500 block">Connection Mode</label>
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => setEmailConfig({ ...emailConfig, provider: 'custom' })}
                                                    className={`flex-1 py-2 px-3 rounded text-sm font-medium flex items-center justify-center gap-2 border transition-all ${emailConfig.provider !== 'simulation' ? 'bg-white dark:bg-slate-700 border-blue-500 text-blue-600 dark:text-blue-400 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}
                                                >
                                                    <Wifi className="h-4 w-4"/> Real Server
                                                </button>
                                                <button 
                                                    onClick={() => setEmailConfig({ ...emailConfig, provider: 'simulation' })}
                                                    className={`flex-1 py-2 px-3 rounded text-sm font-medium flex items-center justify-center gap-2 border transition-all ${emailConfig.provider === 'simulation' ? 'bg-white dark:bg-slate-700 border-amber-500 text-amber-600 dark:text-amber-400 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}
                                                >
                                                    <WifiOff className="h-4 w-4"/> Internal / Offline
                                                </button>
                                            </div>
                                            {emailConfig.provider === 'simulation' && (
                                                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                                                    <strong>Simulation Mode:</strong> Bypasses connection checks. Incoming emails are simulated or local-only. Useful if your hosting firewall blocks port 995.
                                                </p>
                                            )}
                                        </div>

                                        <div className={emailConfig.provider === 'simulation' ? 'opacity-50 pointer-events-none' : ''}>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Username / Email</label>
                                                <input value={emailConfig.username} onChange={e => setEmailConfig({...emailConfig, username: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="you@company.com"/>
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Password / App Password</label>
                                                <input type="password" value={emailConfig.password || ''} onChange={e => setEmailConfig({...emailConfig, password: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="••••••••"/>
                                            </div>
                                            
                                            <div className="grid grid-cols-3 gap-4 pt-2">
                                                <div className="col-span-1">
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Protocol</label>
                                                    <select 
                                                        value={emailConfig.incomingProtocol || 'imap'} 
                                                        onChange={e => setEmailConfig({...emailConfig, incomingProtocol: e.target.value as any})} 
                                                        className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                                                    >
                                                        <option value="imap">IMAP</option>
                                                        <option value="pop3">POP3</option>
                                                    </select>
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Host</label>
                                                    <input value={emailConfig.imapHost} onChange={e => setEmailConfig({...emailConfig, imapHost: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="mail.server.com"/>
                                                </div>
                                                <div className="col-span-1">
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Port</label>
                                                    <input type="number" value={emailConfig.imapPort} onChange={e => setEmailConfig({...emailConfig, imapPort: parseInt(e.target.value)})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/>
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">SMTP Host</label>
                                                    <input value={emailConfig.smtpHost} onChange={e => setEmailConfig({...emailConfig, smtpHost: e.target.value})} className="w-full p-2 border rounded bg-white dark:bg-slate-800" placeholder="smtp.gmail.com"/>
                                                </div>
                                                <div>
                                                    <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">SMTP Port</label>
                                                    <input type="number" value={emailConfig.smtpPort} onChange={e => setEmailConfig({...emailConfig, smtpPort: parseInt(e.target.value)})} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Security Protocol</label>
                                                <select value={emailConfig.security} onChange={e => setEmailConfig({...emailConfig, security: e.target.value as any})} className="w-full p-2 border rounded bg-white dark:bg-slate-800">
                                                    <option value="ssl">SSL/TLS</option>
                                                    <option value="tls">STARTTLS</option>
                                                    <option value="none">None</option>
                                                </select>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                            
                            <div className="space-y-6">
                                <Card>
                                    <CardHeader className="pb-3 border-b dark:border-slate-800">
                                        <CardTitle className="text-base flex items-center gap-2"><Monitor className="h-4 w-4"/> Interface Configuration</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4 pt-4">
                                        <div>
                                            <label className="text-xs font-bold uppercase text-slate-500 mb-2 block">Client Interface</label>
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => setEmailClientType('builtin')}
                                                    className={`flex-1 py-3 px-3 rounded-lg border transition-all text-sm font-medium ${emailClientType === 'builtin' ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                                >
                                                    Built-in AI Inbox
                                                </button>
                                                <button 
                                                    onClick={() => setEmailClientType('external')}
                                                    className={`flex-1 py-3 px-3 rounded-lg border transition-all text-sm font-medium ${emailClientType === 'external' ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                                                >
                                                    External Webmail
                                                </button>
                                            </div>
                                        </div>

                                        {emailClientType === 'external' && (
                                            <div className="animate-in fade-in slide-in-from-top-2">
                                                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-md text-sm text-blue-800 dark:text-blue-200 mb-3">
                                                    <p className="font-semibold mb-1">Recommendation: SnappyMail</p>
                                                    <p>For the most reliable email experience, install <strong>SnappyMail</strong> on your server and enter its URL below. This embeds it directly into the CRM.</p>
                                                    <a href="https://snappymail.eu/" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline text-xs mt-1 inline-flex items-center">Get SnappyMail <ExternalLink className="h-3 w-3 ml-1"/></a>
                                                </div>
                                                <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Webmail URL</label>
                                                <input 
                                                    value={webmailUrl} 
                                                    onChange={e => setWebmailUrl(e.target.value)} 
                                                    className="w-full p-2 border rounded bg-white dark:bg-slate-800" 
                                                    placeholder="https://your-domain.com/snappymail/"
                                                />
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-3 border-b dark:border-slate-800">
                                        <CardTitle className="text-base flex items-center gap-2"><SettingsIcon className="h-4 w-4"/> AI & Automation</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4 pt-4">
                                        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
                                            <div>
                                                <p className="font-medium text-sm">AI Email Analysis</p>
                                                <p className="text-xs text-slate-500">Analyze incoming emails for sentiment and priority.</p>
                                            </div>
                                            <input 
                                                type="checkbox" 
                                                checked={currentUser.emailSettings?.aiFeaturesEnabled || false} 
                                                onChange={e => {
                                                    const fallbackSettings: any = {
                                                        server: emailConfig,
                                                        syncFrequency: '15min',
                                                        isConnected: false,
                                                        lastSync: null
                                                    };
                                                    const currentSettings = currentUser.emailSettings || fallbackSettings;
                                                    const updatedUser = { ...currentUser, emailSettings: { ...currentSettings, aiFeaturesEnabled: e.target.checked } };
                                                    setCurrentUser(updatedUser);
                                                    databaseService.saveUser(updatedUser);
                                                }}
                                                className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
                                            />
                                        </div>
                                        
                                        <div>
                                            <label className="text-xs font-bold uppercase text-slate-500 mb-1 block">Sync Frequency</label>
                                            <select 
                                                value={currentUser.emailSettings?.syncFrequency || '15min'}
                                                onChange={e => {
                                                    const fallbackSettings: any = {
                                                        server: emailConfig,
                                                        syncFrequency: '15min',
                                                        isConnected: false,
                                                        lastSync: null
                                                    };
                                                    const currentSettings = currentUser.emailSettings || fallbackSettings;
                                                    const updatedUser = { ...currentUser, emailSettings: { ...currentSettings, syncFrequency: e.target.value as any } };
                                                    setCurrentUser(updatedUser);
                                                    databaseService.saveUser(updatedUser);
                                                }}
                                                className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                                            >
                                                <option value="5min">Every 5 Minutes</option>
                                                <option value="15min">Every 15 Minutes</option>
                                                <option value="1hour">Every Hour</option>
                                                <option value="manual">Manual Only</option>
                                            </select>
                                        </div>
                                        
                                        {imapError && (
                                            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md text-sm text-amber-800 dark:text-amber-200 mt-4 animate-in fade-in">
                                                <p className="flex gap-2 font-bold"><AlertTriangle className="h-4 w-4 shrink-0 mt-0.5"/> Connection Issue Detected:</p>
                                                <p className="mt-1">{imapError}</p>
                                                <div className="mt-3 pt-3 border-t border-amber-200 dark:border-amber-800">
                                                    <p className="text-xs font-bold mb-1">Recommended Solution:</p>
                                                    <button 
                                                        onClick={() => setEmailConfig({ ...emailConfig, provider: 'simulation' })}
                                                        className="text-xs bg-amber-100 hover:bg-amber-200 dark:bg-amber-800 dark:hover:bg-amber-700 text-amber-900 dark:text-amber-100 px-2 py-1 rounded transition-colors"
                                                    >
                                                        Switch to Internal Mode
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        
                                        <div className="pt-2 border-t dark:border-slate-700 mt-4">
                                            <p className="text-xs text-slate-500 mb-3">Use the buttons below to verify your connection before saving.</p>
                                        </div>
                                    </CardContent>
                                </Card>
                                
                                <div className="flex flex-col gap-2">
                                    <div className="flex gap-2 justify-end">
                                        <Button variant="secondary" onClick={handleTestEmail} disabled={isTestingEmail || !canEditEmail}>
                                            {isTestingEmail ? <Loader2 className="h-4 w-4 mr-2 animate-spin"/> : <RefreshCw className="h-4 w-4 mr-2"/>}
                                            {emailConfig.provider === 'simulation' ? 'Simulate Test' : 'Test Incoming'}
                                        </Button>
                                        <Button variant="secondary" onClick={handleSendTestEmail} disabled={isSendingTestEmail || !canEditEmail}>
                                            {isSendingTestEmail ? <Loader2 className="h-4 w-4 mr-2 animate-spin"/> : <Send className="h-4 w-4 mr-2"/>}
                                            Test Outgoing
                                        </Button>
                                    </div>
                                    <Button onClick={handleSaveEmailConfig} disabled={!canEditEmail} className="w-full">
                                        <Check className="h-4 w-4 mr-2"/> Save Settings
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Signatures Section - Appended to Email Tab */}
                        <div className="pt-6 border-t dark:border-slate-700 mt-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold flex items-center gap-2"><PenTool className="h-5 w-5"/> Email Signatures</h3>
                                <Button size="sm" onClick={() => { setEditingSignature(null); setIsSignatureModalOpen(true); }}>
                                    <Plus className="h-4 w-4 mr-2"/> Add Signature
                                </Button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {emailSignatures.length > 0 ? emailSignatures.map(sig => (
                                    <Card key={sig.id} className="group hover:border-blue-500 transition-colors">
                                        <CardContent className="p-4">
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className="font-bold">{sig.name}</h4>
                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => { setEditingSignature(sig); setIsSignatureModalOpen(true); }} className="p-1 text-slate-500 hover:text-blue-600 rounded"><Edit2 className="h-4 w-4"/></button>
                                                    <button onClick={() => handleDeleteSignature(sig.id)} className="p-1 text-slate-500 hover:text-red-600 rounded"><Trash2 className="h-4 w-4"/></button>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap gap-2 mb-3">
                                                {sig.useForNew && <Badge variant="success" className="text-[10px]">New Emails</Badge>}
                                                {sig.useForReply && <Badge variant="secondary" className="text-[10px]">Replies</Badge>}
                                            </div>
                                            <div className="text-xs text-slate-500 border-t dark:border-slate-700 pt-2 line-clamp-3" dangerouslySetInnerHTML={{ __html: sig.content }} />
                                        </CardContent>
                                    </Card>
                                )) : (
                                    <div className="col-span-full text-center py-8 bg-slate-50 dark:bg-slate-800 rounded-lg border-dashed border-2 border-slate-200 dark:border-slate-700">
                                        <p className="text-slate-500 text-sm">No signatures created yet.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen flex flex-col">
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-6">Settings</h1>
            <div className="flex flex-col md:flex-row gap-8 flex-1">
                <aside className="w-full md:w-64 space-y-1 overflow-y-auto h-[calc(100vh-8rem)] sticky top-6 self-start">
                    {[
                        { id: 'profile', label: 'My Profile', icon: UserIcon },
                        { id: 'team', label: 'Team', icon: Users },
                        { id: 'ai-provider', label: 'AI Provider', icon: Bot },
                        { id: 'email', label: 'Email Config', icon: Mail },
                        { id: 'connections', label: 'Integrations', icon: GitBranch },
                        { id: 'roles', label: 'Roles & Permissions', icon: Shield },
                        { id: 'appearance', label: 'Appearance', icon: Palette },
                        { id: 'notifications', label: 'Notifications', icon: Bell },
                        { id: 'billing', label: 'Billing & Plans', icon: CreditCard },
                        { id: 'system', label: 'System', icon: SettingsIcon, hidden: !canEditSystem },
                        { id: 'certificates', label: 'Certificates', icon: Award },
                        { id: 'approvals', label: 'Approvals', icon: CheckSquare }
                    ].filter(t => !t.hidden).map(tab => (
                        <button key={tab.id} onClick={() => setActiveTab(tab.id as TabId)} className={`w-full flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === tab.id ? 'bg-blue-50 text-blue-700 dark:bg-slate-800 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                            <tab.icon className="h-5 w-5" /><span>{tab.label}</span>
                        </button>
                    ))}
                </aside>
                <main className="flex-1 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
                    {renderTabContent()}
                </main>
            </div>
        </div>
    );
};
