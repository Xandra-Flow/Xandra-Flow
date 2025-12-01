
import { GoogleGenAI, Type } from "@google/genai";
import type { Prospect, Template, ResearchResult, Deal, ChannelType } from '../types';

const getGenAIClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("Gemini API key is not configured. Please use `process.env.API_KEY`.");
    }
    return new GoogleGenAI({ apiKey });
}

const extractJson = (text: string): any => {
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
    return JSON.parse(jsonText);
};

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
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { 
                responseMimeType: 'application/json', 
                responseSchema: templateSchema 
            }
        });
        
        const result = JSON.parse(response.text?.trim() || '{}');
        return result;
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
        5. Use your search tool for recent, relevant info about the prospect's company.
        6. Return **only** the generated email body as a single block of HTML.
    `;
    try {
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { tools: [{googleSearch: {}}] }
        });
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        return { body: text, sources };
    } catch (error) {
        console.error("Error generating workflow email with Gemini API:", error);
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
      2. Use your search tool to find real info about the prospect's company.
      3. Dynamically replace tokens like \`{{recent_achievement}}\` and \`{{specific_pain_point}}\` with personalized content.
      4. Ensure the final output is a natural, compelling HTML email body.
    `;
    try {
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { tools: [{googleSearch: {}}] }
        });
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        return { body: text, sources };
    } catch (error) {
        console.error("Error generating personalized content with Gemini API:", error);
        return { body: "<p>Sorry, there was an error personalizing the content.</p>", sources: [] };
    }
};

export const generateProspectIntelligence = async (prospect: Prospect): Promise<{ intelligence: any; sources: any[] }> => {
    const prompt = `
        Act as a B2B sales intelligence analyst. Use your search tool to find real info and generate a structured JSON profile for:
        - Name: ${prospect.name}
        - Title: ${prospect.title || 'Decision Maker'}
        - Company: ${prospect.company}
        Generate insights, a plausible decision authority score from 1 to 10, and a plausible contact history of 2 interactions.
        Your final output must be a single, valid JSON object with keys: "communicationStyle", "motivations", "painPoints", "recentNews", "companyDescription", "contactHistory", "decisionAuthorityScore". The "recentNews" key must be an array of strings.
    `;
    let responseTextForParsing = '';
    try {
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { tools: [{googleSearch: {}}] },
        });
        
        responseTextForParsing = response.text;
        const intelligence = extractJson(responseTextForParsing);
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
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
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: 'application/json', responseSchema: nextStepsSchema },
        });
        return JSON.parse(response.text.trim());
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
        - Ensure the generated data is consistent (e.g., a startup shouldn't have $500M in revenue).
        - For 'dataConfidenceScore', provide a score between 7 and 10 based on the quality of data.
        - Find a real executive if possible.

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
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { tools: [{googleSearch: {}}] },
        });
        responseTextForParsing = response.text;
        const parsedJson = extractJson(responseTextForParsing);
        const results = Array.isArray(parsedJson) ? parsedJson : parsedJson.results || [];
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        return { results, sources };
    } catch (error) {
        console.error("Error finding companies:", error);
        console.error("Original text that failed to parse in findCompaniesAndExecutives:", responseTextForParsing);
        throw new Error("Failed to generate company and executive data.");
    }
};

export const generateOutreachPlan = async (prospect: ResearchResult): Promise<{ plan: any; sources: any[] }> => {
    const prompt = `Act as a Sales Enablement AI. Create a complete, personalized outreach plan for ${prospect.executiveName} at ${prospect.companyName}. Analyze their website (${prospect.website}) and recent news to infer pain points, then craft talking points, a personalized email, and a 3-message LinkedIn sequence. Return as a single, valid JSON object.`;
    let responseTextForParsing = '';
    try {
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { tools: [{googleSearch: {}}] },
        });
        responseTextForParsing = response.text;
        const plan = extractJson(responseTextForParsing);
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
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
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: 'application/json', responseSchema: summarySchema },
        });
        const result = JSON.parse(response.text.trim());
        return { summary: result.summary, actionItems: Array.isArray(result.actionItems) ? result.actionItems : [] };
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

    // Retry logic for transient network errors (code 6, etc.)
    let retries = 2;
    while (retries > 0) {
        try {
            const ai = getGenAIClient();
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
                config: { responseMimeType: 'application/json', responseSchema: briefingSchema },
            });
            const result = JSON.parse(response.text.trim());
            return { insights: result.insights || [], sources: [] };
        } catch (error) {
            console.error(`Attempt ${3 - retries} failed for dashboard briefing:`, error);
            retries--;
            if (retries === 0) {
                // Graceful fallback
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
        const ai = getGenAIClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
        });
        const text = response.text;
        if (!text) throw new Error("No content generated.");
        return text;
    } catch (error) {
        console.error("Error generating ad-hoc content:", error);
        return "Sorry, there was an error generating the content.";
    }
};
