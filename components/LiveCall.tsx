
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Prospect, User, ContactHistoryItem } from '../types';
import { Card, CardHeader, CardTitle, CardContent } from './ui/Card';
import { Phone, Mic, MicOff, Square, Loader2, Bot, User as UserIcon, BrainCircuit, FileText } from 'lucide-react';
import { useToasts } from '../contexts/ToastContext';
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenAIBlob } from "@google/genai";
import { encode, decode, decodeAudioData } from '../utils/audioUtils';

const LiveCall: React.FC<{
    prospects: Prospect[];
    setProspects: React.Dispatch<React.SetStateAction<Prospect[]>>;
    currentUser: User;
}> = ({ prospects, setProspects, currentUser }) => {
    const { addToast } = useToasts();
    const [selectedProspect, setSelectedProspect] = useState<Prospect | null>(prospects[0] || null);
    const [callState, setCallState] = useState<'idle' | 'requesting' | 'active' | 'processing' | 'summary'>('idle');
    const [transcript, setTranscript] = useState<{ speaker: 'user' | 'ai', text: string }[]>([]);
    const [summary, setSummary] = useState<{ summary: string; actionItems: string[] } | null>(null);

    const sessionRef = useRef<any>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const nextStartTimeRef = useRef(0);

    const getApiKey = () => {
        // 1. Check for injected env var (rare in client-side builds unless specifically configured)
        let key = process.env.API_KEY;
        
        // 2. Check Local Storage (User-configured setting for web hosts)
        if (!key || key === 'undefined' || key === '') {
            const storedKeys = localStorage.getItem('apiKeys');
            if (storedKeys) {
                try {
                    const parsed = JSON.parse(storedKeys);
                    key = parsed.gemini;
                } catch (e) {
                    console.error("Error parsing API keys from storage", e);
                }
            }
        }
        return key;
    };

    const startCall = async () => {
        if (!selectedProspect) {
            addToast('Please select a prospect to practice with.', 'error');
            return;
        }

        const apiKey = getApiKey();
        if (!apiKey) {
            addToast('Gemini API Key is missing. Please add it in Settings > AI Provider.', 'error');
            return;
        }

        setCallState('requesting');
        setTranscript([]);
        setSummary(null);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            const ai = new GoogleGenAI({ apiKey });

            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            audioContextRef.current = new AudioContext({ sampleRate: 16000 });
            outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
            
            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                    systemInstruction: `You are ${selectedProspect.name}, the ${selectedProspect.title} at ${selectedProspect.company}. Act as this persona. I am a salesperson from Xandra Flow CRM trying to sell you a sales engagement platform. Be professional, ask relevant questions, and raise common objections related to price, implementation, and value proposition.`
                },
                callbacks: {
                    onopen: () => {
                        console.log('Live session opened.');
                        setCallState('active');
                        const source = audioContextRef.current!.createMediaStreamSource(stream);
                        const processor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
                        processor.onaudioprocess = (e) => {
                            const inputData = e.inputBuffer.getChannelData(0);
                            const int16 = new Int16Array(inputData.map(x => x * 32767));
                            const pcmBlob: GenAIBlob = {
                                data: encode(new Uint8Array(int16.buffer)),
                                mimeType: 'audio/pcm;rate=16000',
                            };
                            sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                        };
                        source.connect(processor);
                        processor.connect(audioContextRef.current!.destination);
                        processorRef.current = processor;
                    },
                    onmessage: async (message: LiveServerMessage) => {
                       if (message.serverContent?.inputTranscription) {
                            setTranscript(prev => [...prev, { speaker: 'user', text: message.serverContent.inputTranscription.text }]);
                        }
                        if (message.serverContent?.outputTranscription) {
                            setTranscript(prev => [...prev, { speaker: 'ai', text: message.serverContent.outputTranscription.text }]);
                        }

                        const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (audioData && outputAudioContextRef.current) {
                            const outputCtx = outputAudioContextRef.current;
                            const decoded = decode(audioData);
                            const audioBuffer = await decodeAudioData(decoded, outputCtx, 24000, 1);
                            
                            const source = outputCtx.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputCtx.destination);
                            
                            const currentTime = outputCtx.currentTime;
                            const startTime = Math.max(currentTime, nextStartTimeRef.current);
                            source.start(startTime);
                            nextStartTimeRef.current = startTime + audioBuffer.duration;
                        }
                    },
                    onclose: () => console.log('Live session closed.'),
                    onerror: (e) => {
                        console.error('Live session error:', e);
                        addToast('An error occurred during the call.', 'error');
                        stopCall();
                    }
                }
            });

            sessionRef.current = await sessionPromise;

        } catch (err) {
            console.error('Failed to start call:', err);
            addToast('Could not access microphone. Please check permissions.', 'error');
            setCallState('idle');
        }
    };

    const stopCall = useCallback(async () => {
        setCallState('processing');
        
        mediaStreamRef.current?.getTracks().forEach(track => track.stop());
        processorRef.current?.disconnect();
        audioContextRef.current?.close();
        
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        
        // This is a placeholder for a true summarization call
        // In a real scenario, you'd send the full transcript to `summarizeCallTranscript`
        setTimeout(() => {
             const mockSummary = {
                summary: "The user introduced Xandra Flow CRM. The prospect (" + selectedProspect?.name + ") raised concerns about the implementation timeline and requested a follow-up email with detailed pricing.",
                actionItems: [ "Send follow-up email with pricing tiers.", "Schedule a technical demo with the engineering team.", "Add prospect to Q3 marketing sequence."]
            };
            setSummary(mockSummary);
            setCallState('summary');
        }, 2000);

    }, [selectedProspect]);

    const saveAndFinish = () => {
       if(!selectedProspect || !summary) return;
       const newHistoryItem: ContactHistoryItem = {
           date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
           type: 'Live Call Practice',
           outcome: 'Completed practice call.',
           aiInsight: 'AI-generated summary and action items from practice session.',
           summary: summary.summary,
           transcript: transcript.map(t => `${t.speaker.toUpperCase()}: ${t.text}`).join('\n')
       };
       setProspects(prev => prev.map(p => p.id === selectedProspect.id ? { ...p, contactHistory: [newHistoryItem, ...(p.contactHistory || [])] } : p));
       addToast("Practice call saved to prospect's history!", "success");
       setCallState('idle');
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100 mb-6">Live Call Practice</h1>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Setup & Control */}
                <div className="lg:col-span-1">
                    <Card>
                        <CardHeader><CardTitle>Practice Session Setup</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <label className="text-sm font-medium">Practice with Prospect</label>
                                <select 
                                    value={selectedProspect?.id || ''}
                                    onChange={(e) => setSelectedProspect(prospects.find(p => p.id === e.target.value) || null)}
                                    className="w-full mt-1 p-2 border rounded-md bg-white dark:bg-slate-700"
                                    disabled={callState !== 'idle'}
                                >
                                    {prospects.map(p => <option key={p.id} value={p.id}>{p.name} - {p.company}</option>)}
                                </select>
                            </div>
                            {callState === 'idle' && (
                                <button onClick={startCall} className="w-full bg-green-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-green-700 flex items-center justify-center">
                                    <Phone className="h-5 w-5 mr-2" /> Start Practice Call
                                </button>
                            )}
                             {callState === 'requesting' && (
                                <button disabled className="w-full bg-yellow-500 text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center">
                                    <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Requesting Access...
                                </button>
                            )}
                            {callState === 'active' && (
                                <button onClick={stopCall} className="w-full bg-red-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-red-700 flex items-center justify-center">
                                    <Square className="h-5 w-5 mr-2" /> End Call
                                </button>
                            )}
                            {(callState === 'processing' || callState === 'summary') && (
                                 <button disabled className="w-full bg-slate-400 text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center">
                                    <Phone className="h-5 w-5 mr-2" /> Call Ended
                                </button>
                            )}
                        </CardContent>
                    </Card>
                </div>
                 {/* Transcript & Summary */}
                <div className="lg:col-span-2">
                    <Card className="min-h-[500px]">
                         <CardHeader>
                            <CardTitle>
                                {callState === 'summary' ? 'Call Summary & Analysis' : 'Live Transcript'}
                            </CardTitle>
                        </CardHeader>
                         <CardContent>
                            {callState === 'active' && (
                                <div className="space-y-4 h-[400px] overflow-y-auto pr-4">
                                    {transcript.map((t, i) => (
                                        <div key={i} className={`flex items-start gap-3 ${t.speaker === 'user' ? 'justify-end' : ''}`}>
                                            {t.speaker === 'ai' && <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center"><Bot className="h-5 w-5 text-white" /></div>}
                                            <div className={`p-3 rounded-lg max-w-md ${t.speaker === 'ai' ? 'bg-slate-100 dark:bg-slate-700' : 'bg-blue-100 dark:bg-blue-900/50'}`}>
                                                <p className="text-sm">{t.text}</p>
                                            </div>
                                            {t.speaker === 'user' && <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-500 flex items-center justify-center"><UserIcon className="h-5 w-5 text-white" /></div>}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {callState === 'processing' && (
                                <div className="text-center py-16">
                                    <Loader2 className="h-12 w-12 mx-auto animate-spin text-blue-600" />
                                    <p className="mt-4 font-semibold">Analyzing call, please wait...</p>
                                </div>
                            )}
                            {callState === 'summary' && summary && (
                                <div className="space-y-6">
                                    <div>
                                        <h3 className="font-semibold flex items-center mb-2"><BrainCircuit className="h-5 w-5 mr-2 text-purple-500"/>AI Summary</h3>
                                        <p className="text-sm p-4 bg-slate-50 dark:bg-slate-800/50 rounded-md">{summary.summary}</p>
                                    </div>
                                     <div>
                                        <h3 className="font-semibold flex items-center mb-2"><FileText className="h-5 w-5 mr-2 text-green-500"/>Action Items</h3>
                                        <ul className="list-disc pl-5 space-y-2 text-sm">
                                            {summary.actionItems.map((item, i) => <li key={i}>{item}</li>)}
                                        </ul>
                                    </div>
                                    <button onClick={saveAndFinish} className="w-full bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700">Save & Finish</button>
                                </div>
                            )}
                             {callState === 'idle' && (
                                <div className="text-center py-16 text-slate-500">
                                    <p>Your practice call transcript will appear here.</p>
                                </div>
                            )}
                         </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default LiveCall;
