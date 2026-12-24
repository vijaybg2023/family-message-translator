export type LanguageCode =
  | "ml-IN"
  | "hi-IN"
  | "ta-IN"
  | "te-IN"
  | "kn-IN"
  | "bn-IN"
  | "mr-IN"
  | "gu-IN"
  | "pa-IN"
  | "od-IN";

export type RelativeCopy = {
  title: string;
  play: string;
  playing: string;
  record: string;
  stop: string;
  send: string;
  sending: string;
  sent: string;
  micDenied: string;
  tooLong: string;
  listenFirst: string;
  privacy: string;
  recordingLimit: string;
  stepListen: string;
  stepRecord: string;
  stepSend: string;
  nextListen: string;
  nextRecord: string;
  nextSend: string;
  demoSample: string;
  demoSampleHint: string;
};

export type Language = {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  /** Bulbul v4 Flash persona documented for this language. */
  speaker: string;
  speechLang: string;
  relative: RelativeCopy;
  demoOutbound: string;
  demoReplyNative: string;
  demoReplyEnglish: string;
};

/**
 * Languages offered to the sender.
 *
 * Saaras and Sarvam Translate cover more Indian languages, but Bulbul text to
 * speech currently speaks only these ten Indian languages plus English. The
 * relative has to hear the message, so the picker is limited to languages
 * every product in this flow can handle. Mayura covers the same set and can
 * translate in a colloquial style, which fits a family voice note.
 */
export const LANGUAGES: Language[] = [
  {
    code: "ml-IN",
    englishName: "Malayalam",
    nativeName: "മലയാളം",
    speaker: "nimisha_ml_companion",
    speechLang: "ml-IN",
    relative: {
      title: "നിങ്ങൾക്ക് ഒരു സന്ദേശം",
      play: "സന്ദേശം കേൾക്കുക",
      playing: "കേൾക്കുന്നു…",
      record: "മറുപടി പറയുക",
      stop: "നിർത്തുക",
      send: "മറുപടി അയയ്ക്കുക",
      sending: "അയയ്ക്കുന്നു…",
      sent: "മറുപടി അയച്ചു",
      micDenied: "മൈക്രോഫോൺ അനുമതി വേണം",
      tooLong: "മറുപടി 30 സെക്കൻഡിൽ കുറവായിരിക്കണം",
      listenFirst: "ആദ്യം സന്ദേശം കേൾക്കുക",
      privacy: "ഈ ലിങ്ക് 7 ദിവസം മാത്രം പ്രവർത്തിക്കും.",
      recordingLimit: "റെക്കോർഡിംഗ് 30 സെക്കൻഡിൽ നിർത്തും.",
      stepListen: "1. സന്ദേശം കേൾക്കുക",
      stepRecord: "2. മറുപടി പറയുക",
      stepSend: "3. മറുപടി അയയ്ക്കുക",
      nextListen: "അടുത്തത്: താഴെയുള്ള വലിയ ബട്ടൺ അമർത്തി സന്ദേശം കേൾക്കുക.",
      nextRecord: "അടുത്തത്: മറുപടി പറയുക അമർത്തി സംസാരിക്കുക.",
      nextSend: "അടുത്തത്: മറുപടി അയയ്ക്കുക അമർത്തുക.",
      demoSample: "സാമ്പിൾ മറുപടി ഉപയോഗിക്കുക",
      demoSampleHint: "ഇത് ഡെമോ മാത്രം. ഇത് നിങ്ങളുടെ ശബ്ദമല്ല.",
    },
    demoOutbound:
      "ഞാൻ സുരക്ഷിതമായി വീട്ടിലെത്തി. സമയത്ത് ഭക്ഷണം കഴിക്കണേ. ഞായറാഴ്ച ഞാൻ വിളിക്കാം.",
    demoReplyNative: "നന്നായി. ഞങ്ങൾ സുഖമായിരിക്കുന്നു. ഞായറാഴ്ച വിളിക്കൂ.",
    demoReplyEnglish: "Good. We are doing well. Call on Sunday.",
  },
  {
    code: "hi-IN",
    englishName: "Hindi",
    nativeName: "हिन्दी",
    speaker: "roopa_hi_companion",
    speechLang: "hi-IN",
    relative: {
      title: "आपके लिए एक संदेश",
      play: "संदेश सुनें",
      playing: "सुन रहे हैं…",
      record: "जवाब बोलें",
      stop: "रोकें",
      send: "जवाब भेजें",
      sending: "भेजा जा रहा है…",
      sent: "जवाब भेज दिया गया",
      micDenied: "माइक्रोफ़ोन की अनुमति चाहिए",
      tooLong: "जवाब 30 सेकंड से छोटा रखें",
      listenFirst: "पहले संदेश सुनें",
      privacy: "यह लिंक 7 दिन तक चलेगा।",
      recordingLimit: "रिकॉर्डिंग 30 सेकंड पर रुक जाएगी।",
      stepListen: "1. संदेश सुनें",
      stepRecord: "2. जवाब बोलें",
      stepSend: "3. जवाब भेजें",
      nextListen: "अगला कदम: नीचे वाला बड़ा बटन दबाकर संदेश सुनें।",
      nextRecord: "अगला कदम: जवाब बोलें दबाकर बोलें।",
      nextSend: "अगला कदम: जवाब भेजें दबाएँ।",
      demoSample: "नमूना जवाब इस्तेमाल करें",
      demoSampleHint: "यह केवल डेमो है। यह आपकी आवाज़ नहीं है।",
    },
    demoOutbound:
      "मैं सुरक्षित घर पहुँच गया हूँ। समय पर खाना खाइए। मैं रविवार को फ़ोन करूँगा।",
    demoReplyNative: "अच्छा। हम ठीक हैं। रविवार को फ़ोन करना।",
    demoReplyEnglish: "Good. We are fine. Call on Sunday.",
  },
  {
    code: "ta-IN",
    englishName: "Tamil",
    nativeName: "தமிழ்",
    speaker: "nila_ta_customer",
    speechLang: "ta-IN",
    relative: {
      title: "உங்களுக்கு ஒரு செய்தி",
      play: "செய்தியைக் கேளுங்கள்",
      playing: "கேட்கிறது…",
      record: "பதில் பேசுங்கள்",
      stop: "நிறுத்து",
      send: "பதிலை அனுப்பு",
      sending: "அனுப்புகிறது…",
      sent: "பதில் அனுப்பப்பட்டது",
      micDenied: "மைக்ரோஃபோன் அனுமதி தேவை",
      tooLong: "பதில் 30 வினாடிக்குள் இருக்க வேண்டும்",
      listenFirst: "முதலில் செய்தியைக் கேளுங்கள்",
      privacy: "இந்த இணைப்பு 7 நாட்கள் மட்டும் இயங்கும்.",
      recordingLimit: "பதிவு 30 வினாடியில் நிற்கும்.",
      stepListen: "1. செய்தியைக் கேளுங்கள்",
      stepRecord: "2. பதில் பேசுங்கள்",
      stepSend: "3. பதிலை அனுப்புங்கள்",
      nextListen: "அடுத்தது: கீழே உள்ள பெரிய பொத்தானை அழுத்தி செய்தியைக் கேளுங்கள்.",
      nextRecord: "அடுத்தது: பதில் பேசுங்கள் அழுத்தி பேசுங்கள்.",
      nextSend: "அடுத்தது: பதிலை அனுப்புங்கள் அழுத்துங்கள்.",
      demoSample: "மாதிரி பதிலைப் பயன்படுத்துங்கள்",
      demoSampleHint: "இது டெமோ மட்டும். இது உங்கள் குரல் அல்ல.",
    },
    demoOutbound:
      "நான் பாதுகாப்பாக வீடு வந்துவிட்டேன். சரியான நேரத்தில் சாப்பிடுங்கள். ஞாயிற்றுக்கிழமை அழைக்கிறேன்.",
    demoReplyNative: "நல்லது. நாங்கள் நலமாக இருக்கிறோம். ஞாயிற்றுக்கிழமை அழை.",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
  {
    code: "te-IN",
    englishName: "Telugu",
    nativeName: "తెలుగు",
    speaker: "sravani_te_companion",
    speechLang: "te-IN",
    relative: {
      title: "మీ కోసం ఒక సందేశం",
      play: "సందేశం వినండి",
      playing: "వింటున్నారు…",
      record: "సమాధానం చెప్పండి",
      stop: "ఆపండి",
      send: "సమాధానం పంపండి",
      sending: "పంపుతోంది…",
      sent: "సమాధానం పంపబడింది",
      micDenied: "మైక్రోఫోన్ అనుమతి కావాలి",
      tooLong: "సమాధానం 30 సెకన్లలోపు ఉండాలి",
      listenFirst: "ముందు సందేశం వినండి",
      privacy: "ఈ లింక్ 7 రోజులు మాత్రమే పనిచేస్తుంది.",
      recordingLimit: "రికార్డింగ్ 30 సెకన్లకు ఆగుతుంది.",
      stepListen: "1. సందేశం వినండి",
      stepRecord: "2. సమాధానం చెప్పండి",
      stepSend: "3. సమాధానం పంపండి",
      nextListen: "తర్వాత: కింద ఉన్న పెద్ద బటన్ నొక్కి సందేశం వినండి.",
      nextRecord: "తర్వాత: సమాధానం చెప్పండి నొక్కి మాట్లాడండి.",
      nextSend: "తర్వాత: సమాధానం పంపండి నొక్కండి.",
      demoSample: "నమూనా సమాధానం వాడండి",
      demoSampleHint: "ఇది డెమో మాత్రమే. ఇది మీ గొంతు కాదు.",
    },
    demoOutbound:
      "నేను క్షేమంగా ఇంటికి చేరాను. సమయానికి భోజనం చేయండి. ఆదివారం ఫోన్ చేస్తాను.",
    demoReplyNative: "బాగుంది. మేము క్షేమంగా ఉన్నాము. ఆదివారం ఫోన్ చేయి.",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
  {
    code: "kn-IN",
    englishName: "Kannada",
    nativeName: "ಕನ್ನಡ",
    speaker: "chaitra_kn_conversation",
    speechLang: "kn-IN",
    relative: {
      title: "ನಿಮಗೆ ಒಂದು ಸಂದೇಶ",
      play: "ಸಂದೇಶ ಕೇಳಿ",
      playing: "ಕೇಳುತ್ತಿದೆ…",
      record: "ಉತ್ತರ ಹೇಳಿ",
      stop: "ನಿಲ್ಲಿಸಿ",
      send: "ಉತ್ತರ ಕಳುಹಿಸಿ",
      sending: "ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…",
      sent: "ಉತ್ತರ ಕಳುಹಿಸಲಾಗಿದೆ",
      micDenied: "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಬೇಕು",
      tooLong: "ಉತ್ತರ 30 ಸೆಕೆಂಡುಗಳ ಒಳಗೆ ಇರಬೇಕು",
      listenFirst: "ಮೊದಲು ಸಂದೇಶ ಕೇಳಿ",
      privacy: "ಈ ಲಿಂಕ್ 7 ದಿನ ಮಾತ್ರ ಕೆಲಸ ಮಾಡುತ್ತದೆ.",
      recordingLimit: "ರೆಕಾರ್ಡಿಂಗ್ 30 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ನಿಲ್ಲುತ್ತದೆ.",
      stepListen: "1. ಸಂದೇಶ ಕೇಳಿ",
      stepRecord: "2. ಉತ್ತರ ಹೇಳಿ",
      stepSend: "3. ಉತ್ತರ ಕಳುಹಿಸಿ",
      nextListen: "ಮುಂದೆ: ಕೆಳಗಿನ ದೊಡ್ಡ ಗುಂಡಿ ಒತ್ತಿ ಸಂದೇಶ ಕೇಳಿ.",
      nextRecord: "ಮುಂದೆ: ಉತ್ತರ ಹೇಳಿ ಒತ್ತಿ ಮಾತನಾಡಿ.",
      nextSend: "ಮುಂದೆ: ಉತ್ತರ ಕಳುಹಿಸಿ ಒತ್ತಿ.",
      demoSample: "ಮಾದರಿ ಉತ್ತರ ಬಳಸಿ",
      demoSampleHint: "ಇದು ಡೆಮೊ ಮಾತ್ರ. ಇದು ನಿಮ್ಮ ಧ್ವನಿ ಅಲ್ಲ.",
    },
    demoOutbound:
      "ನಾನು ಸುರಕ್ಷಿತವಾಗಿ ಮನೆ ತಲುಪಿದ್ದೇನೆ. ಸಮಯಕ್ಕೆ ಊಟ ಮಾಡಿ. ಭಾನುವಾರ ಕರೆ ಮಾಡುತ್ತೇನೆ.",
    demoReplyNative: "ಒಳ್ಳೆಯದು. ನಾವು ಚೆನ್ನಾಗಿದ್ದೇವೆ. ಭಾನುವಾರ ಕರೆ ಮಾಡು.",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
  {
    code: "bn-IN",
    englishName: "Bengali",
    nativeName: "বাংলা",
    speaker: "roopa_bn_conversational",
    speechLang: "bn-IN",
    relative: {
      title: "আপনার জন্য একটি বার্তা",
      play: "বার্তা শুনুন",
      playing: "শোনা হচ্ছে…",
      record: "উত্তর বলুন",
      stop: "থামুন",
      send: "উত্তর পাঠান",
      sending: "পাঠানো হচ্ছে…",
      sent: "উত্তর পাঠানো হয়েছে",
      micDenied: "মাইক্রোফোনের অনুমতি লাগবে",
      tooLong: "উত্তর ৩০ সেকেন্ডের মধ্যে রাখুন",
      listenFirst: "আগে বার্তা শুনুন",
      privacy: "এই লিঙ্ক ৭ দিন চলবে।",
      recordingLimit: "রেকর্ডিং ৩০ সেকেন্ডে থেমে যাবে।",
      stepListen: "১. বার্তা শুনুন",
      stepRecord: "২. উত্তর বলুন",
      stepSend: "৩. উত্তর পাঠান",
      nextListen: "পরের ধাপ: নিচের বড় বোতাম চেপে বার্তা শুনুন।",
      nextRecord: "পরের ধাপ: উত্তর বলুন চেপে কথা বলুন।",
      nextSend: "পরের ধাপ: উত্তর পাঠান চাপুন।",
      demoSample: "নমুনা উত্তর ব্যবহার করুন",
      demoSampleHint: "এটি শুধু ডেমো। এটি আপনার কণ্ঠ নয়।",
    },
    demoOutbound:
      "আমি নিরাপদে বাড়ি পৌঁছেছি। সময়মতো খাবার খান। রবিবার ফোন করব।",
    demoReplyNative: "ভালো। আমরা ভালো আছি। রবিবার ফোন কোরো।",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
  {
    code: "mr-IN",
    englishName: "Marathi",
    nativeName: "मराठी",
    speaker: "ishita_mr_conversational",
    speechLang: "mr-IN",
    relative: {
      title: "तुमच्यासाठी एक संदेश",
      play: "संदेश ऐका",
      playing: "ऐकत आहे…",
      record: "उत्तर बोला",
      stop: "थांबवा",
      send: "उत्तर पाठवा",
      sending: "पाठवत आहे…",
      sent: "उत्तर पाठवले",
      micDenied: "मायक्रोफोनची परवानगी हवी",
      tooLong: "उत्तर ३० सेकंदांपेक्षा छोटे ठेवा",
      listenFirst: "आधी संदेश ऐका",
      privacy: "ही लिंक ७ दिवस चालेल.",
      recordingLimit: "रेकॉर्डिंग ३० सेकंदांनी थांबेल.",
      stepListen: "१. संदेश ऐका",
      stepRecord: "२. उत्तर बोला",
      stepSend: "३. उत्तर पाठवा",
      nextListen: "पुढे: खालचे मोठे बटण दाबून संदेश ऐका.",
      nextRecord: "पुढे: उत्तर बोला दाबून बोला.",
      nextSend: "पुढे: उत्तर पाठवा दाबा.",
      demoSample: "नमुना उत्तर वापरा",
      demoSampleHint: "हे फक्त डेमो आहे. हा तुमचा आवाज नाही.",
    },
    demoOutbound:
      "मी सुरक्षित घरी पोहोचलो आहे. वेळेवर जेवा. मी रविवारी फोन करेन.",
    demoReplyNative: "छान. आम्ही ठीक आहोत. रविवारी फोन कर.",
    demoReplyEnglish: "Good. We are fine. Call on Sunday.",
  },
  {
    code: "gu-IN",
    englishName: "Gujarati",
    nativeName: "ગુજરાતી",
    speaker: "pooja_gu_conversational",
    speechLang: "gu-IN",
    relative: {
      title: "તમારા માટે એક સંદેશ",
      play: "સંદેશ સાંભળો",
      playing: "સાંભળી રહ્યા છો…",
      record: "જવાબ બોલો",
      stop: "અટકાવો",
      send: "જવાબ મોકલો",
      sending: "મોકલી રહ્યા છીએ…",
      sent: "જવાબ મોકલાયો",
      micDenied: "માઇક્રોફોનની પરવાનગી જોઈએ",
      tooLong: "જવાબ ૩૦ સેકન્ડથી ટૂંકો રાખો",
      listenFirst: "પહેલા સંદેશ સાંભળો",
      privacy: "આ લિંક ૭ દિવસ ચાલશે.",
      recordingLimit: "રેકોર્ડિંગ ૩૦ સેકન્ડે અટકશે.",
      stepListen: "૧. સંદેશ સાંભળો",
      stepRecord: "૨. જવાબ બોલો",
      stepSend: "૩. જવાબ મોકલો",
      nextListen: "પછી: નીચેનું મોટું બટન દબાવીને સંદેશ સાંભળો.",
      nextRecord: "પછી: જવાબ બોલો દબાવીને બોલો.",
      nextSend: "પછી: જવાબ મોકલો દબાવો.",
      demoSample: "નમૂના જવાબ વાપરો",
      demoSampleHint: "આ ફક્ત ડેમો છે. આ તમારો અવાજ નથી.",
    },
    demoOutbound:
      "હું સુરક્ષિત રીતે ઘરે પહોંચી ગયો છું. સમયસર જમજો. હું રવિવારે ફોન કરીશ.",
    demoReplyNative: "સારું. અમે મજામાં છીએ. રવિવારે ફોન કરજે.",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
  {
    code: "pa-IN",
    englishName: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    speaker: "anand_pa_conversation",
    speechLang: "pa-IN",
    relative: {
      title: "ਤੁਹਾਡੇ ਲਈ ਇੱਕ ਸੁਨੇਹਾ",
      play: "ਸੁਨੇਹਾ ਸੁਣੋ",
      playing: "ਸੁਣ ਰਹੇ ਹੋ…",
      record: "ਜਵਾਬ ਬੋਲੋ",
      stop: "ਰੋਕੋ",
      send: "ਜਵਾਬ ਭੇਜੋ",
      sending: "ਭੇਜਿਆ ਜਾ ਰਿਹਾ ਹੈ…",
      sent: "ਜਵਾਬ ਭੇਜ ਦਿੱਤਾ ਗਿਆ",
      micDenied: "ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਦੀ ਇਜਾਜ਼ਤ ਚਾਹੀਦੀ ਹੈ",
      tooLong: "ਜਵਾਬ 30 ਸਕਿੰਟ ਤੋਂ ਛੋਟਾ ਰੱਖੋ",
      listenFirst: "ਪਹਿਲਾਂ ਸੁਨੇਹਾ ਸੁਣੋ",
      privacy: "ਇਹ ਲਿੰਕ 7 ਦਿਨ ਚੱਲੇਗਾ।",
      recordingLimit: "ਰਿਕਾਰਡਿੰਗ 30 ਸਕਿੰਟਾਂ ਤੇ ਰੁਕ ਜਾਵੇਗੀ।",
      stepListen: "1. ਸੁਨੇਹਾ ਸੁਣੋ",
      stepRecord: "2. ਜਵਾਬ ਬੋਲੋ",
      stepSend: "3. ਜਵਾਬ ਭੇਜੋ",
      nextListen: "ਅਗਲਾ ਕਦਮ: ਹੇਠਾਂ ਵਾਲਾ ਵੱਡਾ ਬਟਨ ਦਬਾ ਕੇ ਸੁਨੇਹਾ ਸੁਣੋ।",
      nextRecord: "ਅਗਲਾ ਕਦਮ: ਜਵਾਬ ਬੋਲੋ ਦਬਾ ਕੇ ਬੋਲੋ।",
      nextSend: "ਅਗਲਾ ਕਦਮ: ਜਵਾਬ ਭੇਜੋ ਦਬਾਓ।",
      demoSample: "ਨਮੂਨਾ ਜਵਾਬ ਵਰਤੋ",
      demoSampleHint: "ਇਹ ਸਿਰਫ਼ ਡੈਮੋ ਹੈ। ਇਹ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਨਹੀਂ ਹੈ।",
    },
    demoOutbound:
      "ਮੈਂ ਸੁਰੱਖਿਅਤ ਘਰ ਪਹੁੰਚ ਗਿਆ ਹਾਂ। ਸਮੇਂ ਸਿਰ ਖਾਣਾ ਖਾਓ। ਮੈਂ ਐਤਵਾਰ ਨੂੰ ਫ਼ੋਨ ਕਰਾਂਗਾ।",
    demoReplyNative: "ਚੰਗਾ। ਅਸੀਂ ਠੀਕ ਹਾਂ। ਐਤਵਾਰ ਨੂੰ ਫ਼ੋਨ ਕਰੀਂ।",
    demoReplyEnglish: "Good. We are fine. Call on Sunday.",
  },
  {
    code: "od-IN",
    englishName: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    speaker: "rashmita_or_companion",
    speechLang: "or-IN",
    relative: {
      title: "ଆପଣଙ୍କ ପାଇଁ ଏକ ବାର୍ତ୍ତା",
      play: "ବାର୍ତ୍ତା ଶୁଣନ୍ତୁ",
      playing: "ଶୁଣୁଛନ୍ତି…",
      record: "ଉତ୍ତର କୁହନ୍ତୁ",
      stop: "ବନ୍ଦ କରନ୍ତୁ",
      send: "ଉତ୍ତର ପଠାନ୍ତୁ",
      sending: "ପଠାଯାଉଛି…",
      sent: "ଉତ୍ତର ପଠାଗଲା",
      micDenied: "ମାଇକ୍ରୋଫୋନ ଅନୁମତି ଦରକାର",
      tooLong: "ଉତ୍ତର ୩୦ ସେକେଣ୍ଡରୁ କମ ରଖନ୍ତୁ",
      listenFirst: "ପ୍ରଥମେ ବାର୍ତ୍ତା ଶୁଣନ୍ତୁ",
      privacy: "ଏହି ଲିଙ୍କ ୭ ଦିନ ଚାଲିବ।",
      recordingLimit: "ରେକର୍ଡିଂ ୩୦ ସେକେଣ୍ଡରେ ବନ୍ଦ ହେବ।",
      stepListen: "୧. ବାର୍ତ୍ତା ଶୁଣନ୍ତୁ",
      stepRecord: "୨. ଉତ୍ତର କୁହନ୍ତୁ",
      stepSend: "୩. ଉତ୍ତର ପଠାନ୍ତୁ",
      nextListen: "ପରବର୍ତ୍ତୀ: ତଳ ବଡ଼ ବଟନ୍ ଦବାଇ ବାର୍ତ୍ତା ଶୁଣନ୍ତୁ।",
      nextRecord: "ପରବର୍ତ୍ତୀ: ଉତ୍ତର କୁହନ୍ତୁ ଦବାଇ କୁହନ୍ତୁ।",
      nextSend: "ପରବର୍ତ୍ତୀ: ଉତ୍ତର ପଠାନ୍ତୁ ଦବାନ୍ତୁ।",
      demoSample: "ନମୁନା ଉତ୍ତର ବ୍ୟବହାର କରନ୍ତୁ",
      demoSampleHint: "ଏହା କେବଳ ଡେମୋ। ଏହା ଆପଣଙ୍କ ସ୍ୱର ନୁହେଁ।",
    },
    demoOutbound:
      "ମୁଁ ନିରାପଦରେ ଘରେ ପହଞ୍ଛିଛି। ସମୟରେ ଖାଆନ୍ତୁ। ମୁଁ ରବିବାର ଫୋନ କରିବି।",
    demoReplyNative: "ଭଲ। ଆମେ ଭଲ ଅଛୁ। ରବିବାର ଫୋନ କର।",
    demoReplyEnglish: "Good. We are well. Call on Sunday.",
  },
];

export const DEFAULT_LANGUAGE: LanguageCode = "ml-IN";

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function getLanguage(code: string): Language {
  const language = LANGUAGES.find((item) => item.code === code);
  if (!language) {
    throw new Error("Unsupported language");
  }
  return language;
}

export const DEMO_ENGLISH_TRANSCRIPT =
  "I reached home safely. Please eat on time. I will call you on Sunday.";

export const DEMO_SUMMARY =
  "They said the family is doing well and asked you to call on Sunday.";

export const DEMO_QUESTIONS = [
  "What time on Sunday is good for a call?",
  "Did everyone eat on time today?",
  "Is there anything they want you to bring up on that call?",
];
