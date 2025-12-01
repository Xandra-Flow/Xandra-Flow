
import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { UserPlus, AlertTriangle, Loader2, ArrowLeft } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import type { SystemSettings } from '../types';

interface SignupProps {
    systemSettings: SystemSettings;
    onSignupSuccess: () => void;
    onGoToLogin: () => void;
}

const Signup: React.FC<SignupProps> = ({ systemSettings, onSignupSuccess, onGoToLogin }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const supabase = getSupabaseClient();
        if (!supabase) {
            setError('System configuration error. Please contact admin.');
            setLoading(false);
            return;
        }

        try {
            // 1. Sign up with Supabase Auth
            const { data: authData, error: authError } = await (supabase.auth as any).signUp({
                email,
                password,
            });

            if (authError) throw authError;
            if (!authData.user) throw new Error('No user returned');

            // 2. Create Profile
            const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
            const avatarColor = `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`;

            const { error: profileError } = await supabase.from('profiles').insert({
                id: authData.user.id,
                email,
                name,
                role: 'Member', // Default role
                initials,
                avatar_color: avatarColor
            });

            if (profileError) {
                console.error('Profile creation failed:', profileError);
                // Not throwing here to allow user to at least exist in Auth, admin can fix profile later
            }

            onSignupSuccess();
        } catch (err: any) {
            setError(err.message || 'Signup failed.');
        } finally {
            setLoading(false);
        }
    };

    if (!systemSettings.allowSignup) {
        return (
            <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-4">
                <Card className="max-w-md w-full">
                    <CardContent className="p-8 text-center">
                        <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle className="h-8 w-8" />
                        </div>
                        <h2 className="text-xl font-bold mb-2">Registration Closed</h2>
                        <p className="text-slate-500 mb-6">Public signup is currently disabled by the administrator. Please contact your manager to get an account.</p>
                        <Button onClick={onGoToLogin} variant="outline" className="w-full">
                            <ArrowLeft className="h-4 w-4 mr-2"/> Back to Login
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-4">
            <Card className="max-w-md w-full shadow-xl">
                <CardHeader className="text-center pb-2">
                    <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-full flex items-center justify-center mb-2">
                        <UserPlus className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-2xl">Create Account</CardTitle>
                    <p className="text-sm text-slate-500">Join {systemSettings.systemName}</p>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSignup} className="space-y-4">
                        {error && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-md border border-red-200">{error}</div>}
                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Full Name</label>
                            <input 
                                type="text" 
                                required
                                value={name}
                                onChange={e => setName(e.target.value)}
                                className="w-full p-3 border rounded-lg bg-white dark:bg-slate-800"
                                placeholder="John Doe"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Email</label>
                            <input 
                                type="email" 
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="w-full p-3 border rounded-lg bg-white dark:bg-slate-800"
                                placeholder="name@company.com"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Password</label>
                            <input 
                                type="password" 
                                required
                                minLength={6}
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                className="w-full p-3 border rounded-lg bg-white dark:bg-slate-800"
                                placeholder="••••••••"
                            />
                        </div>
                        <Button type="submit" className="w-full py-6" disabled={loading}>
                            {loading ? <Loader2 className="h-5 w-5 animate-spin"/> : 'Create Account'}
                        </Button>
                    </form>
                </CardContent>
                <CardFooter className="justify-center border-t dark:border-slate-800 pt-4">
                    <p className="text-sm text-slate-500">
                        Already have an account? <button onClick={onGoToLogin} className="text-blue-600 font-bold hover:underline">Log in</button>
                    </p>
                </CardFooter>
            </Card>
        </div>
    );
};

export default Signup;
