
import { getSupabaseClient } from '../lib/supabase';
import type { Prospect, Course, TrainingModule, User, Deal, ProspectList, Workflow, Product, SystemSettings, Campaign, Email, EmailServerConfig } from '../types';

type DbMode = 'SUPABASE' | 'LOCAL' | 'CUSTOM_API';
let currentMode: DbMode = 'SUPABASE';
let apiUrl: string | null = null;
let apiKey: string | null = null;

// Local Storage Keys - Updated to XandraFlow
const STORAGE_KEYS = {
    USERS: 'xandraflow_users',
    PROSPECTS: 'xandraflow_prospects',
    COURSES: 'xandraflow_courses',
    MODULES: 'xandraflow_modules',
    DEALS: 'xandraflow_deals',
    LISTS: 'xandraflow_lists',
    WORKFLOWS: 'xandraflow_workflows',
    PRODUCTS: 'xandraflow_products',
    CAMPAIGNS: 'xandraflow_campaigns',
    SETTINGS: 'xandraflow_settings',
    EMAILS: 'xandraflow_emails'
};

// Initialize from config
const init = () => {
    const mode = localStorage.getItem('xf_mode'); // Changed from sp_mode
    if (mode === 'local') currentMode = 'LOCAL';
    else if (mode === 'custom_api') {
        currentMode = 'CUSTOM_API';
        apiUrl = localStorage.getItem('xf_api_url'); // Changed from sp_api_url
        apiKey = localStorage.getItem('xf_api_key'); // Changed from sp_api_key
    }
    else {
        currentMode = 'SUPABASE';
    }
};

init();

const ensureInit = () => {
    init();
};

const flattenData = (row: any) => {
    if (row.data) {
        const { data, ...rest } = row;
        const mapped = { ...rest, ...data };
        if (mapped.course_id) mapped.courseId = mapped.course_id;
        if (mapped.parent_id) mapped.parentId = mapped.parent_id;
        return mapped;
    }
    return row;
};

const localDb = {
    get: <T>(key: string): T[] => {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : [];
        } catch (e) { return []; }
    },
    save: <T extends { id: string }>(key: string, item: T, merge: boolean = false): boolean => {
        try {
            const items = localDb.get<T>(key);
            const index = items.findIndex(i => i.id === item.id);
            if (index >= 0) {
                if (merge) {
                    items[index] = { ...items[index], ...item };
                } else {
                    items[index] = item;
                }
            } else {
                items.push(item);
            }
            localStorage.setItem(key, JSON.stringify(items));
            return true;
        } catch (e) { return false; }
    },
    delete: <T extends { id: string }>(key: string, id: string): boolean => {
        try {
            const items = localDb.get<T>(key);
            const filtered = items.filter(i => i.id !== id);
            localStorage.setItem(key, JSON.stringify(filtered));
            return true;
        } catch (e) { return false; }
    }
};

// Robust JSON Extractor (Same as Installer.tsx)
const extractJsonFromResponse = (text: string) => {
    // 0. Tunnel Strategy: Look for explicit markers
    const markerMatch = text.match(/XANDRA_START([\s\S]*?)XANDRA_END/);
    if (markerMatch && markerMatch[1]) {
        try {
            return JSON.parse(markerMatch[1]);
        } catch (e) {
            console.warn("Marker found but JSON parse failed", e);
        }
    }

    // 1. Try standard parse first (fastest)
    try {
        return JSON.parse(text);
    } catch (e) {
        // 2. Locate the JSON object mathematically
        const start = text.indexOf('{');
        if (start === -1) throw new Error("No JSON object found in server response.");
        
        let braceCount = 0;
        let end = -1;
        let inString = false;
        let isEscaped = false;

        for (let i = start; i < text.length; i++) {
            const char = text[i];
            
            if (char === '"' && !isEscaped) {
                inString = !inString;
            }
            
            if (!inString) {
                if (char === '{') braceCount++;
                if (char === '}') {
                    braceCount--;
                    if (braceCount === 0) {
                        end = i;
                        break;
                    }
                }
            }
            
            if (char === '\\' && !isEscaped) isEscaped = true;
            else isEscaped = false;
        }

        if (end !== -1) {
            const cleanJson = text.substring(start, end + 1);
            try {
                return JSON.parse(cleanJson);
            } catch (parseErr) {
                const jsonMatch = text.match(/{.*}/s);
                if (jsonMatch) return JSON.parse(jsonMatch[0]);
                throw parseErr;
            }
        }
        
        throw new Error("Could not extract valid JSON from response.");
    }
};

const apiFetch = async (endpoint: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: any) => {
    if (!apiUrl) return null;
    try {
        const headers: any = { 'Content-Type': 'application/json' };
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        
        let fullUrl = apiUrl;
        let fetchMethod = method;

        // Robust handling for api.php
        if (apiUrl.includes('.php')) {
            const separator = fullUrl.includes('?') ? '&' : '?';
            const ep = endpoint.startsWith('/') ? endpoint.substring(1) : endpoint;
            const [path, query] = ep.split('?');
            const parts = path.split('/');
            const resource = parts[0];
            const id = parts[1];
            
            fullUrl = `${apiUrl}${separator}endpoint=${resource}`;
            if (id) fullUrl += `&id=${encodeURIComponent(id)}`;
            if (query) fullUrl += `&${query}`;

            if (method === 'PUT' || method === 'DELETE') {
                fullUrl += `&_method=${method}`;
                fetchMethod = 'POST';
                headers['X-HTTP-Method-Override'] = method;
            }
        } else {
            fullUrl = `${apiUrl}${endpoint}`;
        }

        const res = await fetch(fullUrl, {
            method: fetchMethod,
            headers,
            body: body ? JSON.stringify(body) : (fetchMethod === 'POST' ? '{}' : undefined),
            credentials: 'include'
        });
        
        const text = await res.text();
        let json;
        
        try {
            json = extractJsonFromResponse(text);
        } catch (e: any) {
            // Check for security blocks
            if (text.includes('<html') || text.includes('javascript')) {
                throw new Error("Security Check! Open API URL in new tab.");
            }
            throw new Error(`Invalid server response: ${e.message}`);
        }

        if (!res.ok && !json) throw new Error(`API Error: ${res.status}`);
        if (json && json.success === false) throw new Error(json.error || "Unknown database error");

        return json;
    } catch (e: any) {
        throw e;
    }
};

const getItems = async <T>(endpoint: string, localKey: string): Promise<T[] | null> => {
    ensureInit();
    if (currentMode === 'LOCAL') return localDb.get<T>(localKey);
    if (currentMode === 'SUPABASE') {
        const supabase = getSupabaseClient();
        if (!supabase) return null;
        try {
            const { data, error } = await supabase.from(endpoint).select('*');
            if (error) return [];
            return data.map(flattenData) as T[];
        } catch (e) { return []; }
    }
    if (currentMode === 'CUSTOM_API') {
        try {
            const data = await apiFetch(`/${endpoint}`);
            return Array.isArray(data) ? data : [];
        } catch (e) { return null; }
    }
    return null;
};

const saveItem = async <T extends { id: string }>(endpoint: string, localKey: string, item: T, merge: boolean = false): Promise<boolean> => {
    ensureInit();
    if (currentMode === 'LOCAL') return localDb.save(localKey, item, merge);
    if (currentMode === 'SUPABASE') {
        const supabase = getSupabaseClient();
        if (!supabase) return false;
        const { id, ...rest } = item;
        const payload = { id: item.id, data: rest };
        const { error } = await supabase.from(endpoint).upsert(payload);
        return !error;
    }
    if (currentMode === 'CUSTOM_API') {
        try {
            await apiFetch(`/${endpoint}`, 'POST', item);
            return true;
        } catch (e) { return false; }
    }
    return false;
};

const deleteItem = async (endpoint: string, localKey: string, id: string): Promise<boolean> => {
    ensureInit();
    if (currentMode === 'LOCAL') return localDb.delete<any>(localKey, id);
    if (currentMode === 'SUPABASE') {
        const supabase = getSupabaseClient();
        if (!supabase) return false;
        const { error } = await supabase.from(endpoint).delete().eq('id', id);
        return !error;
    }
    if (currentMode === 'CUSTOM_API') {
        try {
            await apiFetch(`/${endpoint}/${id}`, 'DELETE');
            return true;
        } catch (e) { return false; }
    }
    return false;
};

export const databaseService = {
    async checkConnection(): Promise<boolean> {
        ensureInit();
        if (currentMode === 'LOCAL') return true;
        if (currentMode === 'CUSTOM_API') {
            if (!apiUrl) return false;
            // System settings table name
            try { const res = await apiFetch('/system_settings'); return !!res; } catch (e) { return false; }
        }
        try {
            const supabase = getSupabaseClient();
            if (!supabase) return false;
            const { error } = await supabase.from('system_settings').select('id').limit(1);
            return !error || error.code === 'PGRST116' || error.code === '42P01';
        } catch (e) { return false; }
    },

    async debugConnection(): Promise<{ success: boolean; message: string }> {
        ensureInit();
        if (currentMode === 'LOCAL') return { success: true, message: 'Local Mode Active' };
        if (currentMode === 'CUSTOM_API') {
            if (!apiUrl) return { success: false, message: 'API URL missing' };
            try { const res = await apiFetch('/system_settings'); return { success: !!res, message: res ? 'API Connected' : 'API No Data' }; } catch (e: any) { return { success: false, message: e.message }; }
        }
        try {
            const supabase = getSupabaseClient();
            if (!supabase) return { success: false, message: 'Supabase not configured' };
            const { error } = await supabase.from('system_settings').select('id').limit(1);
            if (!error || error.code === 'PGRST116' || error.code === '42P01') return { success: true, message: 'Supabase Connected' };
            return { success: false, message: `Supabase: ${error.message}` };
        } catch (e: any) { return { success: false, message: e.message }; }
    },

    async login(email: string, password: string): Promise<User | null> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            try {
                const res = await apiFetch('/login', 'POST', { email, password });
                return res?.success ? res.user : null;
            } catch(e) { throw e; }
        }
        return null;
    },

    async updatePassword(userId: string, password: string): Promise<boolean> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            try { const res = await apiFetch('/update_password', 'POST', { id: userId, password }); return !!res?.success; } catch (e) { return false; }
        }
        if (currentMode === 'LOCAL') {
            const users = localDb.get<any>(STORAGE_KEYS.USERS);
            const idx = users.findIndex(u => u.id === userId);
            if (idx >= 0) { users[idx].password = password; localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users)); return true; }
        }
        return false;
    },

    getItems, saveItem, deleteItem,

    async getUsers() { return currentMode === 'SUPABASE' ? null : getItems<User>('users', STORAGE_KEYS.USERS); },
    async saveUser(user: User) { return saveItem('users', STORAGE_KEYS.USERS, user, true); },
    async deleteUser(id: string) { return deleteItem('users', STORAGE_KEYS.USERS, id); },
    async getProspects() { return getItems<Prospect>('prospects', STORAGE_KEYS.PROSPECTS); },
    async saveProspect(p: Prospect) { return saveItem('prospects', STORAGE_KEYS.PROSPECTS, p); },
    async getDeals() { return getItems<Deal>('deals', STORAGE_KEYS.DEALS); },
    async saveDeal(d: Deal) { return saveItem('deals', STORAGE_KEYS.DEALS, d); },
    async deleteDeal(id: string) { return deleteItem('deals', STORAGE_KEYS.DEALS, id); },
    async getLists() { return getItems<ProspectList>('lists', STORAGE_KEYS.LISTS); },
    async saveList(l: ProspectList) { return saveItem('lists', STORAGE_KEYS.LISTS, l); },
    async getWorkflows() { return getItems<Workflow>('workflows', STORAGE_KEYS.WORKFLOWS); },
    async saveWorkflow(w: Workflow) { return saveItem('workflows', STORAGE_KEYS.WORKFLOWS, w); },
    async getProducts() { return getItems<Product>('products', STORAGE_KEYS.PRODUCTS); },
    async saveProduct(p: Product) { return saveItem('products', STORAGE_KEYS.PRODUCTS, p); },
    async deleteProduct(id: string) { return deleteItem('products', STORAGE_KEYS.PRODUCTS, id); },
    async getCampaigns() { return getItems<Campaign>('campaigns', STORAGE_KEYS.CAMPAIGNS); },
    async saveCampaign(c: Campaign) { return saveItem('campaigns', STORAGE_KEYS.CAMPAIGNS, c); },
    async deleteCampaign(id: string) { return deleteItem('campaigns', STORAGE_KEYS.CAMPAIGNS, id); },
    async getCourses() { return getItems<Course>('courses', STORAGE_KEYS.COURSES); },
    async saveCourse(c: Course) { return saveItem('courses', STORAGE_KEYS.COURSES, c); },
    async deleteCourse(id: string) { return deleteItem('courses', STORAGE_KEYS.COURSES, id); },
    async getTrainingModules() { return getItems<TrainingModule>('modules', STORAGE_KEYS.MODULES); },
    async saveTrainingModule(m: TrainingModule) { return saveItem('modules', STORAGE_KEYS.MODULES, m); },
    async deleteTrainingModule(id: string) { return deleteItem('modules', STORAGE_KEYS.MODULES, id); },
    
    async getSystemSettings() { 
        ensureInit();
        // Safe Default
        const safeDefault: SystemSettings = { systemName: "Xandra Flow CRM", logoUrl: null, allowSignup: true };
        
        if (currentMode === 'LOCAL') {
            try {
                const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
                return stored ? JSON.parse(stored) : safeDefault;
            } catch (e) { return safeDefault; }
        }
        if (currentMode === 'CUSTOM_API') { 
            try {
                const res = await apiFetch('/system_settings');
                if (Array.isArray(res)) return res[0] || safeDefault;
                return res || safeDefault;
            } catch(e) { throw e; }
        }
        return safeDefault;
    },
    async saveSystemSettings(s: SystemSettings) { return saveItem('system_settings', STORAGE_KEYS.SETTINGS, s as any); }, 

    // ... (Email Methods Unchanged) ...
    
    async getEmails(config?: EmailServerConfig, folder: string = 'Inbox'): Promise<{ emails: Email[], error?: string, imapStatus?: 'ok' | 'unavailable' | 'error' } | null> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            try {
                // Internal Mode: Skip external fetch entirely
                if (config?.provider === 'simulation') {
                    const dbEmails = await apiFetch('/emails', 'GET');
                    const history = Array.isArray(dbEmails) ? dbEmails.map(flattenData) : [];
                    return { 
                        emails: history, 
                        imapStatus: 'unavailable' 
                    };
                }

                const body = config ? { config, folder } : { folder };
                const res: any = await apiFetch('/fetch_emails', 'POST', body);
                let emails = [];
                if (Array.isArray(res)) emails = res.map(flattenData);
                else if (res?.data) emails = res.data.map(flattenData);

                if (res.imap_status === 'unavailable') {
                    try {
                        const dbEmails = await apiFetch('/emails', 'GET');
                        const history = Array.isArray(dbEmails) ? dbEmails.map(flattenData) : [];
                        return { 
                            emails: history, 
                            error: 'Incoming sync limited. Server missing IMAP extension.', 
                            imapStatus: 'unavailable' 
                        };
                    } catch (e) {
                        return { emails: [], error: 'IMAP Unavailable & DB fetch failed.', imapStatus: 'unavailable' };
                    }
                }
                
                if (res.imap_status === 'error') {
                     return { emails: [], error: res.imap_error, imapStatus: 'error' };
                }

                return { emails, error: res.imap_error, imapStatus: res.imap_status || 'ok' };
            } catch (e: any) { return { emails: [], error: e.message }; }
        }
        const local = getItems<Email>('emails', STORAGE_KEYS.EMAILS);
        return { emails: (await local) || [] };
    },

    async testEmailConfiguration(config: EmailServerConfig): Promise<{ success: boolean; message: string; warning?: string }> {
        ensureInit();
        if (currentMode === 'LOCAL') {
            const { testEmailConnection } = await import('./mockEmailService');
            return testEmailConnection(config);
        }
        if (currentMode === 'CUSTOM_API') {
            if (config.provider === 'simulation') {
                return { success: true, message: 'Internal Mode Active. Incoming emails disabled.' };
            }

            try {
                const res: any = await apiFetch('/fetch_emails', 'POST', { config, limit: 1 });
                
                if (res.imap_status === 'ok' || res.success) {
                    const msg = res.protocol === 'socket' 
                        ? 'Connection successful! (Raw Socket Mode)' 
                        : 'Connection successful!';
                    return { success: true, message: msg };
                }

                if (res.imap_status === 'unavailable') {
                    return { 
                        success: true, 
                        message: 'SMTP Connected. Incoming Sync Unavailable (PHP-IMAP missing).', 
                        warning: 'imap_missing'
                    };
                }
                
                if (res.imap_status === 'error') {
                     return { success: false, message: `Connection Error: ${res.imap_error}` };
                }

                if (res.imap_error) {
                    return { success: false, message: `Connection Error: ${res.imap_error}` };
                }
                return { success: true, message: 'Connection successful!' };
            } catch (e: any) {
                return { success: false, message: e.message || 'Connection failed' };
            }
        }
        return { success: true, message: 'Supabase mode currently bypasses SMTP checks.' };
    },

    async sendTestEmail(config: EmailServerConfig, to: string): Promise<{ success: boolean; message: string }> {
        ensureInit();
        if (currentMode === 'LOCAL') return { success: true, message: 'Simulated email sent (Local Mode).' };
        if (currentMode === 'CUSTOM_API') {
            try {
                const res = await apiFetch('/send_email', 'POST', {
                    to, subject: 'Test Email from Xandra Flow', body: '<h1>Success!</h1><p>Your SMTP settings are correct.</p>', smtpConfig: config
                });
                if (!res.success) return { success: false, message: res.error || 'SMTP Failed' };
                return { success: true, message: 'Test email sent successfully.' };
            } catch (e: any) { return { success: false, message: e.message }; }
        }
        return { success: false, message: 'Not supported in this mode' };
    },

    async sendEmail(email: Email, serverConfig?: EmailServerConfig): Promise<boolean> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            // Simulate mode handling
            if (serverConfig?.provider === 'simulation') {
                await new Promise(resolve => setTimeout(resolve, 500)); 
                // Return mock success object structure if frontend expects it, or just true
                return true;
            }
            try {
                const res = await apiFetch('/send_email', 'POST', { ...email, smtpConfig: serverConfig });
                return !!res?.success;
            } catch (e) { throw e; }
        }
        return saveItem('emails', STORAGE_KEYS.EMAILS, { ...email, status: 'sent' });
    },

    async moveEmail(id: string, folder: string, config?: EmailServerConfig): Promise<boolean> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            try {
                const res = await apiFetch('/move_email', 'POST', { id, folder, config });
                return !!res?.success;
            } catch (e) { return false; }
        }
        const email = (await this.getEmails())?.emails.find(e => e.id === id);
        if (email) return saveItem('emails', STORAGE_KEYS.EMAILS, { ...email, folder: folder as any }, true);
        return false;
    },

    async deleteEmail(id: string, config?: EmailServerConfig): Promise<boolean> {
        ensureInit();
        if (currentMode === 'CUSTOM_API') {
            try { const res = await apiFetch('/delete_email', 'POST', { id, config }); return !!res?.success; } catch (e) { return false; }
        }
        return deleteItem('emails', STORAGE_KEYS.EMAILS, id);
    },

    async updateSchema() { return { success: true, message: 'Schema managed.' }; },
    async backup() { return ""; },
    async restore() { return false; },
    async factoryReset() { return false; }
};
