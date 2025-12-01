
import React, { useState, useEffect } from 'react';
import { LayoutProvider } from './contexts/LayoutContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { PermissionContext } from './contexts/PermissionContext';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import EmailInbox from './components/EmailInbox';
import ProspectsView from './components/Prospects';
import Campaigns from './components/Campaigns';
import WorkflowsView from './components/Workflows';
import LeadGeneration from './components/LeadGeneration';
import ProductsView from './components/Products';
import Analytics from './components/Analytics';
import TeamPerformance from './components/TeamPerformance';
import LiveCall from './components/LiveCall';
import Playbooks from './components/Playbooks';
import { TrainingCenter } from './components/TrainingCenter';
import AIGenerator from './components/AIGenerator';
import Integrations from './components/Integrations';
import { Settings } from './components/Settings';
import Login from './components/Login';
import Signup from './components/Signup';
import Installer from './components/Installer';
import { databaseService } from './services/databaseService';
import { initialUsers } from './data/users';
import { initialProspects } from './data/prospects';
import { initialDeals } from './data/deals';
import { initialLists } from './data/lists';
import { initialWorkflows } from './data/workflows';
import { initialProducts } from './data/products';
import { initialCourses, initialTrainingModules } from './data/training';
import { initialRolePermissions } from './data/permissions';
import { initialDiscussionThreads, initialStudyGroups } from './data/social';
import { templates as initialTemplates } from './data/templates';
import type { User, Prospect, Deal, ProspectList, Workflow, Product, Course, TrainingModule, DiscussionThread, StudyGroup, Template, View, AIProvider, ApiKeys, RolePermissions, CertificateSettings, EmailSignature, SystemSettings, Campaign, ProfileUpdateRequest, UserRole } from './types';
import { useToasts } from './contexts/ToastContext';
import { Loader2 } from 'lucide-react';

// Helper for safe JSON parsing
const safeJSONParse = <T,>(key: string, fallback: T): T => {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : fallback;
    } catch (e) {
        console.warn(`Failed to parse ${key} from localStorage, using fallback.`, e);
        return fallback;
    }
};

const AppContent: React.FC = () => {
    // LAZY INITIALIZATION
    const [isInstalled, setIsInstalled] = useState<boolean>(() => {
        return localStorage.getItem('xf_installed') === 'true';
    });
    const [isCheckingRegistry, setIsCheckingRegistry] = useState(!isInstalled);
    
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [activeView, setActiveView] = useState<View>('Dashboard');
    const [isSignupMode, setIsSignupMode] = useState(false);
    const { addToast } = useToasts();

    // Data State
    const [users, setUsers] = useState<User[]>([]);
    const [prospects, setProspects] = useState<Prospect[]>([]);
    const [deals, setDeals] = useState<Deal[]>([]);
    const [prospectLists, setProspectLists] = useState<ProspectList[]>([]);
    const [workflows, setWorkflows] = useState<Workflow[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [trainingModules, setTrainingModules] = useState<TrainingModule[]>([]);
    const [discussionThreads, setDiscussionThreads] = useState<DiscussionThread[]>(initialDiscussionThreads);
    const [studyGroups, setStudyGroups] = useState<StudyGroup[]>(initialStudyGroups);
    const [templates, setTemplates] = useState<Template[]>(initialTemplates);
    
    // Settings State
    const [aiProvider, setAiProvider] = useState<AIProvider>('gemini');
    const [apiKeys, setApiKeys] = useState<ApiKeys>({});
    const [rolePermissions, setRolePermissions] = useState<RolePermissions>(initialRolePermissions);
    const [certificateSettings, setCertificateSettings] = useState<CertificateSettings>({
        proctorName: 'Director of Sales',
        organizationName: 'Sales Organization',
        issueDate: new Date().toISOString(),
        certificateId: 'CERT',
        customMessage: 'For outstanding performance and dedication to professional development.',
        includeSignature: true,
        logoUrl: null,
        logoPosition: 'top-center',
        logoSize: 'medium',
        signatureUrl: null
    });
    const [emailSignatures, setEmailSignatures] = useState<EmailSignature[]>([]);
    const [connectedIntegrations, setConnectedIntegrations] = useState<Set<string>>(new Set());
    const [systemSettings, setSystemSettings] = useState<SystemSettings>({ systemName: 'Xandra Flow CRM', logoUrl: null, allowSignup: true });
    const [profileRequests, setProfileRequests] = useState<ProfileUpdateRequest[]>([]);

    // Other UI State
    const [preselectedPlaybookId, setPreselectedPlaybookId] = useState<string | null>(null);

    // CLEANUP LEGACY KEYS
    useEffect(() => {
        const keysToRemove = [
            'salespulse_users', 'salespulse_prospects', 'salespulse_deals', 
            'salespulse_lists', 'salespulse_workflows', 'salespulse_products',
            'salespulse_campaigns', 'salespulse_courses', 'salespulse_modules',
            'salespulse_emails', 'salespulse_settings',
            'sp_installed', 'sp_mode', 'sp_api_url', 'sp_api_key', 'sp_supabase_url', 'sp_supabase_key'
        ];
        keysToRemove.forEach(key => {
            if (localStorage.getItem(key)) {
                localStorage.removeItem(key);
            }
        });
    }, []);

    // AUTO-DISCOVERY LOGIC
    useEffect(() => {
        const checkForBackend = async () => {
            if (isInstalled) {
                setIsCheckingRegistry(false);
                return;
            }

            // Attempt to find api.php in root using PING endpoint
            try {
                const endpointsToCheck = ['./api.php?endpoint=ping', 'api.php?endpoint=ping'];
                let found = false;

                for (const endpoint of endpointsToCheck) {
                    if(found) break;
                    try {
                        const controller = new AbortController();
                        const timeoutId = setTimeout(() => controller.abort(), 2000);
                        
                        const response = await fetch(endpoint, { 
                            method: 'GET',
                            signal: controller.signal
                        });
                        
                        clearTimeout(timeoutId);

                        if (response.ok) {
                            const text = await response.text();
                            if (text.includes('Pong') || text.includes('success')) {
                                console.log('Auto-discovered backend at', endpoint);
                                
                                // Construct full URL
                                const currentPath = window.location.pathname;
                                const basePath = currentPath.substring(0, currentPath.lastIndexOf('/') + 1);
                                const apiPath = endpoint.split('?')[0].replace('./', ''); 
                                const apiUrl = `${window.location.origin}${basePath}${apiPath}`;

                                localStorage.setItem('xf_api_url', apiUrl);
                                localStorage.setItem('xf_mode', 'custom_api');
                                localStorage.setItem('xf_installed', 'true');
                                
                                setIsInstalled(true);
                                found = true;
                            }
                        }
                    } catch(e) { /* ignore individual fetch error */ }
                }
            } catch (e) {
                console.log("Auto-discovery failed. Showing installer.");
            } finally {
                setIsCheckingRegistry(false);
            }
        };

        checkForBackend();
    }, []);

    useEffect(() => {
        if (isInstalled && !isCheckingRegistry) {
            loadData();
        }
    }, [isInstalled, isCheckingRegistry]);

    const loadData = async () => {
        try {
            // Attempt to load settings first to check connection integrity
            try {
                const settings = await databaseService.getSystemSettings();
                if (settings) setSystemSettings(settings);
            } catch (connErr: any) {
                console.error("Connection check failed:", connErr);
                addToast(`Could not connect to database. ${connErr.message}`, "error");
                return;
            }

            const loadedUsers = await databaseService.getUsers();
            if (loadedUsers && loadedUsers.length > 0) setUsers(loadedUsers);
            else setUsers(initialUsers);

            const loadedProspects = await databaseService.getProspects();
            if (loadedProspects) setProspects(loadedProspects);
            else setProspects(initialProspects);

            const loadedDeals = await databaseService.getDeals();
            if (loadedDeals) setDeals(loadedDeals);
            else setDeals(initialDeals);

            const loadedLists = await databaseService.getLists();
            if (loadedLists) setProspectLists(loadedLists);
            else setProspectLists(initialLists);

            const loadedWorkflows = await databaseService.getWorkflows();
            if (loadedWorkflows) setWorkflows(loadedWorkflows);
            else setWorkflows(initialWorkflows);

            const loadedProducts = await databaseService.getProducts();
            if (loadedProducts) setProducts(loadedProducts);
            else setProducts(initialProducts);

            const loadedCampaigns = await databaseService.getCampaigns();
            if (loadedCampaigns) setCampaigns(loadedCampaigns);

            const loadedCourses = await databaseService.getCourses();
            if (loadedCourses) setCourses(loadedCourses);
            else setCourses(initialCourses);

            const loadedModules = await databaseService.getTrainingModules();
            if (loadedModules) setTrainingModules(loadedModules);
            else setTrainingModules(initialTrainingModules);

            setApiKeys(safeJSONParse('apiKeys', {}));
            setCertificateSettings(safeJSONParse('certificateSettings', {
                proctorName: 'Director of Sales',
                organizationName: 'Sales Organization',
                issueDate: new Date().toISOString(),
                certificateId: 'CERT',
                customMessage: 'For outstanding performance.',
                includeSignature: true,
                logoUrl: null,
                logoPosition: 'top-center',
                logoSize: 'medium',
                signatureUrl: null
            }));

            const activeProvider = localStorage.getItem('activeAIProvider');
            if (activeProvider) setAiProvider(activeProvider as AIProvider);

        } catch (error) {
            console.error("Failed to load data:", error);
            addToast("Failed to load some data from database. Please check your connection.", "warning");
        }
    };

    const handleInstalled = () => {
        localStorage.setItem('xf_installed', 'true');
        setIsInstalled(true);
        loadData(); 
    };

    const handleLogin = (user: User) => {
        setCurrentUser(user);
    };

    const handleLogout = () => {
        setCurrentUser(null);
        setActiveView('Dashboard');
    };

    // --- Handlers ---
    const handleAddProspect = (newProspects: Prospect[]) => {
        setProspects(prev => [...prev, ...newProspects]);
        newProspects.forEach(p => databaseService.saveProspect(p));
    };

    const handleInviteUser = (name: string, email: string, role: UserRole) => {
        const newUser: User = {
            id: `user-${Date.now()}`,
            name, email, role,
            avatarColor: '#' + Math.floor(Math.random()*16777215).toString(16),
            initials: name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
        };
        setUsers(prev => [...prev, newUser]);
        databaseService.saveUser(newUser);
        return { success: true, message: 'User invited successfully.' };
    };

    const handleDeleteUser = (userId: string) => {
        if (window.confirm('Are you sure?')) {
            setUsers(prev => prev.filter(u => u.id !== userId));
            databaseService.deleteUser(userId);
        }
    };

    const handleUpdateTrainingProgress = (userId: string, resourceId: string) => {
        const userIndex = users.findIndex(u => u.id === userId);
        if (userIndex >= 0) {
            const updatedUser = { 
                ...users[userIndex], 
                trainingProgress: { ...users[userIndex].trainingProgress, [resourceId]: 'completed' } 
            };
            const finalUser = updatedUser as User;
            const newUsers = [...users];
            newUsers[userIndex] = finalUser;
            setUsers(newUsers);
            databaseService.saveUser(finalUser);
            if (currentUser && currentUser.id === userId) {
                setCurrentUser(finalUser);
            }
        }
    };

    const handleRequestUpdate = (changes: Partial<User>) => {
        if (!currentUser) return;

        // Immediate update for Admins/Super Admins
        if (currentUser.role === 'Super Admin' || currentUser.role === 'Admin') {
            const updatedUser = { ...currentUser, ...changes };
            
            setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
            setCurrentUser(updatedUser);
            databaseService.saveUser(updatedUser);
            return;
        }

        // For others, create a request
        const request: ProfileUpdateRequest = {
            id: `req-${Date.now()}`,
            userId: currentUser.id,
            requesterName: currentUser.name,
            currentValues: { ...currentUser },
            requestedChanges: changes,
            status: 'Pending',
            requestDate: new Date().toISOString()
        };
        setProfileRequests(prev => [...prev, request]);
        addToast("Profile update requested. Pending approval.", "info");
    };

    const handleApproveRequest = (requestId: string) => {
        const req = profileRequests.find(r => r.id === requestId);
        if (!req) return;
        
        const userIndex = users.findIndex(u => u.id === req.userId);
        if (userIndex >= 0) {
            const updatedUser = { ...users[userIndex], ...req.requestedChanges };
            const newUsers = [...users];
            newUsers[userIndex] = updatedUser;
            setUsers(newUsers);
            databaseService.saveUser(updatedUser);
            if (currentUser?.id === req.userId) setCurrentUser(updatedUser);
        }
        setProfileRequests(prev => prev.filter(r => r.id !== requestId));
        addToast('Request approved.', 'success');
    };

    const handleRejectRequest = (requestId: string) => {
        setProfileRequests(prev => prev.filter(r => r.id !== requestId));
        addToast('Request rejected.', 'info');
    };

    // --- Render ---

    if (isCheckingRegistry) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="text-center text-slate-100">
                    <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4 text-blue-500" />
                    <p className="text-lg">Connecting to Xandra Flow System...</p>
                </div>
            </div>
        );
    }

    if (!isInstalled) {
        return <Installer onInstalled={handleInstalled} />;
    }

    if (!currentUser) {
        if (isSignupMode) {
            return <Signup systemSettings={systemSettings} onSignupSuccess={() => { setIsSignupMode(false); addToast("Account created! Please log in.", "success"); }} onGoToLogin={() => setIsSignupMode(false)} />;
        }
        return <Login onLoginSuccess={handleLogin} onGoToSignup={() => setIsSignupMode(true)} systemSettings={systemSettings} />;
    }

    return (
        <PermissionContext.Provider value={{ user: currentUser, permissions: rolePermissions }}>
            <Layout 
                activeView={activeView} 
                setActiveView={setActiveView} 
                currentUser={currentUser} 
                onLogout={handleLogout}
                availableViews={Object.keys(rolePermissions[currentUser.role]).filter(v => rolePermissions[currentUser.role][v as View]?.view) as View[]}
                systemSettings={systemSettings}
            >
                {activeView === 'Dashboard' && <Dashboard prospects={prospects} deals={deals} />}
                {activeView === 'Email Inbox' && <EmailInbox signatures={emailSignatures} currentUser={currentUser} templates={templates} />}
                {activeView === 'Prospects' && <ProspectsView prospects={prospects} setProspects={setProspects} prospectLists={prospectLists} setProspectLists={setProspectLists} deals={deals} setDeals={setDeals} products={products} currentUser={currentUser} />}
                {activeView === 'Campaigns' && <Campaigns campaigns={campaigns} onSaveCampaign={(c) => { setCampaigns(p => { const idx = p.findIndex(x => x.id === c.id); if(idx >= 0) { const n = [...p]; n[idx] = c; return n; } return [...p, c]; }); databaseService.saveCampaign(c); }} onDeleteCampaign={(id) => { setCampaigns(p => p.filter(c => c.id !== id)); databaseService.deleteCampaign(id); }} prospects={prospects} setProspects={setProspects} prospectLists={prospectLists} connectedIntegrations={connectedIntegrations} users={users} currentUser={currentUser} templates={templates} setTemplates={setTemplates} />}
                {activeView === 'Workflows' && <WorkflowsView workflows={workflows} setWorkflows={setWorkflows} prospects={prospects} />}
                {activeView === 'Lead Generation' && <LeadGeneration onAddProspects={handleAddProspect} prospects={prospects} />}
                {activeView === 'Products' && <ProductsView products={products} setProducts={setProducts} />}
                {activeView === 'Analytics' && <Analytics prospects={prospects} deals={deals} />}
                {activeView === 'Team Performance' && <TeamPerformance users={users} deals={deals} prospects={prospects} currentUser={currentUser} />}
                {activeView === 'Live Call' && <LiveCall prospects={prospects} setProspects={setProspects} currentUser={currentUser} />}
                {activeView === 'Playbooks' && <Playbooks preselectedPlaybookId={preselectedPlaybookId} setPreselectedPlaybookId={setPreselectedPlaybookId} />}
                {activeView === 'Training Center' && <TrainingCenter onSelectPlaybook={(id) => { setPreselectedPlaybookId(id); setActiveView('Playbooks'); }} currentUser={currentUser} courses={courses} onSaveCourse={(c) => { const newC = { ...c, id: c.id || `course-${Date.now()}` } as Course; setCourses(p => { const idx = p.findIndex(x => x.id === newC.id); if(idx >= 0) { const n = [...p]; n[idx] = newC; return n; } return [...p, newC]; }); databaseService.saveCourse(newC); }} onDeleteCourse={(id) => { setCourses(p => p.filter(c => c.id !== id)); databaseService.deleteCourse(id); }} trainingModules={trainingModules} setTrainingModules={(newMods) => {
                    const updatedModules = typeof newMods === 'function' ? newMods(trainingModules) : newMods;
                    setTrainingModules(updatedModules);
                    updatedModules.forEach(m => databaseService.saveTrainingModule(m));
                }} onUpdateTrainingProgress={handleUpdateTrainingProgress} users={users} setUsers={setUsers} discussionThreads={discussionThreads} setDiscussionThreads={setDiscussionThreads} studyGroups={studyGroups} setStudyGroups={setStudyGroups} certificateSettings={certificateSettings} setCertificateSettings={setCertificateSettings} />}
                {activeView === 'AI Generator' && <AIGenerator />}
                {activeView === 'Integrations' && <Integrations connectedIntegrations={connectedIntegrations} onToggleIntegration={(name, isConnected) => { const next = new Set(connectedIntegrations); if(isConnected) next.add(name.toLowerCase()); else next.delete(name.toLowerCase()); setConnectedIntegrations(next); }} />}
                {activeView === 'Settings' && <Settings users={users} setUsers={setUsers} aiProvider={aiProvider} setAiProvider={setAiProvider} currentUser={currentUser} setCurrentUser={setCurrentUser} onInviteUser={handleInviteUser} onDeleteUser={handleDeleteUser} apiKeys={apiKeys} setApiKeys={setApiKeys} rolePermissions={rolePermissions} setRolePermissions={setRolePermissions} onLogout={handleLogout} certificateSettings={certificateSettings} setCertificateSettings={setCertificateSettings} isDbConnected={true} emailSignatures={emailSignatures} setEmailSignatures={setEmailSignatures} systemSettings={systemSettings} setSystemSettings={setSystemSettings} profileRequests={profileRequests} onRequestUpdate={handleRequestUpdate} onApproveRequest={handleApproveRequest} onRejectRequest={handleRejectRequest} />}
            </Layout>
        </PermissionContext.Provider>
    );
};

const App: React.FC = () => {
    return (
        <LayoutProvider>
            <ThemeProvider>
                <AppContent />
            </ThemeProvider>
        </LayoutProvider>
    );
};

export default App;