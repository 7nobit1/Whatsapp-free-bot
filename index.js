const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');

// 🌟 التعديل هنا: دالة لإرسال الرسائل لـ OpenRouter واستخدام موديل جيميناي المجاني
async function getAIResponse(userText) {
    try {
        // السيرفر هيقرا المفتاح من إعدادات الـ Secrets للأمان
        const apiKey = process.env.OPENROUTER_API_KEY; 
        
        const response = await fetch("https://openrouter.ai", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                "model": "google/gemini-2.5-flash:free", // النسخة المجانية المستقرة لـ Gemini 2.5
                "messages": [
                    { "role": "user", "content": userText }
                ]
            })
        });
        
        const data = await response.json();
        return data.choices[0].message.content;
    } catch (error) {
        console.error("OpenRouter Error:", error);
        return "عذراً، حدث خطأ في معالجة الرد.";
    }
}

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const from = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;

        if (text) {
            // سحب الرد من الذكاء الاصطناعي
            const aiReply = await getAIResponse(text);
            
            // إرسال الرد للعميل علطول
            await sock.sendMessage(from, { text: aiReply });
        }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('🟢 البوت شغال تمام عبر OpenRouter ومستقر!');
        }
    });
}

startBot();
