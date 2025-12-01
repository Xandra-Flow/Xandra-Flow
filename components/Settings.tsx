import React, { useState, useRef, useEffect } from 'react';
import type { User, AIProvider, ApiKeys, RolePermissions, CertificateSettings, EmailSignature, SystemSettings, ProfileUpdateRequest, UserRole, CustomAIConfig, EmailServerConfig, View, AIConnectionResult, LinkedInSettings } from '../types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useToasts } from './../contexts/ToastContext';
import { useTheme } from './../contexts/ThemeContext';
import { User as UserIcon, Users, Shield, Link as LinkIcon, Award, LogOut, Plus, Trash2, Check, X, Mail, Monitor, Upload, RefreshCw, AlertTriangle, Lock, Palette, PenTool, Loader2, Settings as SettingsIcon, Briefcase, CheckSquare, Download, Sparkles, Key, Globe, CreditCard, Bell, GitBranch, Server, Linkedin, Calendar, MessageSquare, Zap, BrainCircuit, Send, WifiOff, Wifi, ExternalLink } from 'lucide-react';
import { databaseService } from '../services/databaseService';
import { testConnection } from '../services/aiService';
import { RichTextEditor } from './ui/RichTextEditor';
import { useLayout } from './../contexts/LayoutContext';

interface SettingsProps {
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    aiProvider: AIProvider;
    setAiProvider: (provider: AIProvider) => void;
    currentUser: User;
    setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
    onInviteUser: (name: string, email: string, role: UserRole, password?: string) => { success: boolean; message: string };
    onDeleteUser: (userId: string) => void;
    apiKeys: ApiKeys;
    setApiKeys: (keys: ApiKeys) => void;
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

type TabId = 'profile' | 'team' | 'roles' | 'billing' | 'notifications' | 'appearance' | 'connections' | 'ai' | 'certificates' | 'system' | 'approvals' | 'email';

const ReadOnlyBanner = () => (
    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 rounded-md flex items-center gap-2 mb-4 text-sm text-amber-800 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4"/>
        <span>You do not have permission to edit these settings.</span>
    </div>
);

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

const LinkedInConfigModal: React.FC<{
    currentSettings: LinkedInSettings | undefined;
    onSave: (settings: LinkedInSettings) => void;
    onClose: () => void;
    addToast: (msg: string, type: any) => void;
}> = ({ currentSettings, onSave, onClose, addToast }) => {
    const [settings, setSettings] = useState<LinkedInSettings>(currentSettings || {
        isConnected: false,
        automationEnabled: false,
        connectionMethod: 'cookie',
        username: '',
        sessionCookie: ''
    });

    const handleSave = () => {
        if (!settings.username) {
            addToast('Username is required.', 'error');
            return;
        }
        onSave({
            ...settings,
            isConnected: !!settings.username, 
            connectedAt: new Date().toISOString()
        });
        onClose();
    };

    const handleTestCookie = () => {
        if (!settings.sessionCookie || settings.sessionCookie.length < 20) {
            addToast('Invalid cookie format. It should be a long string.', 'error');
            return;
        }
        // Simulate validation
        setTimeout(() => {
            addToast('Cookie format looks valid. (Real validation requires backend)', 'success');
        }, 800);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Linkedin className="h-5 w-5 text-blue-600"/> Connect LinkedIn</CardTitle>
                    <CardDescription>Automate connection requests and messages.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">LinkedIn Username</label>
                        <input 
                            value={settings.username} 
                            onChange={e => setSettings({...settings, username: e.target.value})} 
                            className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                            placeholder="john.doe"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium mb-1">Session Cookie (li_at)</label>
                        <div className="flex gap-2">
                            <input 
                                type="password"
                                value={settings.sessionCookie} 
                                onChange={e => setSettings({...settings, sessionCookie: e.target.value})} 
                                className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                                placeholder="Enter your li_at cookie..."
                            />
                            <Button variant="secondary" onClick={handleTestCookie} size="sm">Test</Button>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Required for automation. Open LinkedIn {'>'} F12 {'>'} Application {'>'} Cookies {'>'} li_at</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <input 
                            type="checkbox" 
                            id="autoEnabled" 
                            checked={settings.automationEnabled}
                            onChange={e => setSettings({...settings, automationEnabled: e.target.checked})}
                        />
                        <label htmlFor="autoEnabled" className="text-sm">Enable Daily Automation Limits</label>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Connect Account</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

export const Settings: React.FC<SettingsProps> = ({
    users, setUsers, aiProvider, setAiProvider, currentUser, setCurrentUser, onInviteUser, onDeleteUser,
    apiKeys, setApiKeys, rolePermissions, setRolePermissions, onLogout,
    certificateSettings, setCertificateSettings, isDbConnected, emailSignatures, setEmailSignatures,
    systemSettings, setSystemSettings, profileRequests, onRequestUpdate, onApproveRequest, onRejectRequest
}) => {
    const [activeTab, setActiveTab] = useState<TabId>('profile');
    const { addToast } = useToasts();
    const { theme, setTheme } = useTheme();
    const { setSidebarPosition, setIsSidebarCollapsedDefault, sidebarPosition, isSidebarCollapsedDefault } = useLayout();
    
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteName, setInviteName] = useState('');
    const [inviteRole, setInviteRole] = useState<UserRole>('Member');
    const [profileForm, setProfileForm] = useState({ name: currentUser.name, email: currentUser.email, phone: currentUser.phone || '', title: currentUser.title || '', avatarUrl: currentUser.avatarUrl || '' });
    const [newPassword, setNewPassword] = useState('');
    
    // AI Testing State
    const [isTestingAI, setIsTestingAI] = useState(false);
    const [aiTestResult, setAiTestResult] = useState<AIConnectionResult | null>(null);
    const [customAIConfig, setCustomAIConfig] = useState<CustomAIConfig>(apiKeys.customConfig || { baseUrl: '', modelName: '', apiKey: '' });
    
    // Email Config State
    const [emailConfig, setEmailConfig] = useState<EmailServerConfig>(currentUser.emailSettings?.server || {
        provider: 'custom', incomingProtocol: 'imap', imapHost: '', imapPort: 993, smtpHost: '', smtpPort: 587, username: '', security: 'tls', useSSL: true
    });
    // Email Interface State
    const [emailClientType, setEmailClientType] = useState<'builtin' | 'external'>(currentUser.emailSettings?.clientType || 'builtin');
    const [webmailUrl, setWebmailUrl] = useState<string>(currentUser.emailSettings?.webmailUrl || '');

    const [isTestingEmail, setIsTestingEmail] = useState(false);
    const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
    const [imapError, setImapError] = useState<string | null>(null);
    
    // LinkedIn Config State
    const [isLinkedInModalOpen, setIsLinkedInModalOpen] = useState(false);

    const canEditTeam = rolePermissions[currentUser.role]['Settings - Team']?.edit;
    const canViewRoles = rolePermissions[currentUser.role]['Settings - Roles']?.view;
    const canEditRoles = rolePermissions[currentUser.role]['Settings - Roles']?.edit;
    const canEditSystem = rolePermissions[currentUser.role]['Settings - System']?.edit;
    const canEditEmail = rolePermissions[currentUser.role]['Settings - Email']?.edit;

    const handleInvite = () => {
        const result = onInviteUser(inviteName, inviteEmail, inviteRole);
        if (result.success) { setInviteEmail(''); setInviteName(''); addToast(result.message, 'success'); } else { addToast(result.message, 'error'); }
    };

    const handleProfileUpdate = () => {
        onRequestUpdate(profileForm);
        if (newPassword) { databaseService.updatePassword(currentUser.id, newPassword); setNewPassword(''); }
        addToast('Profile update requested/saved.', 'success');
    };

    const handleSetAiProvider = (provider: AIProvider) => {
        setAiProvider(provider);
        localStorage.setItem('activeAIProvider', provider);
    };

    const handleTestAI = async () => {
        setIsTestingAI(true);
        setAiTestResult(null);
        localStorage.setItem('activeAIProvider', aiProvider);
        if (apiKeys[aiProvider]) {
            const storedKeys = JSON.parse(localStorage.getItem('apiKeys') || '{}');
            storedKeys[aiProvider] = apiKeys[aiProvider];
            localStorage.setItem('apiKeys', JSON.stringify(storedKeys));
        }

        const result = await testConnection();
        setAiTestResult(result);
        addToast(result.success ? "Connection successful!" : "Connection failed.", result.success ? 'success' : 'error');
        setIsTestingAI(false);
    };

    const handleSaveCustomAI = () => {
        setApiKeys({ ...apiKeys, customConfig: customAIConfig });
        addToast('Custom AI Configuration Saved', 'success');
    };
    
    const handleTestEmail = async () => {
        if (emailConfig.provider === 'simulation') {
            addToast("Internal Mode Active: Simulating connection success.", "success");
            setImapError(null);
            const updatedUser: User = { 
                ...currentUser, 
                emailSettings: { 
                    ...currentUser.emailSettings,
                    // Ensure complete object to avoid partial updates
                    isConnected: true, 
                    server: emailConfig, 
                    lastSync: new Date().toISOString(),
                    syncFrequency: currentUser.emailSettings?.syncFrequency || '15min',
                    clientType: emailClientType,
                    webmailUrl: webmailUrl
                } 
            };
            setCurrentUser(updatedUser);
            databaseService.saveUser(updatedUser);
            return;
        }

        setIsTestingEmail(true);
        setImapError(null);
        try {
            const result = await databaseService.testEmailConfiguration(emailConfig);
            
            if (result.success) {
                if (result.warning === 'imap_missing') {
                     addToast("SMTP Connected! Incoming emails will be simulated/local only.", "warning");
                     setImapError("Incoming sync disabled (Server missing IMAP ext). SMTP is Active.");
                } else {
                     addToast("Incoming Connection successful!", "success");
                }
                
                // Save connection status immediately upon success to verify credentials are good
                const updatedUser: User = { 
                    ...currentUser, 
                    emailSettings: { 
                        ...currentUser.emailSettings,
                        // Ensure complete object structure
                        isConnected: true, 
                        server: emailConfig, 
                        lastSync: new Date().toISOString(),
                        syncFrequency: currentUser.emailSettings?.syncFrequency || '15min',
                        clientType: emailClientType,
                        webmailUrl: webmailUrl
                    } 
                };
                setCurrentUser(updatedUser);
                databaseService.saveUser(updatedUser);
            } else {
                if (result.message.includes('111')) {
                    setImapError("Connection Refused: Your hosting firewall is blocking external connections.");
                }
                addToast(`Connection failed: ${result.message}`, "error");
            }
        } catch (e: any) {
            addToast("Test failed due to an unexpected error.", "error");
        } finally {
            setIsTestingEmail(false);
        }
    };

    const handleSendTestEmail = async () => {
        if (emailConfig.provider === 'simulation') {
            addToast("Internal Mode: Email logged successfully (not sent).", "success");
            return;
        }
        setIsSendingTestEmail(true);
        try {
            const result = await databaseService.sendTestEmail(emailConfig, currentUser.email);
            if (result.success) {
                addToast("Test email sent successfully!", "success");
            } else {
                addToast(`Sending failed: ${result.message}`, "error");
            }
        } catch (e: any) {
            addToast("Sending failed.", "error");
        } finally {
            setIsSendingTestEmail(false);
        }
    };

    const handleSaveEmailConfig = () => {
        const updatedUser: User = {
            ...currentUser,
            emailSettings: {
                ...currentUser.emailSettings,
                isConnected: true, // Force connected state when user manually saves
                lastSync: new Date().toISOString(),
                syncFrequency: currentUser.emailSettings?.syncFrequency || '15min',
                server: emailConfig,
                clientType: emailClientType, // Save the selected interface preference
                webmailUrl: webmailUrl
            }
        };
        setCurrentUser(updatedUser);
        databaseService.saveUser(updatedUser); 
        addToast("Email settings saved.", "success");
    };
    
    const handleConnectLinkedIn = (settings: LinkedInSettings) => {
        const updatedUser: User = {
            ...currentUser,
            linkedinSettings: settings
        };
        setCurrentUser(updatedUser);
        databaseService.saveUser(updatedUser);
        addToast("LinkedIn account connected.", "success");
    };
    
    const handleModelChange = (provider: AIProvider, modelName: string) => {
        const updatedModels = { ...(apiKeys.models || {}), [provider]: modelName };
        const newKeys = { ...apiKeys, models: updatedModels };
        setApiKeys(newKeys);
        localStorage.setItem('apiKeys', JSON.stringify(newKeys));
    };

    useEffect(() => {
        localStorage.setItem('activeAIProvider', aiProvider);
    }, [aiProvider]);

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
                                <input 
                                    type="password" 
                                    value={newPassword} 
                                    onChange={e => setNewPassword(e.target.value)} 
                                    className="w-full p-2 border rounded bg-white dark:bg-slate-800" 
                                    placeholder="Enter new password to change..."
                                    autoComplete="new-password"
                                />
                                <p className="text-xs text-slate-500 mt-1">Leave blank to keep your current password.</p>
                            </div>
                        </div>
                        <div className="pt-4"><Button onClick={handleProfileUpdate}>Save Changes</Button></div>
                    </div>
                );
            case 'email':
                return (
                    <div className="space-y-6 max-w-4xl animate-in fade-in">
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
                                        {/* Connection Mode Toggle */}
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
                                {/* Interface Configuration */}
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
                                        <CardTitle className="text-base flex items-center gap-2"><BrainCircuit className="h-4 w-4"/> AI & Automation</CardTitle>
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
                                                    // Safe update: ensure server object exists in fallback
                                                    const fallbackSettings: any = {
                                                        server: emailConfig, // use current config state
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
                                                    // Safe update: ensure server object exists in fallback
                                                    const fallbackSettings: any = {
                                                        server: emailConfig, // use current config state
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
                        { id: 'ai', label: 'AI Provider', icon: Sparkles },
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