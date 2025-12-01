import React, { useRef, useEffect } from 'react';
import { Button } from './Button';
import { Bold, Italic, Underline, Strikethrough, List, ListOrdered, Link as LinkIcon, Eraser } from 'lucide-react';

interface RichTextEditorProps {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
    className?: string;
    minHeight?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ value, onChange, placeholder, className, minHeight = "200px" }) => {
    const editorRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (editorRef.current && editorRef.current.innerHTML !== value) {
             // Only update if the new value is different to prevent cursor jumping
             // and only if we are not currently editing it (or it is empty/external update)
             if (document.activeElement !== editorRef.current) {
                 editorRef.current.innerHTML = value;
             }
        }
    }, [value]);

    const handleInput = () => {
        if (editorRef.current) {
            const html = editorRef.current.innerHTML;
            if (html !== value) {
                onChange(html);
            }
        }
    };

    const exec = (command: string, val?: string) => {
        document.execCommand(command, false, val);
        editorRef.current?.focus();
    };

    return (
        <div className={`flex flex-col border border-slate-300 dark:border-slate-600 rounded-md overflow-hidden bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all shadow-sm ${className || ''}`}>
            <div className="flex items-center gap-1 p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex-wrap sticky top-0 z-10">
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('bold')} title="Bold" className="h-8 w-8"><Bold className="h-4 w-4"/></Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('italic')} title="Italic" className="h-8 w-8"><Italic className="h-4 w-4"/></Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('underline')} title="Underline" className="h-8 w-8"><Underline className="h-4 w-4"/></Button>
                <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1"></div>
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('insertUnorderedList')} title="Bullet List" className="h-8 w-8"><List className="h-4 w-4"/></Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('insertOrderedList')} title="Numbered List" className="h-8 w-8"><ListOrdered className="h-4 w-4"/></Button>
                <div className="w-px h-5 bg-slate-300 dark:bg-slate-700 mx-1"></div>
                <Button type="button" variant="ghost" size="icon" onClick={() => { const url = prompt('Enter URL'); if (url) exec('createLink', url); }} title="Link" className="h-8 w-8"><LinkIcon className="h-4 w-4"/></Button>
                <Button type="button" variant="ghost" size="icon" onClick={() => exec('removeFormat')} title="Clear Format" className="h-8 w-8"><Eraser className="h-4 w-4"/></Button>
            </div>
            <div
                ref={editorRef}
                contentEditable
                onInput={handleInput}
                className="flex-1 p-4 outline-none prose prose-sm dark:prose-invert max-w-none overflow-y-auto bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                style={{ minHeight }}
                suppressContentEditableWarning
                data-placeholder={placeholder}
            />
        </div>
    );
};