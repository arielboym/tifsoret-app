// קובץ זה הוא "פונקציית שרת" (Serverless Function) שרצה על נטלייפי
// הוא משמש כמתווך מאובטח בין האתר שלך לבין ה-API של גוגל

// ייבוא של ספריית fetch אם היא לא קיימת בסביבה (נטלייפי תומך בה, אבל זה נוהג טוב)
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

exports.handler = async function(event, context) {
    // 1. קבל את מפתח ה-API הסודי שהגדרת בנטלייפי
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

    // 2. בדוק אם המפתח קיים (חשוב לאבטחה)
    if (!GEMINI_API_KEY) {
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'מפתח API של גמיני לא הוגדר בשרת.' })
        };
    }

    // 3. קבל את הבקשה שהמשתמש שלח מהאתר
    let userPrompt;
    try {
        const body = JSON.parse(event.body);
        userPrompt = body.prompt;
    } catch (e) {
        return { statusCode: 400, body: JSON.stringify({ error: 'בקשה לא תקינה.' }) };
    }

    if (!userPrompt) {
        return { statusCode: 400, body: JSON.stringify({ error: 'לא נשלחה בקשה מהמשתמש.' }) };
    }

    // 4. בנה את הבקשה לגוגל ג'מיני
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;
    
    // הנחיה מפורטת יותר ל-AI כדי לקבל תוצאה טובה יותר
    const fullPrompt = `Based on the user request "${userPrompt}", generate a comma-separated list of relevant Hebrew words. The list should contain only Hebrew words, separated by commas, with no extra text, numbering, or explanations. For example: מילה1,מילה2,מילה3`;

    const requestBody = {
        "contents": [{
            "parts": [{
                "text": fullPrompt
            }]
        }],
        "generationConfig": {
            "temperature": 0.7,
            "topK": 1,
            "topP": 1,
            "maxOutputTokens": 2048,
        }
    };

    // 5. שלח את הבקשה לגוגל והמתן לתשובה
    try {
        const geminiResponse = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
        });

        const data = await geminiResponse.json();

        // אם גוגל החזיר שגיאה
        if (!geminiResponse.ok || !data.candidates || data.candidates.length === 0) {
            console.error('שגיאה מה-API של גמיני:', data);
            return {
                statusCode: 500,
                body: JSON.stringify({ error: 'שגיאה בקבלת נתונים מגמיני.' })
            };
        }

        // 6. חלץ את רשימת המילים מהתשובה המורכבת של גוגל
        const generatedText = data.candidates[0].content.parts[0].text;
        
        // נקה את הטקסט למקרה שג'מיני הוסיף רווחים או תווים מיותרים
        const cleanWords = generatedText.trim();

        // 7. שלח את התשובה הנקייה בחזרה לאתר שלך
        return {
            statusCode: 200,
            body: JSON.stringify({ words: cleanWords }) // החזרת התוצאה בפורמט שהאתר מצפה לו
        };

    } catch (error) {
        console.error("שגיאה כללית בפונקציית השרת:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'אירעה שגיאה בשרת. נסה שוב מאוחר יותר.' })
        };
    }
};