const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { GoogleGenAI } = require('@google/genai');
const qrcode = require('qrcode-terminal');

// تفعيل ذكاء جيميناي بمفتاح الـ API بتاعك
// الكود هيقرأ المفتاح تلقائياً من إعدادات السيرفر للأمان
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startBot() {
    // حفظ جلسة تسجيل الدخول عشان ما تمسحش الـ QR كل شوية
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true // هيطبع الـ QR في شاشة السيرفر
    });

    sock.ev.on('creds.update', saveCreds);

    // استقبال الرسائل الجديدة
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return; // تجاهل رسائل البوت نفسه

        const from = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;

        if (text) {
            try {
                // إرسال الرسالة لـ Gemini 2.5 والحصول على الرد الخام
                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: text,
                });

                // إرسال الرد مباشرة للعميل على الواتساب دون الحاجة لحفظ رقمه
                await sock.sendMessage(from, { text: response.text });
            } catch (error) {
                console.error("Gemini Error:", error);
            }
        }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot(); // إعادة الاتصال تلقائياً لو السيرفر فصل
        } else if (connection === 'open') {
            console.log('🟢 البوت اشتغل تمام ومتصل بالواتساب حالياً!');
        }
    });
}

startBot();
