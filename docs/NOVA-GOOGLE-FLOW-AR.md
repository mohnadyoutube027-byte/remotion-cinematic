# NOVA VIDEO STUDIO — Google Flow / Gemini
مساران مستقلان: Flow اليدوي يستعمل رصيد حسابك، وGemini API اختياري بفوترة منفصلة. لا نسحب ملفات الحساب ولا نستخدم جلسات تسجيل الدخول أو cookies.
## مسار Flow (بلا مفتاح API)
1. من جذر المستودع: `node scripts/nova-google.mjs prompts examples/nova-google-flow/storyboard.json flow-prompts.txt ar`.
2. افتح https://flow.google.com/ وانسخ مشهدًا واحدًا في كل مرة؛ اختر 9:16 ونتيجة واحدة، وأرفق صورة الهاتف نفسها كمرجع. راجع التكلفة في Flow قبل التوليد. المدد في البرومبت أهداف وليست ضمانًا.
3. نزّل MP4 وضعها بجوار manifest.json بأسماء scene-01.mp4 إلخ؛ عدّل ترتيب clips حسب المطلوب. لا ترفع مقاطع خاصة إلى المستودع العام. استخدم نسخة محلية خارج Git.
4. شغّل `node scripts/nova-google.mjs montage examples/nova-google-flow/manifest.json`. يتطلب Node 20+ وFFmpeg/ffprobe. ينسق المقاطع إلى 30fps، 9:16 مع حواف سوداء عند الحاجة، ويحتفظ بالصوت أو يضيف مسارًا صامتًا. يدعم 720p و1080p و4k (رفع الدقة لا يعني إضافة تفاصيل). خيار voice في manifest يشير إلى تسجيل صوتي محلي بديل؛ يستبدل صوت المقاطع، لا يمزجه. المدة النهائية مجموع المدد الفعلية، ليست بالضرورة 60 ثانية. لا يستبدل ملف إخراج موجودًا.
## Gemini API (اختياري)
أنشئ مفتاحًا من https://aistudio.google.com/apikey واحفظه محليًا في GEMINI_API_KEY، لا في Git. بعد مراجعة الفوترة اضبط NOVA_ALLOW_PAID_GOOGLE=1. لا يجري أي اتصال مدفوع افتراضيًا.
- `node scripts/nova-google.mjs plan "NOVA VPN" storyboard.json`
- `node scripts/nova-google.mjs prompts storyboard.json prompts.txt ar`
- `node scripts/nova-google.mjs clip storyboard.json 1 scene-01.mp4 ar`
- أضف المقاطع إلى manifest واستعمل montage. اختر en لإنتاج النسخة الإنجليزية.
محرك النص الافتراضي gemini-helium قابل للتغيير عبر NOVA_GOOGLE_TEXT_MODEL؛ محرك الفيديو gemini-omni-1.2-flash. طلب واحد لكل مشهد، دون إعادة محاولة تلقائية أو استهلاك جماعي للرصيد. لا ندعي اتصالًا مباشرًا بـ Flow أو دعم Veo Preview الذي توقف في Gemini API. لم يتم اختبار API حيًا بدون مفتاح وفوترة.
## اختبارات
`node --test scripts/nova-google.test.mjs` — عينات اصطناعية بلا شبكة للتحقق من الدمج والصوت والدقة؛ لا تعني اختبار جودة فيديو حقيقي أو صوت عربي مولّد.
Google docs: https://aistudio.google.com/docs/omni ؛ https://support.google.com/flow/answer/16935308
