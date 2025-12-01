
import React, { useState, useMemo, useEffect, useRef } from 'react';
import type { User, TrainingModule, TrainingResource, QuizContent, Course, CertificateSettings, DiscussionThread, StudyGroup, QuizQuestion, TrainingResourceType } from '../types';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { RichTextEditor } from './ui/RichTextEditor';
import { useToasts } from '../contexts/ToastContext';
import { usePermissions } from '../contexts/PermissionContext';
import { Search, ChevronRight, ChevronLeft, Video, FileText, HelpCircle, CheckCircle, Award, X, Clock, PlusCircle, Trash2, Layout, ArrowRight, Save, GripVertical, ExternalLink, Download, PlayCircle, GraduationCap, Plus, Image as ImageIcon, CheckCircle2, ArrowLeft, MonitorPlay, Settings, Layers, Share2, Upload, MessageSquare, Users, Trophy, FileAudio, FileBox, FileSpreadsheet, Archive, Linkedin, Twitter, Briefcase, MoreVertical, Edit, BookOpen, File, Check, Link, MinusCircle } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// --- UTILS ---
const getEmbedUrl = (url: any) => {
    if (!url || typeof url !== 'string') return '';
    const ytRegExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const ytMatch = url.match(ytRegExp);
    if (ytMatch && ytMatch[2].length === 11) {
        return `https://www.youtube.com/embed/${ytMatch[2]}?rel=0&modestbranding=1`;
    }
    return url;
};

const FileUploader: React.FC<{
    value: any;
    onChange: (val: string) => void;
    accept?: string;
    label?: string;
}> = ({ value, onChange, accept, label }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const safeValue = typeof value === 'string' ? value : '';

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                if (ev.target?.result) onChange(ev.target.result as string);
            };
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    return (
        <div>
            {label && <label className="block text-sm font-medium mb-1">{label}</label>}
            <div className="flex gap-2">
                <input
                    type="text"
                    value={safeValue}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder="Paste URL or upload..."
                    className="flex-1 p-2 text-sm border rounded-md bg-white dark:bg-slate-800"
                />
                <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-4 w-4 mr-2"/> Upload
                </Button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept={accept}
                    onChange={handleFileChange}
                />
            </div>
            {safeValue && (safeValue.startsWith('data:image') || safeValue.match(/\.(jpeg|jpg|gif|png)$/) !== null) && (
                <div className="mt-2 border rounded-md overflow-hidden max-w-xs">
                    <img src={safeValue} alt="Preview" className="w-full h-auto" />
                </div>
            )}
        </div>
    );
};

const QuizBuilder: React.FC<{ value: QuizContent; onChange: (val: QuizContent) => void }> = ({ value, onChange }) => {
    const questions = value.questions || [];

    const addQuestion = () => {
        onChange({
            questions: [...questions, { question: '', options: ['', ''], correctAnswers: [0], type: 'single' }]
        });
    };

    const updateQuestion = (index: number, field: keyof QuizQuestion, val: any) => {
        const newQuestions = [...questions];
        newQuestions[index] = { ...newQuestions[index], [field]: val };
        
        // Safety check: if switching to single, ensure only one correct answer is selected
        if (field === 'type' && val === 'single' && newQuestions[index].correctAnswers.length > 1) {
             newQuestions[index].correctAnswers = [newQuestions[index].correctAnswers[0]];
        }
        
        onChange({ ...value, questions: newQuestions });
    };

    const updateOption = (qIndex: number, oIndex: number, text: string) => {
        const newQuestions = [...questions];
        const newOptions = [...newQuestions[qIndex].options];
        newOptions[oIndex] = text;
        newQuestions[qIndex].options = newOptions;
        onChange({ ...value, questions: newQuestions });
    };

    const addOption = (qIndex: number) => {
        const newQuestions = [...questions];
        newQuestions[qIndex].options.push('');
        onChange({ ...value, questions: newQuestions });
    };

    const removeOption = (qIndex: number, oIndex: number) => {
        const newQuestions = [...questions];
        newQuestions[qIndex].options.splice(oIndex, 1);
        
        // Fix correct answers indices
        let newCorrectAnswers = newQuestions[qIndex].correctAnswers || [];
        newCorrectAnswers = newCorrectAnswers
            .filter(a => a !== oIndex) // Remove if the deleted option was correct
            .map(a => a > oIndex ? a - 1 : a); // Shift down if index was higher than deleted
        
        newQuestions[qIndex].correctAnswers = newCorrectAnswers;
        onChange({ ...value, questions: newQuestions });
    };

    const toggleCorrect = (qIndex: number, oIndex: number) => {
        const newQuestions = [...questions];
        const q = newQuestions[qIndex];
        if (q.type === 'single') {
            q.correctAnswers = [oIndex];
        } else {
            const current = q.correctAnswers || [];
            q.correctAnswers = current.includes(oIndex) 
                ? current.filter(i => i !== oIndex) 
                : [...current, oIndex];
        }
        onChange({ ...value, questions: newQuestions });
    };

    return (
        <div className="space-y-6">
            {questions.map((q, i) => (
                <div key={i} className="p-4 border rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div className="flex justify-between mb-2 items-center">
                        <label className="text-sm font-bold">Question {i + 1}</label>
                        <div className="flex items-center gap-2">
                            <select 
                                value={q.type}
                                onChange={(e) => updateQuestion(i, 'type', e.target.value)}
                                className="text-xs p-1.5 border rounded bg-white dark:bg-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
                            >
                                <option value="single">Single Choice</option>
                                <option value="multiple">Multiple Choice</option>
                            </select>
                            <Button size="sm" variant="ghost" onClick={() => {
                                const newQuestions = questions.filter((_, idx) => idx !== i);
                                onChange({ ...value, questions: newQuestions });
                            }} className="text-red-500 h-8 w-8 p-0"><Trash2 className="h-4 w-4"/></Button>
                        </div>
                    </div>
                    <input 
                        className="w-full p-2 border rounded mb-2 bg-white dark:bg-slate-800" 
                        placeholder="Enter question text..."
                        value={q.question}
                        onChange={e => updateQuestion(i, 'question', e.target.value)}
                    />
                    <div className="space-y-2 ml-4">
                        <label className="text-xs font-bold text-slate-400 uppercase">Options (Select correct answer)</label>
                        {q.options.map((opt, oi) => (
                            <div key={oi} className="flex items-center gap-2">
                                <input 
                                    type={q.type === 'single' ? 'radio' : 'checkbox'} 
                                    name={`q-${i}`}
                                    checked={q.correctAnswers?.includes(oi)}
                                    onChange={() => toggleCorrect(i, oi)}
                                    className="cursor-pointer"
                                    title="Mark as correct answer"
                                />
                                <input 
                                    className="flex-1 p-1 border rounded text-sm bg-white dark:bg-slate-800"
                                    value={opt}
                                    onChange={e => updateOption(i, oi, e.target.value)}
                                    placeholder={`Option ${oi + 1}`}
                                />
                                {q.options.length > 2 && (
                                    <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        className="h-6 w-6 p-0 text-slate-400 hover:text-red-500"
                                        onClick={() => removeOption(i, oi)}
                                    >
                                        <X className="h-3 w-3"/>
                                    </Button>
                                )}
                            </div>
                        ))}
                        <Button size="sm" variant="ghost" onClick={() => addOption(i)} className="text-blue-600 text-xs h-6 px-2">
                            <PlusCircle className="h-3 w-3 mr-1"/> Add Option
                        </Button>
                    </div>
                </div>
            ))}
            <Button onClick={addQuestion} variant="outline" className="w-full">+ Add Question</Button>
        </div>
    );
};

const ResourceEditorModal: React.FC<{
    resource: TrainingResource;
    onSave: (resource: TrainingResource) => void;
    onClose: () => void;
}> = ({ resource, onSave, onClose }) => {
    const [formState, setFormState] = useState<TrainingResource>({ ...resource });

    const handleSave = () => {
        onSave(formState);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
            <Card className="w-full max-w-3xl max-h-[90vh] flex flex-col">
                <CardHeader className="border-b pb-3">
                    <div className="flex justify-between items-center">
                        <CardTitle>Edit Resource</CardTitle>
                        <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5"/></Button>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-6 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">Type</label>
                            <select 
                                value={formState.type} 
                                onChange={e => setFormState({ ...formState, type: e.target.value as TrainingResourceType })}
                                className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                            >
                                <option value="article">Article</option>
                                <option value="video">Video</option>
                                <option value="quiz">Quiz</option>
                                <option value="pdf">PDF</option>
                                <option value="image">Image</option>
                                <option value="audio">Audio</option>
                                <option value="presentation">Presentation</option>
                                <option value="excel">Excel</option>
                                <option value="word">Word</option>
                                <option value="link">Link</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Duration (optional)</label>
                            <input 
                                value={formState.duration || ''} 
                                onChange={e => setFormState({ ...formState, duration: e.target.value })}
                                className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                                placeholder="e.g. 5 min"
                            />
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium mb-1">Title</label>
                        <input 
                            value={formState.title} 
                            onChange={e => setFormState({ ...formState, title: e.target.value })}
                            className="w-full p-2 border rounded bg-white dark:bg-slate-800"
                            placeholder="Resource Title"
                        />
                    </div>

                    <div className="border-t pt-4 mt-2">
                        <label className="block text-sm font-medium mb-2">Content</label>
                        {formState.type === 'article' ? (
                            <RichTextEditor 
                                value={typeof formState.content === 'string' ? formState.content : ''} 
                                onChange={val => setFormState({ ...formState, content: val })}
                                placeholder="Write article content here..."
                                minHeight="300px"
                            />
                        ) : formState.type === 'quiz' ? (
                            <QuizBuilder 
                                value={typeof formState.content === 'object' ? formState.content : { questions: [] }}
                                onChange={val => setFormState({ ...formState, content: val })}
                            />
                        ) : (
                            <FileUploader 
                                label={formState.type === 'video' ? 'Video URL' : formState.type === 'link' ? 'External Link URL' : 'File URL / Upload'}
                                value={typeof formState.content === 'string' ? formState.content : ''}
                                onChange={val => setFormState({ ...formState, content: val })}
                            />
                        )}
                    </div>
                </CardContent>
                <CardFooter className="border-t pt-3 justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Save Resource</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

// --- QUIZ PLAYER COMPONENT ---
const QuizPlayer: React.FC<{ content: any; onPass: () => void }> = ({ content, onPass }) => {
    const [answers, setAnswers] = useState<Record<number, number[]>>({});
    const [submitted, setSubmitted] = useState(false);
    const [score, setScore] = useState(0);
    const questions: any[] = content.questions || [];

    const toggleAnswer = (qIndex: number, optIndex: number, type: 'single' | 'multiple') => {
        if (submitted) return;
        setAnswers(prev => {
            if (type === 'single') return { ...prev, [qIndex]: [optIndex] };
            const current = prev[qIndex] || [];
            const newAns = current.includes(optIndex) 
                ? current.filter(i => i !== optIndex)
                : [...current, optIndex];
            return { ...prev, [qIndex]: newAns }; 
        });
    };

    const handleSubmit = () => {
        let correctCount = 0;
        questions.forEach((q, i) => {
            const userAns = answers[i] || [];
            const correctAns = q.correctAnswers || [];
            // Basic array equality check
            if (userAns.length === correctAns.length && userAns.every((val: number) => correctAns.includes(val))) {
                correctCount++;
            }
        });
        setScore(correctCount);
        setSubmitted(true);
        if (correctCount / questions.length >= 0.7) { // 70% pass rate
            onPass();
        }
    };

    const reset = () => {
        setAnswers({});
        setSubmitted(false);
        setScore(0);
    };

    if (!questions.length) return <div className="p-8 text-center text-slate-500">No questions defined for this quiz.</div>;

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-100 dark:border-blue-800 mb-6">
                <h3 className="font-bold text-blue-800 dark:text-blue-200 flex items-center gap-2">
                    <HelpCircle className="h-5 w-5"/> Quiz Instructions
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                    Answer all questions below. You need 70% or higher to pass this module.
                </p>
            </div>

            {questions.map((q, i) => {
                const userAns = answers[i] || [];
                const correctAns = q.correctAnswers || [];
                const isCorrect = submitted && (userAns.length === correctAns.length && userAns.every((val: number) => correctAns.includes(val)));
                
                return (
                    <div key={i} className={`p-6 rounded-xl border shadow-sm transition-all ${submitted ? (isCorrect ? 'border-green-200 bg-green-50 dark:bg-green-900/10' : 'border-red-200 bg-red-50 dark:bg-red-900/10') : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'}`}>
                        <div className="flex gap-3">
                            <span className="font-bold text-slate-400 text-lg">{i + 1}.</span>
                            <div className="flex-1">
                                <p className="font-semibold text-lg mb-4 text-slate-900 dark:text-slate-100">{q.question}</p>
                                <div className="space-y-3">
                                    {q.options.map((opt: string, oi: number) => {
                                        const isSelected = (answers[i] || []).includes(oi);
                                        return (
                                            <div 
                                                key={oi} 
                                                onClick={() => toggleAnswer(i, oi, q.type || 'single')}
                                                className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center gap-3 hover:shadow-md ${
                                                    isSelected 
                                                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 shadow-sm' 
                                                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                                                }`}
                                            >
                                                <div className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-400'}`}>
                                                    {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                                                </div>
                                                <span>{opt}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                                {submitted && !isCorrect && (
                                    <div className="mt-4 p-3 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 text-sm rounded-md">
                                        <strong>Correct Answer:</strong> {q.correctAnswers.map((ai: number) => q.options[ai]).join(', ')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
            
            {!submitted ? (
                <Button onClick={handleSubmit} size="lg" className="w-full py-6 text-lg shadow-xl shadow-blue-500/20">Submit Answers</Button>
            ) : (
                <div className="text-center space-y-6 py-8 bg-slate-50 dark:bg-slate-800 rounded-xl border dark:border-slate-700">
                    <div>
                        <p className="text-sm text-slate-500 uppercase tracking-wider font-bold">Your Score</p>
                        <div className="text-5xl font-black mt-2 mb-1">{Math.round((score / questions.length) * 100)}%</div>
                        <p className="text-slate-500">{score} out of {questions.length} correct</p>
                    </div>
                    <div className="flex justify-center gap-4">
                        <Button variant="secondary" onClick={reset}>Retake Quiz</Button>
                        {score / questions.length >= 0.7 ? (
                            <Button onClick={onPass} className="bg-green-600 hover:bg-green-700 text-white px-8">Complete & Continue <ArrowRight className="ml-2 h-4 w-4"/></Button>
                        ) : (
                            <p className="text-red-500 font-medium flex items-center"><X className="h-4 w-4 mr-2"/> You need 70% to pass.</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// --- RESOURCE RENDERER ---
const ResourceRenderer: React.FC<{ resource: TrainingResource; onComplete: () => void }> = ({ resource, onComplete }) => {
    const { type, content, title } = resource;
    const safeContent = typeof content === 'string' ? content : '';

    switch (type) {
        case 'video':
            return (
                <div className="space-y-6">
                    <div className="aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-slate-900/10">
                        <iframe 
                            src={getEmbedUrl(safeContent)} 
                            className="w-full h-full" 
                            allowFullScreen 
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        />
                    </div>
                    <div className="flex justify-end">
                        <Button onClick={onComplete} className="bg-blue-600 text-white">Mark as Watched <Check className="ml-2 h-4 w-4"/></Button>
                    </div>
                </div>
            );
        case 'article':
            return (
                <div className="space-y-8">
                    <div className="prose dark:prose-invert max-w-none bg-white dark:bg-slate-900 p-8 rounded-xl border dark:border-slate-700 shadow-sm">
                        <div dangerouslySetInnerHTML={{ __html: safeContent }} />
                    </div>
                    <div className="flex justify-end">
                        <Button onClick={onComplete} variant="secondary">I've Read This <Check className="ml-2 h-4 w-4"/></Button>
                    </div>
                </div>
            );
        case 'quiz':
            return <QuizPlayer content={typeof content === 'object' ? content : { questions: [] }} onPass={onComplete} />;
        case 'pdf':
            return (
                <div className="flex flex-col h-full min-h-[600px]">
                    <iframe src={safeContent} className="w-full flex-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm bg-white" title="PDF Viewer" />
                    <div className="flex justify-between items-center mt-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border dark:border-slate-700">
                        <a href={safeContent} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-2"><ExternalLink className="h-4 w-4"/> Open in New Tab</a>
                        <Button onClick={onComplete}>Mark as Read</Button>
                    </div>
                </div>
            );
        case 'image':
            return (
                <div className="space-y-4">
                    <div className="rounded-xl overflow-hidden border dark:border-slate-700 shadow-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center min-h-[400px]">
                        <img src={safeContent} alt={title} className="max-w-full max-h-[70vh] object-contain" />
                    </div>
                    <div className="flex justify-end">
                        <Button onClick={onComplete}>Continue</Button>
                    </div>
                </div>
            );
        case 'audio':
            return (
                <div className="p-8 bg-slate-50 dark:bg-slate-800 rounded-xl border dark:border-slate-700 flex flex-col items-center justify-center space-y-6 min-h-[300px]">
                    <div className="w-24 h-24 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center text-blue-600 dark:text-blue-300 animate-pulse">
                        <FileAudio className="h-10 w-10" />
                    </div>
                    <div className="text-center">
                        <h3 className="text-xl font-bold mb-1">{title}</h3>
                        <p className="text-slate-500">Audio Lesson</p>
                    </div>
                    <audio controls src={safeContent} className="w-full max-w-md" onEnded={onComplete} />
                    <Button variant="ghost" size="sm" onClick={onComplete} className="mt-4">Skip / Mark Complete</Button>
                </div>
            );
        case 'presentation':
        case 'word':
        case 'excel':
        case 'archive':
        case 'link':
            const icons: Record<string, React.ElementType> = {
                presentation: Layout, word: FileText, excel: FileSpreadsheet, archive: Archive, link: Link
            };
            const Icon = icons[type] || File;
            return (
                <div className="flex items-center justify-center min-h-[400px]">
                    <Card className="w-full max-w-md text-center p-8 shadow-xl">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Icon className="h-8 w-8 text-slate-600 dark:text-slate-300" />
                        </div>
                        <h3 className="text-xl font-bold mb-2">{title}</h3>
                        <p className="text-slate-500 mb-8">This resource is an external file or link.</p>
                        <div className="space-y-3">
                            <a href={safeContent} target="_blank" rel="noopener noreferrer" className="block w-full">
                                <Button className="w-full" size="lg">
                                    {type === 'link' ? <><ExternalLink className="h-4 w-4 mr-2"/> Open Link</> : <><Download className="h-4 w-4 mr-2"/> Download / View</>}
                                </Button>
                            </a>
                            <Button variant="ghost" onClick={onComplete} className="w-full text-slate-400 hover:text-slate-600">Mark as Completed</Button>
                        </div>
                    </Card>
                </div>
            );
        default:
            return <div className="text-center p-10">Unsupported resource type. <Button onClick={onComplete}>Skip</Button></div>;
    }
};

// --- CERTIFICATE MODAL ---
const CertificateModal: React.FC<{
    course: Course;
    user: User;
    settings: CertificateSettings;
    onClose: () => void;
}> = ({ course, user, settings, onClose }) => {
    const certRef = useRef<HTMLDivElement>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    const handleDownload = async () => {
        if (!certRef.current) return;
        setIsGenerating(true);
        try {
            const canvas = await html2canvas(certRef.current, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });
            const imgData = canvas.toDataURL('image/jpeg', 0.8);
            const pdf = new jsPDF({
                orientation: 'landscape',
                unit: 'px',
                format: [canvas.width, canvas.height]
            });
            pdf.addImage(imgData, 'JPEG', 0, 0, canvas.width, canvas.height);
            pdf.save(`${course.title.replace(/\s+/g, '_')}_Certificate.pdf`);
        } catch (e) {
            console.error("Certificate generation failed", e);
        } finally {
            setIsGenerating(false);
        }
    };

    const getLogoStyle = () => {
        const baseStyle: React.CSSProperties = {
            position: 'absolute',
            maxHeight: '80px',
            maxWidth: '150px',
            objectFit: 'contain',
            zIndex: 20,
        };

        switch(settings.logoPosition) {
            case 'top-left': return { ...baseStyle, top: '40px', left: '40px' };
            case 'top-right': return { ...baseStyle, top: '40px', right: '40px' };
            case 'bottom-left': return { ...baseStyle, bottom: '40px', left: '40px' };
            case 'bottom-right': return { ...baseStyle, bottom: '40px', right: '40px' };
            case 'bottom-center': return { ...baseStyle, bottom: '40px', left: '50%', transform: 'translateX(-50%)' };
            case 'top-center': default: return { ...baseStyle, top: '40px', left: '50%', transform: 'translateX(-50%)' };
        }
    };

    return (
        <div className="fixed inset-0 bg-black/90 z-[100] flex flex-col items-center justify-center p-4 sm:p-8 overflow-auto">
            {/* Fixed Close Button */}
            <Button 
                variant="secondary" 
                size="icon" 
                onClick={onClose} 
                className="fixed top-4 right-4 z-50 rounded-full h-12 w-12 shadow-xl bg-white text-black hover:bg-slate-200"
            >
                <X className="h-6 w-6"/>
            </Button>

            <div className="relative flex flex-col items-center gap-6 max-h-full overflow-auto p-4 rounded-xl w-full max-w-5xl">
                <div className="overflow-auto flex justify-center w-full">
                    <div 
                        ref={certRef}
                        className="w-[800px] h-[600px] bg-white text-slate-900 relative flex flex-col items-center justify-center p-16 shadow-2xl border-8 border-double border-slate-200 shrink-0 scale-90 sm:scale-100 origin-top"
                        style={{ fontFamily: settings.fontTheme === 'serif' ? 'Georgia, serif' : 'ui-sans-serif, system-ui, sans-serif' }}
                    >
                        {/* Decorative Elements */}
                        <div className="absolute top-0 left-0 w-full h-full border-[20px] border-slate-100 pointer-events-none"></div>
                        <div className="absolute top-4 left-4 w-24 h-24 border-t-4 border-l-4 border-yellow-500/30"></div>
                        <div className="absolute bottom-4 right-4 w-24 h-24 border-b-4 border-r-4 border-yellow-500/30"></div>
                        
                        {/* Logo */}
                        {settings.logoUrl && (
                            <img src={settings.logoUrl} alt="Logo" style={getLogoStyle()} />
                        )}

                        <div className="z-10 text-center space-y-6 max-w-2xl">
                            <div className="mb-8">
                                <Award className="h-20 w-20 text-yellow-500 mx-auto mb-4" />
                                <h1 className="text-5xl font-bold tracking-tight text-slate-900 uppercase">Certificate</h1>
                                <p className="text-xl text-slate-500 mt-2 tracking-widest uppercase">of Completion</p>
                            </div>

                            <div className="space-y-2">
                                <p className="text-lg text-slate-500 italic">This is to certify that</p>
                                <h2 className="text-4xl font-bold text-blue-900 border-b-2 border-slate-200 pb-4 inline-block min-w-[400px]">{user.name}</h2>
                            </div>

                            <div className="space-y-2">
                                <p className="text-lg text-slate-500 italic">Has successfully completed the course</p>
                                <h3 className="text-2xl font-bold text-slate-800">{course.title}</h3>
                            </div>

                            <p className="text-slate-600 max-w-lg mx-auto text-sm italic mt-4">"{settings.customMessage}"</p>

                            <div className="flex justify-between items-end w-full mt-12 px-12">
                                <div className="text-center">
                                    <p className="text-lg font-bold text-slate-900 border-t border-slate-400 pt-2 px-8">{new Date().toLocaleDateString()}</p>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider mt-1">Date</p>
                                </div>
                                <div className="text-center">
                                    <div className="h-12 flex items-end justify-center">
                                        {settings.includeSignature && settings.signatureUrl ? (
                                            <img src={settings.signatureUrl} alt="Signature" className="max-h-16 object-contain -mb-4" />
                                        ) : (
                                            <span className="font-script text-3xl text-blue-900">{settings.proctorName}</span>
                                        )}
                                    </div>
                                    <p className="text-lg font-bold text-slate-900 border-t border-slate-400 pt-2 px-8">{settings.proctorName}</p>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider mt-1">Director of Training</p>
                                </div>
                            </div>
                            
                            <div className="absolute bottom-4 text-[10px] text-slate-300">ID: {settings.certificateId}-{user.id.slice(-4)}</div>
                        </div>
                    </div>
                </div>
                <div className="flex justify-center gap-4">
                    <Button onClick={handleDownload} disabled={isGenerating} className="w-48 bg-white text-black hover:bg-slate-200 border-0">
                        {isGenerating ? 'Generating...' : <><Download className="h-4 w-4 mr-2"/> Download PDF</>}
                    </Button>
                </div>
            </div>
        </div>
    );
};

const CoursePlayer: React.FC<{
    course: Course;
    modules: TrainingModule[];
    onBack: () => void;
    onCompleteResource: (resourceId: string) => void;
    onViewCertificate: () => void;
    progress: Record<string, string>;
}> = ({ course, modules, onBack, onCompleteResource, onViewCertificate, progress }) => {
    const [activeModuleId, setActiveModuleId] = useState<string>(modules[0]?.id);
    const [activeResourceId, setActiveResourceId] = useState<string | null>(modules[0]?.resources[0]?.id || null);
    const [isCourseCompleted, setIsCourseCompleted] = useState(false);

    const activeModule = modules.find(m => m.id === activeModuleId);
    const activeResource = activeModule?.resources.find(r => r.id === activeResourceId);

    const handleResourceComplete = () => {
        if (!activeModule || !activeResource) return;
        onCompleteResource(activeResource.id);
        
        // Auto-advance logic
        const resIndex = activeModule.resources.findIndex(r => r.id === activeResourceId);
        if (resIndex < activeModule.resources.length - 1) {
            setActiveResourceId(activeModule.resources[resIndex + 1].id);
        } else {
            const modIndex = modules.findIndex(m => m.id === activeModuleId);
            if (modIndex < modules.length - 1) {
                const nextMod = modules[modIndex + 1];
                setActiveModuleId(nextMod.id);
                setActiveResourceId(nextMod.resources[0]?.id || null);
            } else {
                // Course Completed
                setIsCourseCompleted(true);
            }
        }
    };

    const ResourceIcon = ({ type }: { type: string }) => {
        const map: Record<string, React.ElementType> = {
            video: Video, quiz: HelpCircle, pdf: FileText, image: ImageIcon, 
            audio: FileAudio, article: BookOpen, presentation: Layout, 
            excel: FileSpreadsheet, archive: Archive, link: ExternalLink
        };
        const Icon = map[type] || FileText;
        return <Icon className="h-4 w-4" />;
    };

    if (isCourseCompleted) {
        return (
            <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)] bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-8 animate-in fade-in">
                <div className="w-24 h-24 bg-yellow-100 rounded-full flex items-center justify-center mb-6">
                    <Trophy className="h-12 w-12 text-yellow-600" />
                </div>
                <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Course Completed!</h2>
                <p className="text-slate-500 dark:text-slate-400 text-center max-w-md mb-8">
                    Congratulations! You have successfully finished <strong>{course.title}</strong>.
                </p>
                <div className="flex gap-4">
                    <Button variant="secondary" onClick={onBack} size="lg">
                        <ArrowLeft className="h-4 w-4 mr-2" /> Back to Library
                    </Button>
                    <Button onClick={onViewCertificate} size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-0">
                        <Award className="h-4 w-4 mr-2" /> View Certificate
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-[calc(100vh-140px)] bg-white dark:bg-slate-900 rounded-xl overflow-hidden border dark:border-slate-700 shadow-2xl animate-in fade-in">
            {/* Sidebar */}
            <div className="w-80 border-r dark:border-slate-700 flex flex-col bg-slate-50 dark:bg-slate-950">
                <div className="p-4 border-b dark:border-slate-700">
                    <Button variant="ghost" size="sm" onClick={onBack} className="mb-2 -ml-2 text-slate-500"><ArrowLeft className="h-4 w-4 mr-2"/> Back</Button>
                    <h3 className="font-bold text-lg leading-tight">{course.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{modules.reduce((acc, m) => acc + m.resources.length, 0)} resources</p>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-4">
                    {modules.map((module, idx) => (
                        <div key={module.id}>
                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-2 mb-2 mt-2 flex items-center gap-2">
                                <span className="w-5 h-5 bg-slate-200 dark:bg-slate-800 rounded flex items-center justify-center text-[10px]">{idx + 1}</span> 
                                {module.title}
                            </h4>
                            <div className="space-y-1">
                                {module.resources.map(res => {
                                    const isCompleted = progress[res.id] === 'completed';
                                    const isActive = activeResourceId === res.id;
                                    return (
                                        <button
                                            key={res.id}
                                            onClick={() => { setActiveModuleId(module.id); setActiveResourceId(res.id); }}
                                            className={`w-full flex items-center gap-3 p-2 rounded-md text-sm text-left transition-colors ${isActive ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 shadow-sm' : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                                        >
                                            <div className={`shrink-0 ${isCompleted ? 'text-green-500' : 'text-slate-400'}`}>
                                                {isCompleted ? <CheckCircle2 className="h-4 w-4"/> : <ResourceIcon type={res.type}/>}
                                            </div>
                                            <span className="truncate flex-1">{res.title}</span>
                                            {isActive && <div className="w-1.5 h-1.5 rounded-full bg-blue-500"/>}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
                {activeResource ? (
                    <>
                        <div className="p-6 border-b dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm z-10 flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-bold">{activeResource.title}</h2>
                                <div className="flex items-center gap-2 mt-1">
                                    <Badge variant="secondary" className="capitalize">{activeResource.type}</Badge>
                                    {activeResource.duration && <span className="text-xs text-slate-500 flex items-center"><Clock className="h-3 w-3 mr-1"/> {activeResource.duration}</span>}
                                </div>
                            </div>
                            <Button onClick={handleResourceComplete} className="hidden sm:flex">
                                {activeResource.type === 'quiz' ? 'Skip Quiz (Dev)' : 'Next Lesson'} <ChevronRight className="ml-2 h-4 w-4"/>
                            </Button>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-8 bg-slate-50/50 dark:bg-slate-950/50">
                            <div className="max-w-5xl mx-auto bg-white dark:bg-slate-900 rounded-xl shadow-sm border dark:border-slate-700 overflow-hidden min-h-[60vh]">
                                <ResourceRenderer resource={activeResource} onComplete={handleResourceComplete} />
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-slate-400">
                        <div className="text-center">
                            <BookOpen className="h-16 w-16 mx-auto mb-4 opacity-20"/>
                            <p className="text-lg">Select a resource from the sidebar to start learning.</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const ManagerStudio: React.FC<{
    courses: Course[];
    onSaveCourse: (course: Partial<Course>) => void;
    onDeleteCourse: (id: string) => void;
    trainingModules: TrainingModule[];
    setTrainingModules: React.Dispatch<React.SetStateAction<TrainingModule[]>>;
}> = ({ courses, onSaveCourse, onDeleteCourse, trainingModules, setTrainingModules }) => {
    const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
    const [newCourseTitle, setNewCourseTitle] = useState('');
    const [editingResource, setEditingResource] = useState<{ moduleId: string, resource: TrainingResource } | null>(null);
    
    const activeCourse = useMemo(() => courses.find(c => c.id === editingCourseId), [courses, editingCourseId]);
    const courseModules = useMemo(() => trainingModules.filter(m => m.courseId === editingCourseId).sort((a,b) => (a.order || 0) - (b.order || 0)), [trainingModules, editingCourseId]);

    const handleCreateCourse = () => {
        if (!newCourseTitle.trim()) return;
        onSaveCourse({
            title: newCourseTitle,
            category: 'General',
            description: 'New course description...',
            thumbnailUrl: ''
        });
        setNewCourseTitle('');
    };

    const handleUpdateCourse = (field: keyof Course, value: any) => {
        if (!activeCourse) return;
        onSaveCourse({ ...activeCourse, [field]: value });
    };

    const handleAddModule = () => {
        if (!activeCourse) return;
        const newModule: TrainingModule = {
            id: `mod-${Date.now()}`,
            title: 'New Module',
            description: '',
            courseId: activeCourse.id,
            resources: [],
            order: courseModules.length + 1,
            version: 1,
            lastUpdatedAt: new Date().toISOString()
        };
        setTrainingModules(prev => [...prev, newModule]);
    };

    const handleUpdateModule = (moduleId: string, updates: Partial<TrainingModule>) => {
        setTrainingModules(prev => prev.map(m => m.id === moduleId ? { ...m, ...updates } : m));
    };

    const handleDeleteModule = (moduleId: string) => {
        if (!window.confirm("Delete this module?")) return;
        setTrainingModules(prev => prev.filter(m => m.id !== moduleId));
    };

    const handleAddResource = (moduleId: string, type: TrainingResourceType) => {
        const newResource: TrainingResource = {
            id: `res-${Date.now()}`,
            type,
            title: `New ${type}`,
            content: type === 'quiz' ? { questions: [] } : '',
            duration: '5 min'
        };
        setTrainingModules(prev => prev.map(m => 
            m.id === moduleId ? { ...m, resources: [...m.resources, newResource] } : m
        ));
        // Automatically open editor for new resource
        setEditingResource({ moduleId, resource: newResource });
    };

    const handleSaveResource = (updatedResource: TrainingResource) => {
        if (!editingResource) return;
        setTrainingModules(prev => prev.map(m => 
            m.id === editingResource.moduleId 
                ? { ...m, resources: m.resources.map(r => r.id === updatedResource.id ? updatedResource : r) } 
                : m
        ));
        setEditingResource(null);
    };

    const handleDeleteResource = (moduleId: string, resourceId: string) => {
        if (!window.confirm("Delete this resource?")) return;
        setTrainingModules(prev => prev.map(m => 
            m.id === moduleId ? { ...m, resources: m.resources.filter(r => r.id !== resourceId) } : m
        ));
    };

    if (editingCourseId && activeCourse) {
        return (
            <div className="space-y-6 animate-in fade-in">
                {editingResource && (
                    <ResourceEditorModal 
                        resource={editingResource.resource}
                        onSave={handleSaveResource}
                        onClose={() => setEditingResource(null)}
                    />
                )}

                <div className="flex items-center justify-between">
                    <Button variant="ghost" onClick={() => setEditingCourseId(null)}><ArrowLeft className="h-4 w-4 mr-2"/> Back to Courses</Button>
                    <Button variant="destructive" onClick={() => { if(window.confirm("Delete course?")) { onDeleteCourse(activeCourse.id); setEditingCourseId(null); } }}><Trash2 className="h-4 w-4 mr-2"/> Delete Course</Button>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Course Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Title</label>
                                <input value={activeCourse.title} onChange={e => handleUpdateCourse('title', e.target.value)} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Category</label>
                                <input value={activeCourse.category || ''} onChange={e => handleUpdateCourse('category', e.target.value)} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Description</label>
                            <textarea value={activeCourse.description} onChange={e => handleUpdateCourse('description', e.target.value)} rows={3} className="w-full p-2 border rounded bg-white dark:bg-slate-800"/>
                        </div>
                        <FileUploader 
                            label="Thumbnail Image"
                            value={activeCourse.thumbnailUrl}
                            onChange={(val) => handleUpdateCourse('thumbnailUrl', val)}
                        />
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold">Modules & Content</h3>
                        <Button onClick={handleAddModule}><PlusCircle className="h-4 w-4 mr-2"/> Add Module</Button>
                    </div>
                    
                    {courseModules.map((module, index) => (
                        <Card key={module.id} className="border-l-4 border-l-blue-500">
                            <CardContent className="p-4 space-y-4">
                                <div className="flex items-start gap-4">
                                    <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded text-slate-500 font-bold">{index + 1}</div>
                                    <div className="flex-1 space-y-2">
                                        <input 
                                            value={module.title} 
                                            onChange={e => handleUpdateModule(module.id, { title: e.target.value })}
                                            className="text-lg font-bold bg-transparent border-none focus:ring-0 p-0 w-full"
                                            placeholder="Module Title"
                                        />
                                        <input 
                                            value={module.description} 
                                            onChange={e => handleUpdateModule(module.id, { description: e.target.value })}
                                            className="text-sm text-slate-500 bg-transparent border-none focus:ring-0 p-0 w-full"
                                            placeholder="Module Description"
                                        />
                                    </div>
                                    <Button variant="ghost" size="icon" onClick={() => handleDeleteModule(module.id)} className="text-slate-400 hover:text-red-500"><Trash2 className="h-4 w-4"/></Button>
                                </div>

                                <div className="pl-10 space-y-2">
                                    {module.resources.map(resource => (
                                        <div key={resource.id} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-200 dark:border-slate-700 group">
                                            <GripVertical className="h-4 w-4 text-slate-400 cursor-move"/>
                                            <div className="p-2 bg-white dark:bg-slate-700 rounded border border-slate-200 dark:border-slate-600 text-xs font-bold uppercase w-24 text-center truncate">
                                                {resource.type}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-sm truncate">{resource.title}</p>
                                                <p className="text-xs text-slate-500">{resource.duration || 'No duration'}</p>
                                            </div>
                                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Button size="sm" variant="secondary" onClick={() => setEditingResource({ moduleId: module.id, resource })}>
                                                    <Edit className="h-3 w-3 mr-1"/> Edit
                                                </Button>
                                                <Button size="icon" variant="ghost" onClick={() => handleDeleteResource(module.id, resource.id)} className="text-red-400 hover:text-red-600 h-8 w-8">
                                                    <Trash2 className="h-4 w-4"/>
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                    <div className="flex gap-2 mt-4 pt-2 border-t dark:border-slate-700 flex-wrap">
                                        <span className="text-xs font-bold text-slate-400 uppercase py-2 mr-2">Add Resource:</span>
                                        <Button size="sm" variant="outline" onClick={() => handleAddResource(module.id, 'article')}><Plus className="h-3 w-3 mr-1"/> Article</Button>
                                        <Button size="sm" variant="outline" onClick={() => handleAddResource(module.id, 'video')}><Plus className="h-3 w-3 mr-1"/> Video</Button>
                                        <Button size="sm" variant="outline" onClick={() => handleAddResource(module.id, 'quiz')}><Plus className="h-3 w-3 mr-1"/> Quiz</Button>
                                        <Button size="sm" variant="outline" onClick={() => handleAddResource(module.id, 'pdf')}><Plus className="h-3 w-3 mr-1"/> PDF</Button>
                                        <Button size="sm" variant="outline" onClick={() => handleAddResource(module.id, 'link')}><Plus className="h-3 w-3 mr-1"/> Link</Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold">Manager Studio</h2>
                <div className="flex gap-2">
                    <input 
                        value={newCourseTitle}
                        onChange={e => setNewCourseTitle(e.target.value)}
                        placeholder="New Course Title..."
                        className="p-2 border rounded-md bg-white dark:bg-slate-800"
                    />
                    <Button onClick={handleCreateCourse}><PlusCircle className="h-4 w-4 mr-2"/> Create Course</Button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map(course => (
                    <Card key={course.id} className="group hover:shadow-md transition-all relative">
                        <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                            <Button size="icon" variant="secondary" onClick={() => setEditingCourseId(course.id)}><Edit className="h-4 w-4"/></Button>
                        </div>
                        <div className="h-40 bg-slate-100 dark:bg-slate-800 relative">
                            {course.thumbnailUrl ? (
                                <img src={course.thumbnailUrl} className="w-full h-full object-cover" alt="thumbnail"/>
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-300"><ImageIcon className="h-12 w-12"/></div>
                            )}
                            <Badge className="absolute bottom-2 left-2">{course.category}</Badge>
                        </div>
                        <CardContent className="p-4">
                            <h3 className="font-bold text-lg mb-1">{course.title}</h3>
                            <p className="text-sm text-slate-500 line-clamp-2">{course.description}</p>
                            <div className="mt-4 flex justify-between items-center text-xs text-slate-400">
                                <span>{trainingModules.filter(m => m.courseId === course.id).length} Modules</span>
                                <span>{new Date().toLocaleDateString()}</span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
};

const Community: React.FC<{
    discussions: DiscussionThread[];
    groups: StudyGroup[];
    currentUser: User;
}> = ({ discussions, groups, currentUser }) => {
    const [activeTab, setActiveTab] = useState<'board' | 'groups'>('board');

    return (
        <div className="space-y-6">
            <div className="flex gap-2 border-b dark:border-slate-700 pb-1">
                <button onClick={() => setActiveTab('board')} className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === 'board' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-500 dark:bg-slate-800 dark:text-blue-300' : 'text-slate-500 hover:text-slate-700'}`}>Discussion Board</button>
                <button onClick={() => setActiveTab('groups')} className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === 'groups' ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-500 dark:bg-slate-800 dark:text-blue-300' : 'text-slate-500 hover:text-slate-700'}`}>Study Groups</button>
            </div>

            {activeTab === 'board' && (
                <div className="grid gap-4">
                    <div className="flex justify-between items-center">
                        <h3 className="text-lg font-semibold">Recent Discussions</h3>
                        <Button size="sm"><PlusCircle className="h-4 w-4 mr-2"/> New Thread</Button>
                    </div>
                    {discussions.length > 0 ? discussions.map(thread => (
                        <Card key={thread.id} className="hover:shadow-md transition-shadow cursor-pointer">
                            <CardContent className="p-4">
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="font-bold text-slate-900 dark:text-slate-100">{thread.title}</h4>
                                    {thread.isNew && <Badge variant="success">New</Badge>}
                                </div>
                                <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mb-3">{thread.content}</p>
                                <div className="flex items-center justify-between text-xs text-slate-500">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-slate-700 dark:text-slate-300">{thread.authorId}</span>
                                        <span>• {thread.timestamp}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <MessageSquare className="h-3 w-3"/> {thread.replies.length} replies
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )) : (
                        <div className="text-center py-12 bg-slate-50 dark:bg-slate-900 rounded-lg border-dashed border-2 border-slate-200 dark:border-slate-700">
                            <MessageSquare className="h-10 w-10 text-slate-300 mx-auto mb-3"/>
                            <p className="text-slate-500">No discussions yet. Start a conversation!</p>
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'groups' && (
                <div className="grid gap-4">
                    <div className="flex justify-between items-center">
                        <h3 className="text-lg font-semibold">My Study Groups</h3>
                        <Button size="sm"><Users className="h-4 w-4 mr-2"/> Find Group</Button>
                    </div>
                    {groups.length > 0 ? groups.map(group => (
                        <Card key={group.id}>
                            <CardContent className="p-4 flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-bold">{group.name}</h4>
                                        {group.isNew && <Badge variant="purple">New Activity</Badge>}
                                    </div>
                                    <p className="text-sm text-slate-500">{group.description}</p>
                                    <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
                                        <Users className="h-3 w-3"/> {group.memberIds.length} members
                                    </div>
                                </div>
                                <Button variant="secondary" size="sm">Open Chat</Button>
                            </CardContent>
                        </Card>
                    )) : (
                        <div className="text-center py-12 bg-slate-50 dark:bg-slate-900 rounded-lg border-dashed border-2 border-slate-200 dark:border-slate-700">
                            <Users className="h-10 w-10 text-slate-300 mx-auto mb-3"/>
                            <p className="text-slate-500">You haven't joined any study groups yet.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const LearningProfile: React.FC<{
    user: User;
    completedCourses: Course[];
    onViewCertificate: (course: Course) => void;
}> = ({ user, completedCourses, onViewCertificate }) => {
    const stats = [
        { label: 'Courses Completed', value: completedCourses.length, icon: CheckCircle, color: 'text-green-500' },
        { label: 'Training Hours', value: '12.5', icon: Clock, color: 'text-blue-500' },
        { label: 'Avg. Quiz Score', value: '92%', icon: Trophy, color: 'text-yellow-500' },
    ];

    const handleAddToLinkedIn = (course: Course) => {
        const certUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(course.title)}&organizationName=${encodeURIComponent('Xandra Flow Academy')}&issueYear=${new Date().getFullYear()}&issueMonth=${new Date().getMonth() + 1}`;
        window.open(certUrl, '_blank');
    };

    const handleSharePost = (course: Course) => {
        const text = `I just completed the ${course.title} course at Xandra Flow Academy! 🚀`;
        const url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center gap-6 p-6 bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl text-white shadow-lg">
                <div style={{ backgroundColor: user.avatarColor }} className="w-24 h-24 rounded-full flex items-center justify-center text-3xl font-bold border-4 border-white/20 shadow-inner">
                    {user.initials}
                </div>
                <div>
                    <h2 className="text-3xl font-bold">{user.name}</h2>
                    <p className="text-slate-300 flex items-center gap-2 mt-1"><Briefcase className="h-4 w-4"/> {user.title || user.role} • {user.department || 'General'}</p>
                    <div className="flex gap-2 mt-4">
                        <Badge className="bg-white/20 hover:bg-white/30 text-white border-0">Level 3 Scholar</Badge>
                        <Badge className="bg-yellow-500/20 text-yellow-300 border-yellow-500/50">Top 10%</Badge>
                    </div>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {stats.map(stat => (
                    <Card key={stat.label}>
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className={`p-3 rounded-full bg-slate-100 dark:bg-slate-800 ${stat.color}`}>
                                <stat.icon className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500">{stat.label}</p>
                                <p className="text-2xl font-bold">{stat.value}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Certificate History */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Award className="h-5 w-5 text-yellow-500"/> Certificate History</CardTitle>
                </CardHeader>
                <CardContent>
                    {completedCourses.length > 0 ? (
                        <div className="divide-y dark:divide-slate-700">
                            {completedCourses.map(course => (
                                <div key={course.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h4 className="font-bold text-lg">{course.title}</h4>
                                        <p className="text-sm text-slate-500">Completed on {new Date().toLocaleDateString()}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button size="sm" variant="outline" onClick={() => onViewCertificate(course)}>
                                            <Download className="h-4 w-4 mr-2"/> Certificate
                                        </Button>
                                        <Button size="sm" className="bg-[#0a66c2] hover:bg-[#004182] text-white border-0" onClick={() => handleAddToLinkedIn(course)}>
                                            <Linkedin className="h-4 w-4 mr-2"/> Add to Profile
                                        </Button>
                                        <Button size="sm" variant="secondary" onClick={() => handleSharePost(course)}>
                                            <Share2 className="h-4 w-4 mr-2"/> Share Post
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-slate-500">
                            <p>No certificates earned yet. Complete a course to earn your first certificate!</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};

export const TrainingCenter: React.FC<{
    onSelectPlaybook: (id: string) => void;
    currentUser: User;
    courses: Course[];
    onSaveCourse: (course: Partial<Course>) => void;
    onDeleteCourse: (id: string) => void;
    trainingModules: TrainingModule[];
    setTrainingModules: React.Dispatch<React.SetStateAction<TrainingModule[]>>;
    onUpdateTrainingProgress: (userId: string, resourceId: string) => void;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    discussionThreads: DiscussionThread[];
    setDiscussionThreads: React.Dispatch<React.SetStateAction<DiscussionThread[]>>;
    studyGroups: StudyGroup[];
    setStudyGroups: React.Dispatch<React.SetStateAction<StudyGroup[]>>;
    certificateSettings: CertificateSettings;
    setCertificateSettings: (settings: CertificateSettings) => void;
}> = (props) => {
    const { currentUser, courses, trainingModules, setTrainingModules, onUpdateTrainingProgress, discussionThreads, studyGroups, certificateSettings, onSaveCourse, onDeleteCourse } = props;
    const [activeTab, setActiveTab] = useState<'home' | 'library' | 'community' | 'profile' | 'studio'>('home');
    const [activeCertificateCourse, setActiveCertificateCourse] = useState<Course | null>(null);
    const [viewingCourse, setViewingCourse] = useState<Course | null>(null);
    const { edit: canEdit } = usePermissions('Training Center');

    const completedCourses = useMemo(() => {
        if (!currentUser.trainingProgress) return [];
        const completedResourceIds = Object.keys(currentUser.trainingProgress);
        const completedCourseIds = new Set<string>();
        
        trainingModules.forEach(mod => {
            const hasCompletedResource = mod.resources.some(r => completedResourceIds.includes(r.id));
            if (hasCompletedResource && mod.courseId) {
                completedCourseIds.add(mod.courseId);
            }
        });

        return courses.filter(c => completedCourseIds.has(c.id));
    }, [courses, trainingModules, currentUser.trainingProgress]);

    const handleStartLearning = (course: Course) => {
        setViewingCourse(course);
        setActiveTab('library'); // Or keep current tab but overlay
    };

    const AcademyHome = () => (
        <div className="space-y-8 animate-in fade-in">
            {/* Hero */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 text-white p-8 md:p-12 shadow-2xl">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-900/90 to-purple-900/80 z-0"></div>
                <div className="relative z-10 max-w-2xl">
                    <Badge className="mb-4 bg-blue-500/20 text-blue-200 border-0 backdrop-blur-sm">Xandra Flow Academy</Badge>
                    <h1 className="text-4xl md:text-5xl font-extrabold mb-4 leading-tight">Elevate Your Sales Game</h1>
                    <p className="text-lg text-slate-200 mb-8">Master the art of modern sales with AI-driven insights, interactive modules, and expert-led courses.</p>
                    <div className="flex gap-4">
                        <Button size="lg" className="bg-white text-blue-900 hover:bg-slate-100 border-0" onClick={() => setActiveTab('library')}>Browse Courses</Button>
                        <Button size="lg" variant="outline" className="text-white border-white hover:bg-white/10" onClick={() => setActiveTab('community')}>Join Community</Button>
                    </div>
                </div>
            </div>

            {/* Featured Courses */}
            <div>
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold">Featured Courses</h2>
                    <Button variant="link" onClick={() => setActiveTab('library')}>View All <ArrowRight className="ml-2 h-4 w-4"/></Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {courses.slice(0, 3).map(course => (
                        <Card key={course.id} className="group hover:shadow-xl transition-all cursor-pointer overflow-hidden border-0 ring-1 ring-slate-200 dark:ring-slate-700" onClick={() => handleStartLearning(course)}>
                            <div className="h-40 bg-slate-200 relative overflow-hidden">
                                <img src={course.thumbnailUrl || `https://source.unsplash.com/random/800x600?office,${course.id}`} alt={course.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                <Badge className="absolute bottom-3 left-3 bg-blue-600 text-white border-0">{course.category}</Badge>
                            </div>
                            <CardContent className="p-5">
                                <h3 className="text-lg font-bold mb-2 group-hover:text-blue-600 transition-colors">{course.title}</h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-4">{course.description}</p>
                                <div className="flex items-center justify-between text-xs text-slate-400">
                                    <span className="flex items-center"><MonitorPlay className="h-3 w-3 mr-1"/> {trainingModules.filter(m => m.courseId === course.id).length} Modules</span>
                                    <span className="flex items-center"><Clock className="h-3 w-3 mr-1"/> 4h 30m</span>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </div>
    );

    if (viewingCourse) {
        return (
            <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen">
                {activeCertificateCourse && (
                    <CertificateModal 
                        course={activeCertificateCourse} 
                        user={currentUser} 
                        settings={certificateSettings} 
                        onClose={() => setActiveCertificateCourse(null)} 
                    />
                )}
                <CoursePlayer 
                    course={viewingCourse}
                    modules={trainingModules.filter(m => m.courseId === viewingCourse.id).sort((a, b) => (a.order || 0) - (b.order || 0))}
                    onBack={() => setViewingCourse(null)}
                    onCompleteResource={(resId) => onUpdateTrainingProgress(currentUser.id, resId)}
                    onViewCertificate={() => setActiveCertificateCourse(viewingCourse)}
                    progress={currentUser.trainingProgress || {}}
                />
            </div>
        );
    }

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen">
            {activeCertificateCourse && (
                <CertificateModal 
                    course={activeCertificateCourse} 
                    user={currentUser} 
                    settings={certificateSettings} 
                    onClose={() => setActiveCertificateCourse(null)} 
                />
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-700 pb-1 mb-6 relative z-10 overflow-x-auto">
                <button onClick={() => setActiveTab('home')} className={`pb-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'home' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Academy Home</button>
                <button onClick={() => setActiveTab('library')} className={`pb-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'library' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Course Library</button>
                <button onClick={() => setActiveTab('community')} className={`pb-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'community' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Community</button>
                <button onClick={() => setActiveTab('profile')} className={`pb-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'profile' ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>My Profile</button>
                {canEdit && (
                    <button onClick={() => setActiveTab('studio')} className={`pb-3 px-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'studio' ? 'border-purple-500 text-purple-600 dark:text-purple-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Manager Studio</button>
                )}
            </div>

            {activeTab === 'home' && <AcademyHome />}
            
            {activeTab === 'profile' && (
                <div className="animate-in fade-in">
                    <LearningProfile 
                        user={currentUser} 
                        completedCourses={completedCourses}
                        onViewCertificate={setActiveCertificateCourse}
                    />
                </div>
            )}

            {activeTab === 'community' && (
                <div className="animate-in fade-in">
                    <Community discussions={discussionThreads} groups={studyGroups} currentUser={currentUser} />
                </div>
            )}

            {activeTab === 'library' && (
                <div className="animate-in fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {courses.map(course => (
                            <Card key={course.id}>
                                <div className="h-40 bg-slate-100 dark:bg-slate-800 relative">
                                    {course.thumbnailUrl ? (
                                        <img src={course.thumbnailUrl} className="w-full h-full object-cover" alt="thumbnail"/>
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-300"><ImageIcon className="h-12 w-12"/></div>
                                    )}
                                    <Badge className="absolute bottom-2 left-2">{course.category}</Badge>
                                </div>
                                <CardContent className="p-5">
                                    <h3 className="text-xl font-bold mb-2">{course.title}</h3>
                                    <p className="text-slate-500 mb-4 line-clamp-2">{course.description}</p>
                                    <Button className="w-full" onClick={() => handleStartLearning(course)}>Start Learning</Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'studio' && canEdit && (
                <ManagerStudio 
                    courses={courses}
                    onSaveCourse={onSaveCourse}
                    onDeleteCourse={onDeleteCourse}
                    trainingModules={trainingModules}
                    setTrainingModules={setTrainingModules}
                />
            )}
        </div>
    );
};
