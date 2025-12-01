
import { GoogleGenAI, Type } from "@google/genai";
import type { Prospect, Template, ResearchResult, Deal, ChannelType, AIProvider } from '../types';

// --- CONFIGURATION ---

const getActiveProvider = (): AIProvider => {
    try {
        const stored = localStorage.getItem('xf_provider') as AIProvider;
        if (stored) return stored;
    } catch (e) {
        // Fallback
    }
    return 'gemini';
};

const getApiKey = (provider: AIProvider): string | null => {
    // Strictly enforcing env var usage for Gemini
    if (provider === 'gemini') {
        return process.env.API_KEY || null;
    }
    
    // For other providers, retrieve from local storage (user configured in settings)
    try {
        const keysStr = localStorage.getItem('xf_api_keys');
        if (keysStr) {
            const keys = JSON.parse(keysStr);
            if (provider === 'custom') return keys.customConfig?.apiKey || null;
            return keys[provider] || null;
        }
    } catch (e) {
        console.error("Error retrieving API key for", provider, e);
    }
    return null;
};

const getModelName = (provider: AIProvider): string => {
    if (provider === 'gemini') return 'gemini-2.5-flash';
    if (provider === 'glm') {
        try {
            const keys = JSON.parse(localStorage.getItem('xf_api_keys') || '{}');
            return keys?.models?.glm || 'glm-4';
        } catch (e) { return 'glm-4'; }
    }
    if (provider === 'openai') {
        try {
            const keys = JSON.parse(localStorage.getItem('xf_api_keys') || '{}');
            return keys?.models?.openai || 'gpt-4o';
        } catch (e) { return 'gpt-4o'; }
    }
    if (provider === 'anthropic') {
        try {
            const keys = JSON.parse(localStorage.getItem('xf_api_keys') || '{}');
            return keys?.models?.anthropic || 'claude-3-5-sonnet-20240620';
        } catch (e) { return 'claude-3-5-sonnet-20240620'; }
    }
    if (provider === 'custom') {
        try {
            const keys = JSON.parse(localStorage.getItem('xf_api_keys') || '{}');
            return keys?.customConfig?.modelName || 'gpt-3.5-turbo';
        } catch (e) { return 'gpt-3.5-turbo'; }
    }
    return 'mock-model';
};

// --- PROVIDER HANDLERS ---

// 1. Google Gemini SDK Handler
const callGemini = async (prompt: string, schema?: any, tools?: any) => {
    const apiKey = getApiKey('gemini');
    if (!apiKey) throw new Error("Gemini API key not configured. Ensure process.env.API_KEY is set.");
    
    const ai = new GoogleGenAI({ apiKey });
    const modelName = getModelName('gemini');
    
    const config: any = {};
    if (schema) {
        config.responseMimeType = 'application/json';
        config.responseSchema = schema;
    }
    if (tools) {
        config.tools = tools;
    }

    const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config
    });
    
    return {
        text: response.text,
        usage: response.usageMetadata,
        groundingMetadata: response.candidates?.[0]?.groundingMetadata
    };
};

// 2. Generic Fetch for OpenAI / Anthropic / GLM / Custom
const callOpenAICompatible = async (baseUrl: string, apiKey: string, model: string, prompt: string, schema?: any) => {
    // Basic formatting for chat completions
    const body: any = {
        model: model,
        messages: [{ role: 'user', content: prompt }]
    };

    if (schema) {
        // Simple JSON instruction for generic providers
        body.messages[0].content += "\n\nIMPORTANT: Respond with valid JSON only.";
        // Some providers support response_format
        if (baseUrl.includes('openai.com') || baseUrl.includes('deepseek') || baseUrl.includes('bigmodel')) {
             body.response_format = { type: "json_object" };
        }
    }

    const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Provider API Error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    return { text, usage: data.usage || null, groundingMetadata: null };
};

const callExternalProvider = async (provider: 'openai' | 'anthropic' | 'glm' | 'custom', prompt: string, schema?: any) => {
    const apiKey = getApiKey(provider);
    if (!apiKey) throw new Error(`${provider.toUpperCase()} API key missing. Configure it in Settings.`);
    
    const model = getModelName(provider);

    if (provider === 'openai') {
        return callOpenAICompatible('https://api.openai.com/v1/chat/completions', apiKey, model, prompt, schema);
    }
    
    if (provider === 'glm') {
        // Zhipu AI GLM-4
        return callOpenAICompatible('https://open.bigmodel.cn/api/paas/v4/chat/completions', apiKey, model, prompt, schema);
    }

    if (provider === 'custom') {
        let baseUrl = '';
        try {
            const keys = JSON.parse(localStorage.getItem('xf_api_keys') || '{}');
            baseUrl = keys.customConfig?.baseUrl || '';
        } catch (e) {}
        if (!baseUrl) throw new Error("Custom Base URL missing in settings.");
        return callOpenAICompatible(baseUrl, apiKey, model, prompt, schema);
    }

    // Anthropic (Special Case due to different API structure)
    if (provider === 'anthropic') {
        const url = 'https://api.anthropic.com/v1/messages';
        const body: any = {
            model,
            max_tokens: 1024,
            messages: [{ role: 'user', content: prompt }]
        };
        if (schema) body.messages[0].content += "\n\nRespond with valid JSON.";

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'dangerously-allow-browser': 'true' // Required for client-side calls
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const err = await response.text();
            throw new Error(`Anthropic Error: ${err}`);
        }

        const data = await response.json();
        return { text: data.content[0].text, usage: data.usage || null, groundingMetadata: null };
    }

    throw new Error(`Provider ${provider} not supported.`);
};

// --- MAIN DISPATCHER ---

const generateContent = async (prompt: string, schema?: any, tools?: any) => {
    const provider = getActiveProvider();
    
    if (provider === 'mock') {
        const { generateAdHocContent } = await import('./mockAIService');
        return { text: await generateAdHocContent('Content', prompt), usage: null, groundingMetadata: null };
    }

    if (provider === 'openai' || provider === 'anthropic' || provider === 'glm' || provider === 'custom') {
        return callExternalProvider(provider, prompt, schema);
    }

    // Default to Gemini
    return callGemini(prompt, schema, tools);
};

// --- HELPER FUNCTIONS ---

const extractJson = (text: string): any => {
    if (!text) return {};
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    let jsonText = text.trim();
    if (match && match[1]) {
        jsonText = match[1];
    } else {
        const startIndex = jsonText.indexOf('{');
        const endIndex = jsonText.lastIndexOf('}');
        if (startIndex > -1 && endIndex > startIndex) {
            jsonText = jsonText.substring(startIndex, endIndex + 1);
        }
    }
    try {
        return JSON.parse(jsonText);
    } catch (e) {
        console.error("Failed to parse JSON from AI response:", jsonText);
        throw new Error("AI response was not valid JSON. Please try again.");
    }
};

// --- EXPORTED SERVICES ---

const templateSchema = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING, description: "The subject line of the template (if applicable, otherwise empty)" },
    body: { type: Type.STRING, description: "The body content of the template. Use HTML tags (<p>, <br>, <ul>, <li>) for Email channel. Use plain text for others." }
  },
  required: ["body"]
};

export const generateTemplateContent = async (type: ChannelType, promptUser: string): Promise<{ subject?: string, body: string }> => {
    const prompt = `
        You are an expert sales copywriter. Create a ${type} template based on this request: "${promptUser}".
        
        **Critical Instructions:**
        1. Use Handlebars syntax for personalization variables: {{first_name}}, {{last_name}}, {{company}}, {{title}}, {{industry}}, {{my_name}}, {{my_company}}.
        2. If the channel is 'Email', the body MUST be formatted with simple HTML tags (p, ul, li, strong, em).
        3. If the channel is 'LinkedIn', 'SMS', 'Call', or 'Task', the body MUST be plain text (no HTML).
        4. Keep the tone professional but conversational and persuasive.
        5. Focus on value and addressing potential pain points.
    `;

    try {
        const response = await generateContent(prompt, templateSchema);
        return JSON.parse(response.text?.trim() || '{}');
    } catch (error) {
        console.error("Error generating template:", error);
        throw new Error("Failed to generate template content.");
    }
};

export const generateWorkflowEmail = async (prospect: Prospect, tone: string, purpose: string, keyPoints?: string): Promise<{ body: string; sources: any[] }> => {
    const prompt = `
        You are an expert sales copywriter AI. Your task is to write a personalized sales email from scratch for a specific prospect.
        **Prospect Information:**
        - Name: ${prospect.name}
        - Company: ${prospect.company}
        - Title: ${prospect.title || 'Decision Maker'}
        - AI-Inferred Pain Points: ${prospect.aiAnalysis?.painPoints?.join(', ') || 'N/A'}
        **Email Goal:**
        - Primary Purpose: "${purpose}"
        - Tone: ${tone}
        ${keyPoints ? `- Key Points to Include: "${keyPoints}"` : ''}
        **Instructions:**
        1. Write a complete, compelling sales email body.
        2. Address the prospect by their first name.
        3. Weave in information about their company, role, or potential pain points.
        4. End with a clear call to action.
        5. Use your search tool for recent, relevant info about the prospect's company to ground your email in reality.
        6. Return **only** the generated email body as a single block of HTML.
    `;
    try {
        // Only Gemini supports Google Search tool natively
        const tools = getActiveProvider() === 'gemini' ? [{googleSearch: {}}] : undefined;
        const response = await generateContent(prompt, undefined, tools);
        
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        
        const sources = response.groundingMetadata?.groundingChunks ?? [];
        return { body: text, sources };
    } catch (error) {
        console.error("Error generating workflow email:", error);
        return { body: "<p>Sorry, there was an error generating the content.</p>", sources: [] };
    }
};

export const generatePersonalizedEmail = async (template: Template, prospect: Prospect, tone: string): Promise<{ body: string; sources: any[] }> => {
    const prompt = `
      You are an expert sales copywriter AI. Personalize an email template using real-time web data.
      **Prospect:** ${prospect.name} at ${prospect.company}
      **Template:** ${template.body}
      **Instructions:**
      1. Adopt a **${tone}** tone.
      2. Use your search tool to find REAL info about the prospect's company.
      3. Dynamically replace tokens like \`{{recent_achievement}}\` and \`{{specific_pain_point}}\` with personalized content based on search results.
      4. Ensure the final output is a natural, compelling HTML email body.
    `;
    try {
        const tools = getActiveProvider() === 'gemini' ? [{googleSearch: {}}] : undefined;
        const response = await generateContent(prompt, undefined, tools);
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        
        const sources = response.groundingMetadata?.groundingChunks ?? [];
        return { body: text, sources };
    } catch (error) {
        console.error("Error generating personalized content:", error);
        return { body: "<p>Sorry, there was an error personalizing the content.</p>", sources: [] };
    }
};

export const generateProspectIntelligence = async (prospect: Prospect): Promise<{ intelligence: any; sources: any[] }> => {
    const prompt = `
        Act as a B2B sales intelligence analyst. Use your search tool to find REAL, PUBLIC information about the following prospect and company.
        - Name: ${prospect.name}
        - Title: ${prospect.title || 'Decision Maker'}
        - Company: ${prospect.company}
        
        Generate insights based on FACTS found online.
        Your final output must be a single, valid JSON object with keys: 
        "communicationStyle", "motivations", "painPoints", "recentNews", "companyDescription", "contactHistory", "decisionAuthorityScore".
        The "recentNews" key must be an array of strings.
        "decisionAuthorityScore" should be a number from 1-10.
        "contactHistory" should be an array of mock past interactions if none exist, or enriched details if real info is found.
    `;
    let responseTextForParsing = '';
    try {
        const tools = getActiveProvider() === 'gemini' ? [{googleSearch: {}}] : undefined;
        const response = await generateContent(prompt, undefined, tools);
        
        responseTextForParsing = response.text || '';
        const intelligence = extractJson(responseTextForParsing);
        const sources = response.groundingMetadata?.groundingChunks ?? [];
        return { intelligence, sources };
    } catch (error) {
        console.error("Error parsing JSON in generateProspectIntelligence:", responseTextForParsing, error);
        throw new Error("Failed to generate AI-powered insights.");
    }
};

const nextStepsSchema = { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { title: { type: Type.STRING }, rationale: { type: Type.STRING } }, required: ["title", "rationale"] }};
export const generateNextSteps = async (prospect: Prospect): Promise<{ title: string; rationale: string }[]> => {
    const prompt = `Act as a sales coach. Based on this prospect profile and history, generate 2-3 actionable next steps. Prospect: ${prospect.name}, ${prospect.title}. History: ${prospect.contactHistory?.map(h => h.outcome).join('; ') || 'None'}.`;
    try {
        const response = await generateContent(prompt, nextStepsSchema);
        return JSON.parse(response.text?.trim() || '[]');
    } catch (error) {
        console.error("Error generating next steps:", error);
        throw new Error("Failed to generate AI-powered next steps.");
    }
};

export const findCompaniesAndExecutives = async (city: string, companySize: string, industry: string, count: number, executiveLevel: string, customPrompt?: string): Promise<{ results: Omit<ResearchResult, 'id'>[], sources: any[] }> => {
    const prompt = `
        Act as an advanced AI market researcher.
        Your task is to use your search tool to identify ${count} real companies that match the following criteria. 
        For each company, find detailed, accurate information and identify a key decision-maker.

        **Search Criteria:**
        - City/Region: ${city}
        - Company Size: ${companySize}
        - Industry: ${industry}
        - Executive Level to Target: ${executiveLevel}
        ${customPrompt ? `- Additional Instructions: ${customPrompt}` : ''}

        **Instructions:**
        - Use your search tool to find real, publicly available data for all fields.
        - Ensure the generated data is consistent.
        - For 'dataConfidenceScore', provide a score between 7 and 10 based on the quality of data.

        Return your findings as a single, valid JSON object with a key "results" containing an array of companies. Do not include any other text, just the JSON.
        The structure for each object in the array should be:
        {
            "companyName": "string", "industry": "string", "hqAddress": "string", "employeeCount": "string", "companySize": "string",
            "annualRevenue": "string", "website": "string", "mainPhone": "string", "yearFounded": "number", "executiveName": "string",
            "executivePosition": "string", "executiveEmail": "string", "directPhone": "string", "linkedInProfile": "string", "dataConfidenceScore": "integer"
        }
    `;
    let responseTextForParsing = '';
    try {
        const tools = getActiveProvider() === 'gemini' ? [{googleSearch: {}}] : undefined;
        const response = await generateContent(prompt, undefined, tools);
        responseTextForParsing = response.text || '';
        const parsedJson = extractJson(responseTextForParsing);
        const results = Array.isArray(parsedJson) ? parsedJson : parsedJson.results || [];
        const sources = response.groundingMetadata?.groundingChunks ?? [];
        return { results, sources };
    } catch (error) {
        console.error("Error finding companies:", error);
        throw new Error("Failed to generate company and executive data.");
    }
};

export const generateOutreachPlan = async (prospect: ResearchResult): Promise<{ plan: any; sources: any[] }> => {
    const prompt = `Act as a Sales Enablement AI. Create a complete, personalized outreach plan for ${prospect.executiveName} at ${prospect.companyName}. Analyze their website (${prospect.website}) and recent news to infer pain points, then craft talking points, a personalized email, and a 3-message LinkedIn sequence. Return as a single, valid JSON object.`;
    let responseTextForParsing = '';
    try {
        const tools = getActiveProvider() === 'gemini' ? [{googleSearch: {}}] : undefined;
        const response = await generateContent(prompt, undefined, tools);
        responseTextForParsing = response.text || '';
        const plan = extractJson(responseTextForParsing);
        const sources = response.groundingMetadata?.groundingChunks ?? [];
        return { plan, sources };
    } catch (error) {
        console.error("Error parsing JSON in generateOutreachPlan:", responseTextForParsing, error);
        throw new Error("Failed to generate outreach plan.");
    }
};

const summarySchema = { type: Type.OBJECT, properties: { summary: { type: Type.STRING }, actionItems: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["summary", "actionItems"] };
export const summarizeCallTranscript = async (transcript: string): Promise<{ summary: string; actionItems: string[] }> => {
    const prompt = `Analyze the following sales call transcript and produce a structured summary with action items.\n\nTranscript:\n${transcript}`;
    try {
        const response = await generateContent(prompt, summarySchema);
        const result = JSON.parse(response.text?.trim() || '{}');
        return { summary: result.summary || '', actionItems: Array.isArray(result.actionItems) ? result.actionItems : [] };
    } catch (error) {
        console.error("Error summarizing transcript:", error);
        return { summary: "Error generating summary.", actionItems: [] };
    }
};

const briefingSchema = { type: Type.OBJECT, properties: { insights: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ["insights"] };
export const generateDashboardBriefing = async (prospects: Prospect[], deals: Deal[]): Promise<{ insights: string[], sources: any[] }> => {
    if (prospects.length === 0 && deals.length === 0) {
        return { insights: ["No recent activity to analyze. Add prospects or deals to get started with your briefing."], sources: [] };
    }

    const prospectSummary = prospects.slice(0, 20).map(p => 
        `- ${p.name} (${p.company}): Status ${p.status}, Last Contact ${p.lastContact}`
    ).join('\n');
    
    const dealSummary = deals.slice(0, 15).map(d => 
        `- ${d.name}: Status ${d.status}, Value $${d.lineItems?.reduce((s, i) => s + i.basePrice, 0) || 0}`
    ).join('\n');

    const prompt = `Act as a sales assistant AI. Analyze the following sales data:

    PROSPECTS:
    ${prospectSummary || 'No recent prospects.'}

    DEALS:
    ${dealSummary || 'No active deals.'}

    Generate a short, actionable daily briefing with 2-3 top-priority items based on this data. Start each item with an action word (e.g., "Call", "Email", "Review").`;

    let retries = 2;
    while (retries > 0) {
        try {
            const response = await generateContent(prompt, briefingSchema);
            const result = JSON.parse(response.text?.trim() || '{}');
            return { insights: result.insights || [], sources: [] };
        } catch (error) {
            console.error(`Attempt ${3 - retries} failed for dashboard briefing:`, error);
            retries--;
            if (retries === 0) {
                return { 
                    insights: [
                        "Review your active deals and follow up on pending proposals.",
                        "Check in with new prospects added recently.",
                        "Ensure all today's activities are logged in the CRM."
                    ], 
                    sources: [] 
                };
            }
            await new Promise(resolve => setTimeout(resolve, 1500));
        }
    }
    return { insights: [], sources: [] };
};

export const generateAdHocContent = async (contentType: string, prompt: string): Promise<string> => {
    const fullPrompt = `You are an expert ${contentType} writer for a B2B sales team. Generate content for this prompt: "${prompt}". Your output should be ready to copy-paste.`;
    try {
        const response = await generateContent(fullPrompt);
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        return text;
    } catch (error) {
        console.error("Error generating ad-hoc content:", error);
        return "Sorry, there was an error generating the content.";
    }
};

export const testConnection = async (): Promise<{ success: boolean; message: string; latencyMs: number; modelUsed?: string; usage?: any }> => {
    const start = Date.now();
    const provider = getActiveProvider();
    try {
        const response = await generateContent("Ping");
        const end = Date.now();
        if (response && response.text) {
            return { 
                success: true, 
                message: `Connected successfully to ${provider.toUpperCase()}!`, 
                latencyMs: end - start,
                modelUsed: getModelName(provider),
                usage: response.usage
            };
        }
        return { success: false, message: "No response text received.", latencyMs: end - start };
    } catch (e: any) {
        return { success: false, message: e.message || "Connection failed", latencyMs: Date.now() - start };
    }
};
