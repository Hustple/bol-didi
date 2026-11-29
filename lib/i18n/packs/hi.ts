import { isoToUtc } from "../../extract/dates";
import type { Pack } from "../pack";

const ORD = ["", "पहला", "दूसरा", "तीसरा", "चौथा", "पांचवां", "छठा", "सातवां", "आठवां", "नौवां"];
const MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const DAYS = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

const hi: Pack = {
  field: {
    name: "नाम",
    month: "महीना",
    bp: "बी पी",
    weight: "वजन",
    symptoms: "तकलीफ़",
    ifa: "आयरन गोली",
    nextVisit: "अगली जांच",
  },
  symptom: {
    swelling: "सूजन",
    headache: "सिर दर्द",
    blurred_vision: "धुंधला दिखना",
    bleeding: "खून आना",
    fever: "बुखार",
    dizziness: "चक्कर",
    vomiting: "उल्टी",
    abdominal_pain: "पेट दर्द",
  },
  ordinal: (n) => ORD[n] ?? String(n),
  monthOf: (n) => `${ORD[n] ?? n} महीना`,
  kg: (n) => `${n} किलो`,
  ifaTaking: "ले रही हैं",
  ifaNotTaking: "नहीं ले रही हैं",
  noSymptoms: "कोई तकलीफ़ नहीं",
  and: (items) => items.join(" और "),

  sayBp: (sys, dia) => `बी पी ${sys} बटा ${dia}`,
  sayWeight: (kg) => `वजन ${kg} किलो`,
  sayIfa: (taking) => `आयरन की गोली ${taking ? "ले रही हैं" : "नहीं ले रही हैं"}`,
  sayNextVisit: (date) => `अगली जांच ${date}`,
  sayNoSymptoms: "कोई तकलीफ़ नहीं",
  readback: (parts) => `${parts.join(", ")}। सही है?`,
  echo: (parts) => `ठीक है, ${parts.join(", ")}।`,

  ask: {
    name: "किसकी विजिट है? नाम बताइए।",
    month: "कौन सा महीना चल रहा है?",
    bp: "बी पी कितना है?",
    weight: "वजन कितना है?",
    symptoms: "कोई तकलीफ़ है?",
    ifa: "आयरन की गोली ले रही हैं?",
    nextVisit: "अगली जांच की तारीख?",
  },
  notCaught: "साफ़ नहीं सुना।",
  reject: {
    pastDate: "यह तारीख तो निकल चुकी है।",
    farDate: "यह तारीख बहुत दूर है।",
    bp: (sys, dia) => `बी पी ${sys} बटा ${dia} सुना। यह सही नहीं लगता।`,
    month: "महीना एक से नौ के बीच होता है।",
    weight: (kg) => `वजन ${kg} किलो सुना। यह सही नहीं लगता।`,
  },
  say: {
    unclear: "आवाज़ साफ़ नहीं आई। फोन मुंह के पास लाकर दोबारा बोलिए।",
    guided: "कोई बात नहीं। मैं एक एक करके पूछती हूं।",
    whatChange: "क्या बदलना है?",
    whichSymptom: "क्या तकलीफ़ है?",
    yesNo: "सही है? हां या नहीं बोलिए।",
    later: "ठीक है, बाद में भरेंगे।",
    cancelAsk: "यह विजिट रद्द करें? हां या नहीं।",
    cancelled: "विजिट रद्द कर दी।",
    keptGoing: "ठीक है, विजिट जारी है।",
  },
  saved: (name) => (name ? `${name} की विजिट दर्ज हो गई।` : "विजिट दर्ज हो गई।"),
  attention: "ध्यान दें दीदी।",
  alert: {
    bpSevere: () => "बी पी बहुत ज़्यादा है। तुरंत पी एच सी भेजें।",
    bpHighSigns: (signs) => `बी पी ज़्यादा है और ${signs} है। आज ही पी एच सी रेफर करें।`,
    bpHigh: () => "बी पी ज़्यादा है। पी एच सी में जांच कराएं।",
    bleeding: "खून आ रहा है। तुरंत अस्पताल भेजें।",
    fever: "बुखार है। पी एच सी में दिखाएं।",
    ifaMissed: "आयरन की गोली रोज़ लेने को समझाएं।",
  },

  dayWord: { today: "आज", tomorrow: "कल", dayAfter: "परसों" },
  dueNone: (day) => `${day} किसी के घर नहीं जाना है।`,
  dueSome: (day, names) => `${day} ${names.length} घर जाना है। ${names.join(", ")}।`,
  visitsToday: (n) => `आज ${n} विजिट दर्ज हुई हैं।`,

  date: {
    long: (iso) => {
      const d = new Date(isoToUtc(iso));
      return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${DAYS[d.getUTCDay()]}`;
    },
    short: (iso) => {
      const d = new Date(isoToUtc(iso));
      return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
    },
    monthYear: (iso) => {
      const d = new Date(isoToUtc(iso));
      return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    },
  },

  ui: {
    brand: "बोल दीदी",
    tagline: "आशा दीदी का बोलता रजिस्टर",
    changeLanguage: "भाषा बदलें",

    languageApp: "ऐप की भाषा",
    languageAppNote: "स्क्रीन पर सब कुछ इसी भाषा में दिखेगा।",
    languageVoice: "बोलने की भाषा",
    languageVoiceNote: "बोल दीदी इसी भाषा में सुनेगी और जवाब देगी।",
    close: "बंद करें",

    modeBrowser: "ब्राउज़र की आवाज़, किसी की ज़रूरत नहीं",
    modeHosted: "पूरी आवाज़ सेवा",

    visitTitle: "गर्भवती की जांच",
    filled: (n, total) => `${total} में से ${n}`,
    unsure: "जांचें",
    later: "बाद में",
    askingNow: "अभी बताइए",
    recorded: "दर्ज",
    tapToHear: "दोबारा सुनने के लिए दबाएं",
    emptyField: "अभी नहीं बताया",

    youSaid: "आपने कहा",
    appSaid: "बोल दीदी",
    hint: "विजिट वैसे ही बोलिए जैसे अपनी ए एन एम को बताती हैं: नाम, महीना, बी पी, तकलीफ़ और अगली जांच।",

    speakIn: "बोलने की भाषा",
    listening: "सुन रही हूं…",
    thinking: "लिख रही हूं…",
    speaking: "बोल रही हूं। बीच में बोलने के लिए माइक दबाएं।",
    sayVisit: "माइक दबाकर विजिट बोलिए",
    sayYesNo: "माइक दबाकर हां या नहीं बोलिए",
    sayAnswer: "माइक दबाकर जवाब दीजिए",
    replay: "फिर सुनें",
    holdToSpeak: "बोलने के लिए दबाकर रखें",
    stopListening: "सुनना बंद करें",
    typeLabel: "जो बोलतीं, वह लिखिए",
    typePlaceholder: "सुनीता देवी, सातवां महीना, बी पी 150 बटा 95…",
    send: "भेजें",

    tryTitle: "बिना माइक आज़माएं",
    tryNote: "कोई लाइन दबाइए। वह बोलने जैसे ही आगे जाएगी।",
    tryVisit: "सुनीता की विजिट, बी पी ज़्यादा और सूजन",
    tryComplete: "रेखा की विजिट, कुछ भी नहीं छूटा",
    tryQuestion: "पूछिए कल किसके घर जाना है",
    tryYes: "हां कहें",
    tryFixBp: "बी पी ठीक करें",
    tryCancel: "विजिट रद्द करें",
    tryDiscard: "हां, रद्द करें",
    tryKeep: "नहीं, जारी रखें",
    tryAnswer: "सवाल का जवाब",
    tryDontKnow: "बाद में भरें",

    problemBlocked: "माइक की अनुमति नहीं मिली। इस साइट के लिए माइक चालू करें।",
    problemNoMic: "इस फोन में माइक नहीं मिला।",
    problemNetwork: "इंटरनेट नहीं है। सिग्नल आने पर दोबारा बोलिए।",
    problemUnsupported: "इस ब्राउज़र में आवाज़ नहीं पहचानी जाती। Chrome में खोलें, या लिखकर बताएं।",
    problemProvider: "आवाज़ सेवा ने जवाब नहीं दिया। अब ब्राउज़र की आवाज़ से चलेगा।",
    problemLanguage: (language) => `यह ब्राउज़र ${language} नहीं पहचानता। दूसरी भाषा चुनें, या लिखकर बताएं।`,

    refer: "रेफर",
    registersTitle: "रजिस्टर",
    tabAnc: "ए एन सी रजिस्टर",
    tabDue: "आने वाली विजिट",
    tabMonth: "मासिक रिपोर्ट",
    colDate: "तारीख",
    pending: "बाकी",
    yes: "हां",
    no: "नहीं",
    noDate: "तारीख बाकी",
    overdue: (days) => `${days} दिन देर`,
    dueToday: "आज",
    dueTomorrow: "कल",
    reportVisits: "गर्भवती महिलाओं की विजिट",
    reportWomen: "कितनी महिलाएं देखीं",
    reportHighBp: "बी पी ज़्यादा मिला",
    reportReferred: "पी एच सी रेफर किया",
    reportSymptoms: "तकलीफ़ बताई",
    reportNoIron: "आयरन की गोली नहीं ले रही",
    reportIncomplete: "अधूरी एंट्री",

    runningTitle: "यह कैसे चल रहा है",
    stepListen: "सुनना",
    stepUnderstand: "समझना",
    stepSpeak: "बोलना",
    engineBrowserStt: "ब्राउज़र की आवाज़ पहचान",
    engineNoStt: "इस ब्राउज़र में नहीं है",
    engineRules: "कोड में लिखे नियम",
    engineBrowserVoice: "ब्राउज़र की आवाज़",
    engineTextOnly: "सिर्फ़ लिखा हुआ",
    keyNotSet: (provider) => `${provider} की चाबी नहीं डाली गई।`,
    noteHostedStt: "आवाज़ सर्वर से होकर लिखी जाती है।",
    noteClaude: "खाने भरता है। हर नंबर नियमों से दोबारा जांचा जाता है।",
    noteHostedVoice: "जवाब सर्वर की आवाज़ में बोला जाता है।",
    noteUseChrome: "Chrome इस्तेमाल करें, या नमूने की लाइनें।",
    noteNoVoice: (language) => `इस फोन में ${language} आवाज़ नहीं है, इसलिए जवाब लिखकर दिखेंगे।`,
    fineprint:
      "खतरे की चेतावनी कोड में तय सीमाओं से आती है, भाषा मॉडल से कभी नहीं। पांचों महिलाएं काल्पनिक हैं और उनका रिकॉर्ड इसी ब्राउज़र में रहता है।",
    reset: "डेमो रजिस्टर नया करें",
  },

  samples: {
    visit: "सुनीता देवी, सातवां महीना, बीपी 150 बटा 95, पैरों में सूजन, आयरन की गोली नहीं ले रही",
    complete:
      "Rekha Kumari, paanchva mahina, BP 110 by 70, vajan 52 kilo, koi takleef nahi, iron ki goli le rahi hai, agle mangalvar ko dobara jaanch",
    question: "कल किसके घर जाना है?",
    yes: "हां, सही है",
    no: "नहीं",
    fixBp: "नहीं, बीपी 140 बटा 90",
    cancel: "रद्द करो",
    dontKnow: "पता नहीं",
    answer: {
      name: "सुनीता देवी",
      month: "सातवां महीना",
      bp: "120 बटा 80",
      weight: "58 किलो",
      symptoms: "कोई तकलीफ़ नहीं है",
      ifa: "हां, ले रही है",
      nextVisit: "अगले मंगलवार",
    },
  },
};

export default hi;
