
import type { EmailServerConfig } from '../types';

const simulateDelay = (ms: number) => new Promise(res => setTimeout(res, ms));

export const testEmailConnection = async (config: EmailServerConfig): Promise<{ success: boolean; message: string }> => {
    await simulateDelay(2000); // Simulate network latency

    // Basic validation
    if (!config.username || !config.password) {
        return { success: false, message: 'Username and password are required.' };
    }
    if (!config.imapHost || !config.imapPort) {
        return { success: false, message: 'IMAP Host and Port are required.' };
    }
    if (!config.smtpHost || !config.smtpPort) {
        return { success: false, message: 'SMTP Host and Port are required.' };
    }

    // Simulate specific error scenarios based on mock inputs or randomness
    if (config.username.includes('fail')) {
        return { success: false, message: 'Authentication failed: Invalid credentials.' };
    }
    if (config.imapHost.includes('error')) {
        return { success: false, message: 'Connection timed out: Could not reach IMAP server.' };
    }

    // Success case
    return { success: true, message: 'Connection established successfully.' };
};
