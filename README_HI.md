# Power of Audience — Phase 1 Starter

यह शुरुआती React + Vite प्रोजेक्ट है। इसमें:
- English default और Hindi language toggle
- Black / Red बेसिक UI
- Supabase Google OAuth का शुरुआती frontend integration

## चलाने के लिए
1. Node.js install करें।
2. इस folder में terminal खोलें।
3. `npm install`
4. `.env.example` की कॉपी `.env` नाम से बनाएं।
5. Supabase Project URL और Publishable Key भरें।
6. `npm run dev`

## जरूरी सुरक्षा
- Supabase Secret / service_role key को frontend में कभी न डालें।
- Google OAuth Client Secret को केवल Supabase Dashboard के Google Provider settings में रखें।
- Supabase Auth URL Configuration में अपनी deployed app URL और local development URL सही से configure करें।
- Production से पहले database RLS policies और OAuth redirect settings की जाँच जरूरी है।

## अभी क्या शामिल नहीं है
यह Phase 1 starter है, पूरा video platform नहीं। अभी video upload/streaming, admin approval, comments, follow system, moderation और monetization लागू नहीं हैं। इनके लिए backend, storage/video hosting और security rules अलग से बनाने होंगे।
