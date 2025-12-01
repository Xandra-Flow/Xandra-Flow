
import React, { useState } from 'react';
import { LayoutDashboard, Wand2, Inbox, Users, Rocket, GitFork, BookOpen, GraduationCap, LogOut, ChevronLeft, Menu, Settings as SettingsIcon, Zap, Phone, BarChart2, Package, Telescope, Sun, Moon, PieChart } from 'lucide-react';
import type { View, User, SystemSettings } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useLayout } from '../contexts/LayoutContext';
import { Button } from './ui/Button';

interface LayoutProps {
  activeView: View;
  setActiveView: (view: View) => void;
  currentUser: User;
  onLogout: () => void;
  children: React.ReactNode;
  availableViews: View[];
  systemSettings?: SystemSettings;
}

const navItems = [
  { view: 'Dashboard' as View, icon: LayoutDashboard, label: 'Dashboard' },
  { view: 'Email Inbox' as View, icon: Inbox, label: 'Email Inbox' },
  { view: 'Prospects' as View, icon: Users, label: 'Prospects' },
  { view: 'Campaigns' as View, icon: Rocket, label: 'Campaigns' },
  { view: 'Workflows' as View, icon: GitFork, label: 'Workflows' },
  { view: 'Lead Generation' as View, icon: Telescope, label: 'Lead Generation' },
  { view: 'Products' as View, icon: Package, label: 'Products' },
  { view: 'Analytics' as View, icon: BarChart2, label: 'Analytics' },
  { view: 'Team Performance' as View, icon: PieChart, label: 'Team Performance' },
  { view: 'Live Call' as View, icon: Phone, label: 'Live Call Practice' },
  { view: 'Playbooks' as View, icon: BookOpen, label: 'Playbooks' },
  { view: 'Training Center' as View, icon: GraduationCap, label: 'Training Center' },
  { view: 'AI Generator' as View, icon: Wand2, label: 'AI Generator' },
  { view: 'Integrations' as View, icon: Zap, label: 'Integrations' },
  { view: 'Settings' as View, icon: SettingsIcon, label: 'Settings' },
];

const UserMenu: React.FC<Pick<LayoutProps, 'currentUser' | 'onLogout'>> = ({ currentUser, onLogout }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    return (
        <div className="relative z-50">
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="flex items-center space-x-2 text-left focus:outline-none">
                <div style={{backgroundColor: currentUser.avatarColor}} className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm border border-white dark:border-slate-600 shadow-sm">
                    {currentUser.initials}
                </div>
                <div className="hidden md:block">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{currentUser.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{currentUser.title || currentUser.role}</p>
                </div>
            </button>
            {isMenuOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsMenuOpen(false)}></div>
                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-md shadow-lg py-1 ring-1 ring-black ring-opacity-5 z-50 animate-in fade-in zoom-in-95 duration-100">
                        <div className="px-4 py-2 border-b dark:border-slate-700 md:hidden">
                            <p className="text-sm font-medium text-slate-900 dark:text-white">{currentUser.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{currentUser.email}</p>
                        </div>
                        <a href="#" onClick={(e) => { e.preventDefault(); onLogout(); }} className="flex items-center px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-700 w-full">
                            <LogOut className="mr-2 h-4 w-4" />
                            Logout
                        </a>
                    </div>
                </>
            )}
        </div>
    );
};

const ThemeToggle: React.FC = () => {
    const { theme, setTheme } = useTheme();
    return (
        <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Toggle theme</span>
        </Button>
    );
};

const Navigation: React.FC<{
    activeView: View;
    setActiveView: (view: View) => void;
    availableViews: View[];
    isCollapsed: boolean;
    setIsCollapsed: (isCollapsed: boolean) => void;
    currentUser: User;
    onLogout: () => void;
    systemSettings?: SystemSettings;
}> = ({ activeView, setActiveView, availableViews, isCollapsed, setIsCollapsed, currentUser, onLogout, systemSettings }) => {
    const { sidebarPosition } = useLayout();
    const isVertical = sidebarPosition === 'left' || sidebarPosition === 'right';
    
    const navLinks = navItems.filter(item => availableViews.includes(item.view)).map(item => (
        <a
            key={item.label}
            href="#"
            onClick={(e) => { e.preventDefault(); setActiveView(item.view); }}
            className={`flex items-center text-sm font-medium rounded-md transition-colors flex-shrink-0 ${
                isVertical ? 'p-2' : 'px-3 py-2'
            } ${
                activeView === item.view 
                ? 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300' 
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            } ${isVertical && isCollapsed ? 'justify-center' : ''}`}
            title={isVertical && isCollapsed ? item.label : undefined}
        >
            <item.icon className={`h-5 w-5 ${isVertical && !isCollapsed ? 'mr-3' : ''} ${!isVertical ? 'mr-2' : ''}`} />
            {(!isVertical || !isCollapsed) && <span>{item.label}</span>}
        </a>
    ));

    const systemName = systemSettings?.systemName || 'Xandra Flow CRM';
    const logoUrl = systemSettings?.logoUrl;

    const Branding = () => (
        <div className={`flex items-center gap-3 ${isCollapsed && isVertical ? 'justify-center' : ''}`}>
            {logoUrl && <img src={logoUrl} alt="Logo" className="h-8 w-auto object-contain" />}
            {(!isCollapsed || !isVertical) && <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">{systemName}</h1>}
        </div>
    );

    if (isVertical) {
        return (
            <div className={`flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ${isCollapsed ? 'w-20' : 'w-64'}`}>
                <div className={`flex items-center p-4 h-16 border-b border-slate-200 dark:border-slate-800 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
                    <div className={`${isCollapsed ? 'hidden' : 'block'} min-w-0 overflow-hidden`}><Branding /></div>
                    <button onClick={() => setIsCollapsed(!isCollapsed)} className="p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex-shrink-0">
                        {isCollapsed ? <Menu className="h-6 w-6 text-slate-500"/> : <ChevronLeft className="h-6 w-6 text-slate-500" />}
                    </button>
                </div>
                <nav className="flex-1 px-2 py-4 space-y-2 overflow-y-auto">{navLinks}</nav>
            </div>
        );
    }

    // Horizontal Navigation (Top) or Bottom Bar
    const isBottom = sidebarPosition === 'bottom';
    const borderClass = isBottom ? 'border-t' : 'border-b';
    
    if (isBottom) {
        return (
            <footer className={`flex-shrink-0 bg-white dark:bg-slate-900 ${borderClass} border-slate-200 dark:border-slate-800 pb-safe`}>
                <div className="flex items-center justify-between h-16 px-4 gap-4 overflow-x-auto hide-scrollbar">
                     {navLinks}
                     <div className="border-l pl-4 flex items-center gap-2">
                        <ThemeToggle />
                        <UserMenu currentUser={currentUser} onLogout={onLogout} />
                     </div>
                </div>
            </footer>
        );
    }

    // Top Navigation
    return (
        <header className={`flex-shrink-0 bg-white dark:bg-slate-900 ${borderClass} border-slate-200 dark:border-slate-800`}>
            <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="flex-shrink-0"><Branding /></div>
                    <nav className="flex items-center gap-2 overflow-x-auto flex-nowrap hide-scrollbar py-2">
                        {navLinks}
                    </nav>
                </div>
                <div className="flex items-center gap-4 flex-shrink-0">
                    <ThemeToggle />
                    <UserMenu currentUser={currentUser} onLogout={onLogout} />
                </div>
            </div>
        </header>
    );
};


const Header: React.FC<Pick<LayoutProps, 'currentUser' | 'onLogout'>> = ({ currentUser, onLogout }) => {
    return (
        <header className="flex-shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-20 relative">
            <div className="flex items-center justify-end h-16 px-4 sm:px-6 lg:px-8">
                <div className="flex items-center gap-4">
                    <ThemeToggle />
                    <UserMenu currentUser={currentUser} onLogout={onLogout} />
                </div>
            </div>
        </header>
    );
};

const Layout: React.FC<LayoutProps> = (props) => {
    const { children, currentUser, onLogout, systemSettings } = props;
    const { sidebarPosition, isSidebarCollapsedDefault } = useLayout();
    const [isCollapsed, setIsCollapsed] = useState(isSidebarCollapsedDefault);

    const isVertical = sidebarPosition === 'left' || sidebarPosition === 'right';
    const isBottom = sidebarPosition === 'bottom';
    
    const navigation = <Navigation {...props} isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} systemSettings={systemSettings} />;
    
    const mainContent = (
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden relative">
            {/* Header only needed for Left/Right layouts to show Profile/Theme */}
            {isVertical && <Header currentUser={currentUser} onLogout={onLogout} />}
            <main className="flex-1 overflow-y-auto relative">
                {children}
            </main>
        </div>
    );
    
    const layoutClasses = {
        left: 'flex-row',
        right: 'flex-row-reverse',
        top: 'flex-col',
        bottom: 'flex-col', // Content first, Nav last handled below
    };

    return (
        <div className={`flex h-screen bg-gray-50 dark:bg-slate-900 ${layoutClasses[sidebarPosition]}`}>
             {isBottom ? (
                <>
                    {mainContent}
                    {navigation}
                </>
            ) : (
                <>
                    {navigation}
                    {mainContent}
                </>
            )}
        </div>
    );
};

export default Layout;
