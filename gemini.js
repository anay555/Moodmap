window.analyzeMoodPatterns = async function(moodHistory, calendarEvents) {
    const GEMINI_API_KEY = window.CONFIG.GEMINI_API_KEY;
    
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
        // Return dummy data immediately without hitting API
        return generateFallbackResponse();
    }

    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const prompt = `You are an energy and productivity coach. Analyze this user's mood history: ${JSON.stringify(moodHistory)}. 
Their calendar today has these events: ${JSON.stringify(calendarEvents)}.
Identify:
1. Their peak energy hours (when energy is consistently 4-5)
2. Their low energy patterns (when energy is consistently 1-2)  
3. Any day-of-week patterns
4. Which of today's events might be misscheduled based on their energy patterns
5. One specific, actionable recommendation for today
Return response strictly as a JSON object with keys: 
"peakHours" (string), 
"lowHours" (string), 
"patterns" (string), 
"mismatchedEvents" (array of objects, where each object has: "eventId" (string), "title" (string), "reason" (string), "suggestedNewStart" (proper ISO 8601 date string for today), "suggestedNewEnd" (proper ISO 8601 date string for today)), 
"todayTip" (string). 
Do not include Markdown blocks.`;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }],
                generationConfig: {
                    responseMimeType: "application/json"
                }
            })
        });

        if (!response.ok) {
            throw new Error(`Gemini API Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        
        // Extract the text response
        let textResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (!textResult) {
            throw new Error('Invalid response structure from Gemini API');
        }

        // Clean up markdown markers if any exist despite instructions
        textResult = textResult.replace(/```json/gi, '').replace(/```/g, '').trim();

        const jsonResult = JSON.parse(textResult);
        return jsonResult;

    } catch (error) {
        console.error('Error analyzing mood patterns with Gemini:', error);
        return generateFallbackResponse();
    }
};

window.generateWeeklyCoaching = async function(stats) {
    const GEMINI_API_KEY = window.CONFIG.GEMINI_API_KEY;
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'YOUR_GEMINI_API_KEY_HERE') {
        return { coaching: "Set your Gemini API key in app.js to unlock personalized AI coaching!" };
    }

    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    
    const prompt = `You are a health and productivity coach. Based on the user's weekly energy metrics below, provide exactly one encouraging, specific paragraph of personalized coaching advice. Do not exceed one paragraph.
Metrics: ${JSON.stringify(stats)}
Return the response strictly as a JSON object with a single key: "coaching" (string).`;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }],
                generationConfig: {
                    responseMimeType: "application/json"
                }
            })
        });

        if (!response.ok) throw new Error("API call failed");

        const data = await response.json();
        let textResult = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!textResult) throw new Error("Invalid structure");
        
        textResult = textResult.replace(/```json/gi, '').replace(/```/g, '').trim();
        return JSON.parse(textResult);

    } catch (e) {
        console.error("Gemini Weekly Coach Error:", e);
        return { coaching: "We couldn't generate your coaching advice right now. Try focusing on your strongest recharge zones!" };
    }
};

function generateFallbackResponse() {
    return {
        peakHours: "Unable to determine (API unavailable)",
        lowHours: "Unable to determine (API unavailable)",
        patterns: "We couldn't analyze your patterns right now due to a network or API issue.",
        mismatchedEvents: [],  // must be an array — calendar.js calls .forEach() on this
        todayTip: "Listen to your body today — take breaks when needed, even without our AI insights."
    };
}
