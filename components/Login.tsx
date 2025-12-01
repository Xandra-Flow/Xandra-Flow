
import React, { useState } from 'react';
import type { User, SystemSettings } from '../types';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Wand2, Loader2, AlertCircle, Lock, ArrowLeft, Send, Settings, Terminal } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import { databaseService } from '../services/databaseService';
import { useToasts } from '../contexts/ToastContext';

interface LoginProps {
  onLoginSuccess: (user: User) => void;
  onGoToSignup: () => void;
  systemSettings?: SystemSettings;
}

const Login: React.FC<LoginProps> = ({ onLoginSuccess, onGoToSignup, systemSettings }) => {
  const [view, setView] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const { addToast } = useToasts();

  const systemName = systemSettings?.systemName || 'Xandra Flow CRM';
  const logoUrl = systemSettings?.logoUrl;
  const mode = localStorage.getItem('xf_mode');
  const isLocalMode = mode === 'local';
  const isCustomMode = mode === 'custom_api';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (isLocalMode) {
        try {
            const storedUsers = localStorage.getItem('xandraflow_users');
            const users: (User & { password?: string })[] = storedUsers ? JSON.parse(storedUsers) : [];
            const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
            
            if (user && (user.password === password || !user.password)) {
                setTimeout(() => {
                    onLoginSuccess(user);
                    setLoading(false);
                }, 500);
            } else {
                setError('Invalid email or password.');
                setLoading(false);
            }
        } catch (e) {
            setError('Local user data is corrupted. Please reset connection.');
            setLoading(false);
        }
        return;
    }

    if (isCustomMode) {
        try {
            const user = await databaseService.login(email, password);
            if (user) {
                onLoginSuccess(user);
            } else {
                setError('Invalid email or password.');
            }
        } catch (err: any) {
            console.error("Login failed", err);
            setError(err.message || 'Connection error or invalid credentials.');
        } finally {
            setLoading(false);
        }
        return;
    }

    // Supabase Logic
    const supabase = getSupabaseClient();
    if (!supabase) {
        setError('Database connection missing.');
        setLoading(false);
        return;
    }

    try {
        const { data, error } = await (supabase.auth as any).signInWithPassword({
            email,
            password,
        });

        if (error) throw error;
        
        if (data.user) {
            const { data: profile } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', data.user.id)
                .single();
            
            if (profile) {
                const mappedUser: User = {
                    id: profile.id,
                    name: profile.name || 'Unknown',
                    email: profile.email || email,
                    role: profile.role || 'Member',
                    avatarColor: profile.avatar_color || '#3b82f6',
                    initials: profile.initials || 'U',
                    title: profile.title,
                    department: profile.department
                };
                onLoginSuccess(mappedUser);
            } else {
                throw new Error("User profile not found.");
            }
        }
    } catch (err: any) {
        setError(err.message || 'Invalid login credentials.');
    } finally {
        setLoading(false);
    }
  };

  const handleForgotPassword = (e: React.FormEvent) => {
      e.preventDefault();
      setLoading(true);
      setTimeout(() => {
          setRecoveryMessage(`If an account exists for ${email}, you will receive a recovery link shortly.`);
          setLoading(false);
      }, 1500);
  };

  const handleResetConnection = () => {
      if (confirm('This will wipe your connection settings and return you to the installer. Continue?')) {
          // Clear all new branded keys
          localStorage.removeItem('xf_installed');
          localStorage.removeItem('xf_mode');
          localStorage.removeItem('xf_api_url');
          localStorage.removeItem('xf_api_key');
          localStorage.removeItem('xandraflow_users');
          localStorage.removeItem('salespulse_users');
          // Force reload
          window.location.reload();
      }
  };

  const handleTestConnection = async () => {
      setLoading(true);
      try {
          const result = await databaseService.debugConnection();
          if (result.success) {
              addToast(result.message, 'success');
          } else {
              setError(`DB Error: ${result.message}`);
              addToast(`DB Error: ${result.message}`, 'error');
          }
      } catch (e: any) {
          setError(`Connection failed: ${e.message}`);
      } finally {
          setLoading(false);
      }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 flex items-center justify-center p-4">
      <Card className="max-w-md w-full shadow-2xl border-t-4 border-t-blue-600">
        <CardHeader className="text-center pb-2">
          {logoUrl ? (
             <img src={logoUrl} alt="Logo" className="mx-auto h-16 w-auto object-contain mb-2" />
          ) : (
             <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center mb-2 text-blue-600">
                 <Wand2 className="h-7 w-7" />
             </div>
          )}
          <CardTitle className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{systemName}</CardTitle>
          <p className="text-slate-500 dark:text-slate-400">{view === 'login' ? 'Sign in to your account' : 'Account Recovery'}</p>
        </CardHeader>
        <CardContent>
          {view === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md flex items-start gap-2 text-sm text-red-600 dark:text-red-300 break-words">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5"/> <div>{error}</div>
                    </div>
                )}
                <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Email</label>
                    <input 
                        type="email" 
                        required
                        className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        placeholder="name@company.com"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                    />
                </div>
                <div>
                    <div className="flex justify-between mb-1">
                        <label className="block text-xs font-bold uppercase text-slate-500">Password</label>
                        <button type="button" onClick={() => setView('forgot')} className="text-xs text-blue-600 hover:underline">Forgot Password?</button>
                    </div>
                    <input 
                        type="password" 
                        required
                        className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                        placeholder="••••••••"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full py-6 text-base shadow-lg shadow-blue-900/20" disabled={loading}>
                    {loading ? <Loader2 className="h-5 w-5 animate-spin"/> : <span className="flex items-center"><Lock className="h-4 w-4 mr-2"/> Sign In</span>}
                </Button>
              </form>
          ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                  {recoveryMessage ? (
                      <div className="p-4 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded-lg text-center">
                          {recoveryMessage}
                      </div>
                  ) : (
                      <>
                        <p className="text-sm text-slate-500 mb-4">Enter your email address and we'll send you a link to reset your password.</p>
                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Email</label>
                            <input 
                                type="email" 
                                required
                                className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                placeholder="name@company.com"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                            />
                        </div>
                        <Button type="submit" className="w-full py-6" disabled={loading}>
                            {loading ? <Loader2 className="h-5 w-5 animate-spin"/> : <span className="flex items-center"><Send className="h-4 w-4 mr-2"/> Send Reset Link</span>}
                        </Button>
                      </>
                  )}
                  <Button type="button" variant="ghost" className="w-full" onClick={() => { setView('login'); setRecoveryMessage(''); }}>
                      <ArrowLeft className="h-4 w-4 mr-2"/> Back to Login
                  </Button>
              </form>
          )}
        </CardContent>
        {view === 'login' && (
            <CardFooter className="flex-col gap-2 justify-center border-t dark:border-slate-800 pt-4 bg-slate-50 dark:bg-slate-900/50">
                {(!isLocalMode) && (
                    <p className="text-sm text-slate-500">
                        Don't have an account? <button onClick={onGoToSignup} className="text-blue-600 font-bold hover:underline">Sign up</button>
                    </p>
                )}
                <div className="flex gap-4 mt-2">
                    <button onClick={handleTestConnection} className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1" title="Check connection status">
                        <Terminal className="h-3 w-3"/> Test Connection
                    </button>
                    <button onClick={handleResetConnection} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1" title="Clear settings and return to installer">
                        <Settings className="h-3 w-3"/> Reset Connection
                    </button>
                </div>
            </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default Login;
