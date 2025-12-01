
import React, { useState, useMemo } from 'react';
import { playbooks } from '../data/playbooks';
import type { Playbook } from '../types';
import { Card, CardHeader, CardTitle, CardContent } from './ui/Card';
import { BookOpen, Search } from 'lucide-react';

const Playbooks: React.FC<{preselectedPlaybookId: string | null; setPreselectedPlaybookId: (id: string | null) => void}> = ({preselectedPlaybookId, setPreselectedPlaybookId}) => {
    const [selectedPlaybook, setSelectedPlaybook] = useState<Playbook | null>(
        () => playbooks.find(p => p.id === preselectedPlaybookId) || playbooks[0]
    );
    const [searchTerm, setSearchTerm] = useState('');

    React.useEffect(() => {
        if(preselectedPlaybookId) {
            const playbook = playbooks.find(p => p.id === preselectedPlaybookId);
            if(playbook) setSelectedPlaybook(playbook);
            setPreselectedPlaybookId(null); // Reset after selection
        }
    }, [preselectedPlaybookId, setPreselectedPlaybookId]);

    const filteredPlaybooks = useMemo(() => {
        return playbooks.filter(p => 
            p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [searchTerm]);

    const categories = useMemo(() => {
        const cats = new Set(playbooks.map(p => p.category));
        return Array.from(cats);
    }, []);

    return (
        <div className="flex h-full">
            <aside className="w-1/3 max-w-sm border-r border-slate-200 dark:border-slate-700 p-4 overflow-y-auto">
                <h2 className="text-xl font-bold mb-4">Playbooks Library</h2>
                <div className="relative mb-4">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input 
                        type="text"
                        placeholder="Search playbooks..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800"
                    />
                </div>
                
                <div className="space-y-4">
                    {categories.map(category => {
                        const playbooksInCategory = filteredPlaybooks.filter(p => p.category === category);
                        if (playbooksInCategory.length === 0) return null;

                        return (
                            <div key={category}>
                                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-2">{category}</h3>
                                <ul className="space-y-1">
                                    {playbooksInCategory.map(playbook => (
                                        <li key={playbook.id}>
                                            <button 
                                                onClick={() => setSelectedPlaybook(playbook)}
                                                className={`w-full text-left p-2 rounded-md transition-colors text-sm ${
                                                    selectedPlaybook?.id === playbook.id 
                                                    ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300' 
                                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                                                }`}
                                            >
                                                {playbook.title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        );
                    })}
                </div>
            </aside>
            <main className="flex-1 p-8 overflow-y-auto">
                {selectedPlaybook ? (
                    <Card>
                        <CardHeader>
                            <span className="text-sm font-medium text-blue-600 dark:text-blue-400">{selectedPlaybook.category}</span>
                            <CardTitle className="text-3xl mt-1">{selectedPlaybook.title}</CardTitle>
                            <p className="text-slate-500 dark:text-slate-400">{selectedPlaybook.description}</p>
                        </CardHeader>
                        <CardContent>
                            <div 
                                className="prose dark:prose-invert max-w-none prose-headings:font-semibold prose-blockquote:border-l-blue-600 prose-blockquote:bg-slate-50 prose-blockquote:dark:bg-slate-800/50"
                                dangerouslySetInnerHTML={{ __html: selectedPlaybook.content }} 
                            />
                        </CardContent>
                    </Card>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                        <BookOpen className="h-16 w-16 text-slate-400 mb-4" />
                        <h2 className="text-xl font-semibold">Select a playbook</h2>
                        <p className="text-slate-500">Choose a playbook from the library to view its content.</p>
                    </div>
                )}
            </main>
        </div>
    );
};

export default Playbooks;
