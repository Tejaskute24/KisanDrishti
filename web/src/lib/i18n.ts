import type { Lang } from "./types";

export interface Dictionary {
  appName: string;
  // Landing
  landHow: string;
  landTry: string;
  landOrg: string;
  landSignIn: string;
  landEyebrow: string;
  landHeroLine1: string;
  landHeroLine2: string;
  landHeroDesc: string;
  landStartFarmer: string;
  landOrgSignIn: string;
  landDrag: string;
  landPause: string;
  landPlay: string;
  landStoryEyebrow: string;
  landStoryTitle: string;
  landTryEyebrow: string;
  landTryTitle: string;
  landOrgEyebrow: string;
  landOrgTitle1: string;
  landOrgTitle2: string;
  landOrgDesc: string;
  landPreviewDash: string;
  landSourcesTitle: string;
  landSourcesDesc: string;
  landKvkHelp: string;
  // Auth
  farmerTab: string;
  orgTab: string;
  getStarted: string;
  welcomeBack: string;
  chooseLang: string;
  chooseDistrict: string;
  startBtn: string;
  deviceNotice: string;
  email: string;
  password: string;
  signIn: string;
  signingIn: string;
  badCreds: string;
  rateLimited: string;
  // Nav
  navHome: string;
  navAsk: string;
  navQuickCheck: string;
  navFields: string;
  navLots: string;
  navKvk: string;
  navSignOut: string;
  navOverview: string;
  navSharedLots: string;
  navMembers: string;
  // Home
  canISpray: string;
  tapToAsk: string;
  typeQuestion: string;
  todayNoAlerts: string;
  myFields: string;
  viewAll: string;
  noSpraysRecorded: string;
  readyAfter: string;
  noFieldsYet: string;
  addField: string;
  // Ask & Verdicts
  askEyebrow: string;
  askTitle: string;
  listening: string;
  stopListening: string;
  orTypeQuestion: string;
  enterCropAndProduct: string;
  coverageNote: string;
  typeTitle: string;
  cropAndProduct: string;
  typeHint: string;
  checkProduct: string;
  useVoice: string;
  checkTitle: string;
  yourQuestion: string;
  yesRight: string;
  noChange: string;
  startAgain: string;
  whichPest: string;
  whichFormulation: string;
  matchPacket: string;
  mixingNotChecked: string;
  mixingDesc: string;
  packetPhoto: string;
  comingSoon: string;
  packetDesc: string;
  skip: string;
  checking: string;
  cancel: string;
  labelResult: string;
  registeredTitle: string;
  bannedTitle: string;
  restrictedTitle: string;
  notApprovedTitle: string;
  unknownTitle: string;
  approxDose: string;
  labelText: string;
  waitingPeriod: string;
  waitingUnknown: string;
  days: string;
  logSpray: string;
  listen: string;
  stopAudio: string;
  askKvk: string;
  alreadySprayed: string;
  editAnswers: string;
  askAnother: string;
  quickCheckTitle: string;
  quickCheckNote: string;
  checkLabel: string;
  sampleResult: string;
  // Fields / Log / Harvest
  fieldName: string;
  areaAcres: string;
  saveField: string;
  sprayLog: string;
  cropSeasons: string;
  currentSeason: string;
  harvestReadiness: string;
  view: string;
  startNewSeason: string;
  newCrop: string;
  closeSeasonQ: string;
  keepSeason: string;
  field: string;
  product: string;
  sprayDate: string;
  chooseTodayOrEarlier: string;
  saveSpray: string;
  markMistake: string;
  markedMistake: string;
  keepEntry: string;
  cannotGiveDate: string;
  rulesChangedTitle: string;
  recheckUnavailableTitle: string;
  recheckUnavailableDesc: string;
  tryAgain: string;
  viewSprayLog: string;
  // Alerts / Help
  alerts: string;
  districtTab: string;
  mySpraysTab: string;
  noCurrentBulletins: string;
  changeDistrict: string;
  englishOnlyNote: string;
  kvkHelp: string;
  localSupport: string;
  callKvk: string;
  kvkReadyTip: string;
  // Lots
  myLots: string;
  sharedWith: string;
  privateLabel: string;
  createLot: string;
  fieldAndSeason: string;
  weightKg: string;
  previewRecord: string;
  freezeNote: string;
  createPrivateLot: string;
  lotDetails: string;
  shareAnother: string;
  withdrawAccess: string;
  shareLot: string;
  keepPrivate: string;
  accessWithdrawn: string;
  backToLots: string;
  // Join & Settings
  membership: string;
  joinTitle: string;
  joinCode: string;
  joinHint: string;
  joinBtn: string;
  settings: string;
  language: string;
  district: string;
  saveChanges: string;
  saved: string;
  deleteAccount: string;
  reviewChoice: string;
  deleteWarn: string;
  continueBtn: string;
  keepAccount: string;
  cannotUndo: string;
  permanentlyDelete: string;
  // Org & Badges
  overview: string;
  sharedLots: string;
  members: string;
  readyThisWeek: string;
  flagged: string;
  cannotVerify: string;
  waiting: string;
  waitingPeriodOver: string;
  lotId: string;
  crop: string;
  weight: string;
  status: string;
  search: string;
  allDistricts: string;
  allStatuses: string;
  whenShared: string;
  now: string;
  sprayEntries: string;
  safetyDisclaimer: string;
  memberId: string;
  joined: string;
  date: string;
  currentStatus: string;
  errorGeneric: string;
}

const EN: Dictionary = {
  appName: "Kisan Drishti",
  landHow: "How it works",
  landTry: "Try a check",
  landOrg: "For organisations",
  landSignIn: "Sign in →",
  landEyebrow: "MAHARASHTRA　 /　 FIELD GUIDE",
  landHeroLine1: "Check before",
  landHeroLine2: "you spray.",
  landHeroDesc:
    "Ask in Marathi, Hindi or English. Check the verified list for your crop and see when you can harvest.",
  landStartFarmer: "Start as a farmer",
  landOrgSignIn: "FPO or buyer sign in",
  landDrag: "Drag to rotate",
  landPause: "Pause motion",
  landPlay: "Play motion",
  landStoryEyebrow: "In the field",
  landStoryTitle: "From the first question to harvest.",
  landTryEyebrow: "Interactive example · Sample data",
  landTryTitle: "Check a label",
  landOrgEyebrow: "For FPOs and buyers",
  landOrgTitle1: "Your record.",
  landOrgTitle2: "Your choice.",
  landOrgDesc:
    "Share a lot’s spray history with a buyer or FPO you choose. Withdraw access whenever you want.",
  landPreviewDash: "Preview the dashboard →",
  landSourcesTitle: "Where the answers come from",
  landSourcesDesc:
    "Verified uses cover onion and soybean only. Ban checks can apply to other crops.",
  landKvkHelp: "KVK help →",
  farmerTab: "Farmer",
  orgTab: "FPO or buyer",
  getStarted: "Get started",
  welcomeBack: "Welcome back",
  chooseLang: "Choose language",
  chooseDistrict: "Choose district",
  startBtn: "Start",
  deviceNotice:
    "This account stays on this device. Clearing browser data can make you lose access to it.",
  email: "Email",
  password: "Password",
  signIn: "Sign in",
  signingIn: "Signing in…",
  badCreds: "Email or password is not correct.",
  rateLimited: "Too many tries. Wait 15 minutes.",
  navHome: "Home",
  navAsk: "Ask",
  navQuickCheck: "Quick label check",
  navFields: "Fields",
  navLots: "Lots",
  navKvk: "KVK help",
  navSignOut: "Sign out",
  navOverview: "Overview",
  navSharedLots: "Shared lots",
  navMembers: "Members",
  canISpray: "Can I spray this?",
  tapToAsk: "Tap to ask",
  typeQuestion: "Type a question",
  todayNoAlerts: "Today · No new alerts",
  myFields: "My fields",
  viewAll: "View all →",
  noSpraysRecorded: "No sprays recorded in this app",
  readyAfter: "Ready after",
  noFieldsYet: "No fields added yet.",
  addField: "Add field",
  askEyebrow: "Ask",
  askTitle: "What would you like to check?",
  listening: "Listening…",
  stopListening: "Stop listening",
  orTypeQuestion: "Or type your question",
  enterCropAndProduct: "Enter crop and product",
  coverageNote:
    "Verified label uses apply only to covered crops. You can also ask about a banned product on any crop.",
  typeTitle: "Type your question",
  cropAndProduct: "Crop and product",
  typeHint: "Include the pest and formulation if you know them.",
  checkProduct: "Check product",
  useVoice: "Use my voice",
  checkTitle: "Check a product",
  yourQuestion: "Your question",
  yesRight: "Yes, that’s right",
  noChange: "No, change product",
  startAgain: "Start again",
  whichPest: "Which pest?",
  whichFormulation: "Which formulation?",
  matchPacket: "Match the letters on the packet.",
  mixingNotChecked: "Mixing is not checked. Pick one.",
  mixingDesc: "We can check each product separately.",
  packetPhoto: "Packet photo",
  comingSoon: "Coming soon",
  packetDesc: "Photo checks are unavailable. Skip this step to continue with text.",
  skip: "Skip",
  checking: "Checking the verified list…",
  cancel: "Cancel",
  labelResult: "Label result",
  registeredTitle: "Registered for this crop",
  bannedTitle: "Do not spray",
  restrictedTitle: "Do not spray. Restricted",
  notApprovedTitle: "Not approved for this crop",
  unknownTitle: "We could not verify this",
  approxDose: "Approx. dose / acre",
  labelText: "As printed on the label",
  waitingPeriod: "Waiting period",
  waitingUnknown: "Waiting period unknown",
  days: "days",
  logSpray: "Log spray",
  listen: "Listen",
  stopAudio: "Stop",
  askKvk: "Ask KVK",
  alreadySprayed: "I already sprayed this",
  editAnswers: "Edit answers",
  askAnother: "Ask another question",
  quickCheckTitle: "Quick label check",
  quickCheckNote: "This check does not save a spray record.",
  checkLabel: "Check label",
  sampleResult: "Result",
  fieldName: "Field name",
  areaAcres: "Area in acres",
  saveField: "Save field",
  sprayLog: "Spray log",
  cropSeasons: "Crop seasons",
  currentSeason: "Current season",
  harvestReadiness: "Harvest readiness",
  view: "View →",
  startNewSeason: "Start new season",
  newCrop: "New crop",
  closeSeasonQ: "Close the current season?",
  keepSeason: "Keep current season",
  field: "Field",
  product: "Product",
  sprayDate: "Spray date",
  chooseTodayOrEarlier: "Choose today or an earlier date.",
  saveSpray: "Save spray",
  markMistake: "Mark as mistake",
  markedMistake: "Marked as mistake",
  keepEntry: "Keep entry",
  cannotGiveDate: "Cannot give a date",
  rulesChangedTitle: "The rules changed after you sprayed",
  recheckUnavailableTitle: "Could not recheck just now",
  recheckUnavailableDesc: "Try again to check the latest rules.",
  tryAgain: "Try again",
  viewSprayLog: "View spray log",
  alerts: "Alerts",
  districtTab: "District",
  mySpraysTab: "My sprays",
  noCurrentBulletins: "No current bulletins",
  changeDistrict: "Change district",
  englishOnlyNote: "Bulletins are in English.",
  kvkHelp: "KVK help",
  localSupport: "Local support",
  callKvk: "Call KVK",
  kvkReadyTip: "Have the crop name, packet and spray date ready when you call.",
  myLots: "My lots",
  sharedWith: "Shared with",
  privateLabel: "Private",
  createLot: "Create lot",
  fieldAndSeason: "Field and season",
  weightKg: "Weight in kilograms",
  previewRecord: "Preview record",
  freezeNote:
    "Creating a lot freezes this record. Later changes to your field log will not update the snapshot.",
  createPrivateLot: "Create private lot",
  lotDetails: "Lot details",
  shareAnother: "Share with another organisation",
  withdrawAccess: "Withdraw access",
  shareLot: "Share lot",
  keepPrivate: "Keep private",
  accessWithdrawn: "Access withdrawn",
  backToLots: "Back to lots",
  membership: "Membership",
  joinTitle: "Join an FPO or buyer",
  joinCode: "Join code",
  joinHint: "Ask your organisation for its code. Joining does not share your lots.",
  joinBtn: "Join organisation",
  settings: "Settings",
  language: "Language",
  district: "District",
  saveChanges: "Save changes",
  saved: "Changes saved.",
  deleteAccount: "Delete account",
  reviewChoice: "Review your choice",
  deleteWarn: "You will lose access to your fields, spray logs and lots.",
  continueBtn: "Continue",
  keepAccount: "Keep my account",
  cannotUndo: "This cannot be undone",
  permanentlyDelete: "Permanently delete account",
  overview: "Overview",
  sharedLots: "Shared lots",
  members: "Members",
  readyThisWeek: "Ready this week",
  flagged: "Flagged",
  cannotVerify: "Cannot verify",
  waiting: "Waiting",
  waitingPeriodOver: "Waiting period over",
  lotId: "Lot ID",
  crop: "Crop",
  weight: "Weight",
  status: "Status",
  search: "Search",
  allDistricts: "All districts",
  allStatuses: "All statuses",
  whenShared: "When shared",
  now: "Now",
  sprayEntries: "Spray entries",
  safetyDisclaimer:
    "Waiting period over covers recorded sprays only. It is not a safety certificate.",
  memberId: "Member ID",
  joined: "Joined",
  date: "Date",
  currentStatus: "Current status",
  errorGeneric: "Could not reach the service. Please try again.",
};

const MR: Dictionary = {
  ...EN,
  farmerTab: "शेतकरी",
  orgTab: "FPO किंवा खरेदीदार",
  getStarted: "सुरुवात करा",
  welcomeBack: "पुन्हा स्वागत",
  chooseLang: "भाषा निवडा",
  chooseDistrict: "जिल्हा निवडा",
  startBtn: "सुरू करा",
  deviceNotice:
    "हे खाते या उपकरणावरच राहील. ब्राउझरचा डेटा मिटवल्यास खात्याचा प्रवेश गमावू शकता.",
  navHome: "मुखपृष्ठ",
  navAsk: "विचारा",
  navQuickCheck: "त्वरित तपासणी",
  navFields: "शेते",
  navLots: "लॉट",
  navKvk: "KVK मदत",
  navSignOut: "बाहेर पडा",
  canISpray: "हे फवारू शकतो का?",
  tapToAsk: "बोलून विचारा",
  typeQuestion: "प्रश्न लिहा",
  todayNoAlerts: "आज नवीन सूचना नाहीत",
  myFields: "माझी शेते",
  viewAll: "सर्व पहा →",
  noSpraysRecorded: "या अ‍ॅपमध्ये फवारणीची नोंद नाही",
  readyAfter: "काढणी तारीख:",
  noFieldsYet: "अजून कोणतेही शेत जोडलेले नाही.",
  addField: "शेत जोडा",
  askEyebrow: "विचारा",
  askTitle: "तुम्हाला काय तपासायचे आहे?",
  listening: "ऐकत आहे…",
  stopListening: "ऐकणे थांबवा",
  orTypeQuestion: "किंवा प्रश्न टाइप करा",
  enterCropAndProduct: "पीक आणि औषधाचे नाव लिहा",
  coverageNote:
    "पडताळलेली नोंदणी यादी फक्त समाविष्ट पिकांसाठी लागू आहे. कोणत्याही पिकासाठी बंदी असलेल्या औषधाबद्दल विचारू शकता.",
  typeTitle: "प्रश्न लिहा",
  cropAndProduct: "पीक आणि औषध",
  typeHint: "माहित असल्यास कीड आणि प्रकार (EC/WP) लिहा.",
  checkProduct: "औषध तपासा",
  useVoice: "आवाजाने विचारा",
  checkTitle: "औषध तपासा",
  yourQuestion: "तुमचा प्रश्न",
  yesRight: "हो, बरोबर आहे",
  noChange: "नाही, बदला",
  startAgain: "पुन्हा सुरू करा",
  whichPest: "कोणती कीड?",
  whichFormulation: "कोणता प्रकार (formulation)?",
  matchPacket: "पाकीटावरील अक्षरे जुळवा.",
  mixingNotChecked: "मिश्रण तपासले जात नाही. एक निवडा.",
  mixingDesc: "आम्ही प्रत्येक औषध स्वतंत्रपणे तपासू शकतो.",
  packetPhoto: "पाकीट फोटो",
  comingSoon: "लवकरच येत आहे",
  packetDesc: "फोटो तपासणी उपलब्ध नाही. पुढे जाण्यासाठी हा टप्पा वगळा.",
  skip: "वगळा",
  checking: "नोंदणी यादी तपासत आहे…",
  cancel: "रद्द करा",
  labelResult: "तपासणी निकाल",
  registeredTitle: "या पिकासाठी नोंदणीकृत",
  bannedTitle: "फवारू नका",
  restrictedTitle: "फवारू नका. निर्बंधित",
  notApprovedTitle: "या पिकासाठी मंजूर नाही",
  unknownTitle: "आम्ही हे तपासू शकलो नाही",
  approxDose: "अंदाजे प्रमाण / एकर",
  labelText: "लेबलवरील नोंद",
  waitingPeriod: "प्रतीक्षा कालावधी",
  waitingUnknown: "प्रतीक्षा कालावधी अज्ञात",
  days: "दिवस",
  logSpray: "फवारणी नोंदवा",
  listen: "ऐका",
  stopAudio: "थांबवा",
  askKvk: "KVK ला विचारा",
  alreadySprayed: "मी हे आधीच फवारले आहे",
  fieldName: "शेताचे नाव",
  areaAcres: "क्षेत्र (एकर)",
  saveField: "शेत जतन करा",
  sprayLog: "फवारणी नोंदी",
  cropSeasons: "पीक हंगाम",
  currentSeason: "सध्याचा हंगाम",
  harvestReadiness: "काढणी तयारी",
  view: "पहा →",
  startNewSeason: "नवीन हंगाम सुरू करा",
  saveSpray: "फवारणी जतन करा",
  markMistake: "चूक म्हणून नोंदवा",
  markedMistake: "चूक म्हणून नोंदवले",
  keepEntry: "नोंद ठेवा",
  cannotGiveDate: "तारीख देता येत नाही",
  rulesChangedTitle: "फवारणीनंतर नियम बदलले आहेत",
  recheckUnavailableTitle: "सध्या पुन्हा तपासता आले नाही",
  recheckUnavailableDesc: "नवीनतम नियम पाहण्यासाठी पुन्हा प्रयत्न करा.",
  tryAgain: "पुन्हा प्रयत्न करा",
  viewSprayLog: "फवारणी नोंदी पहा",
  alerts: "सूचना",
  districtTab: "जिल्हा",
  mySpraysTab: "माझ्या फवारण्या",
  noCurrentBulletins: "सध्या नवीन बुलेटिन नाहीत",
  changeDistrict: "जिल्हा बदला",
  kvkHelp: "KVK मदत",
  localSupport: "स्थानिक मदत",
  callKvk: "KVK ला कॉल करा",
  myLots: "माझे लॉट",
  sharedWith: "शेअर केले",
  privateLabel: "खाजगी",
  createLot: "लॉट तयार करा",
  weightKg: "वजन (किलोग्रॅम)",
  previewRecord: "नोंद पहा",
  createPrivateLot: "खाजगी लॉट तयार करा",
  lotDetails: "लॉट तपशील",
  withdrawAccess: "प्रवेश काढून घ्या",
  shareLot: "लॉट शेअर करा",
  keepPrivate: "खाजगी ठेवा",
  accessWithdrawn: "प्रवेश काढून घेतला",
  backToLots: "लॉटवर परत जा",
  joinTitle: "FPO किंवा खरेदीदाराशी जोडा",
  joinCode: "जॉइन कोड",
  joinBtn: "संस्थेत सामील व्हा",
  settings: "सेटिंग्ज",
  language: "भाषा",
  district: "जिल्हा",
  saveChanges: "बदल जतन करा",
  saved: "बदल जतन झाले.",
  deleteAccount: "खाते हटवा",
  keepAccount: "माझे खाते ठेवा",
  permanentlyDelete: "खाते कायमचे हटवा",
  overview: "आढावा",
  sharedLots: "शेअर केलेले लॉट",
  members: "सदस्य",
  readyThisWeek: "या आठवड्यात तयार",
  flagged: "तपासणी आवश्यक",
  cannotVerify: "तपासता आले नाही",
  lotId: "लॉट क्र.",
  crop: "पीक",
  weight: "वजन",
  status: "स्थिती",
  search: "शोधा",
  allDistricts: "सर्व जिल्हे",
  allStatuses: "सर्व स्थिती",
  whenShared: "शेअर केले तेव्हा",
  now: "आत्ता",
  sprayEntries: "फवारणी नोंदी",
  safetyDisclaimer:
    "प्रतीक्षा कालावधी पूर्ण म्हणजे फक्त नोंदवलेल्या फवारण्यांवरून गणना. हे सुरक्षा प्रमाणपत्र नाही.",
  memberId: "सदस्य क्र.",
  joined: "सामील दिनांक",
  date: "दिनांक",
  currentStatus: "सध्याची स्थिती",
  waiting: "प्रतीक्षा",
  waitingPeriodOver: "प्रतीक्षा कालावधी पूर्ण",
  errorGeneric: "सेवेशी संपर्क साधता आला नाही. कृपया पुन्हा प्रयत्न करा.",
};

const HI: Dictionary = {
  ...EN,
  farmerTab: "किसान",
  orgTab: "FPO या खरीदार",
  getStarted: "शुरू करें",
  welcomeBack: "फिर से स्वागत है",
  chooseLang: "भाषा चुनें",
  chooseDistrict: "ज़िला चुनें",
  startBtn: "शुरू करें",
  deviceNotice:
    "यह खाता इसी डिवाइस पर रहेगा। ब्राउज़र डेटा साफ़ करने पर खाते तक पहुँच जा सकती है।",
  navHome: "होम",
  navAsk: "पूछें",
  navQuickCheck: "त्वरित जाँच",
  navFields: "खेत",
  navLots: "लॉट",
  navKvk: "KVK मदद",
  navSignOut: "साइन आउट",
  canISpray: "क्या मैं छिड़काव करूँ?",
  tapToAsk: "बोलकर पूछें",
  typeQuestion: "सवाल लिखें",
  todayNoAlerts: "आज कोई नई सूचना नहीं",
  myFields: "मेरे खेत",
  viewAll: "सभी देखें →",
  noSpraysRecorded: "इस ऐप में छिड़काव दर्ज नहीं है",
  readyAfter: "कटाई की तारीख:",
  noFieldsYet: "अभी कोई खेत नहीं जोड़ा गया है।",
  addField: "खेत जोड़ें",
  askEyebrow: "पूछें",
  askTitle: "आप क्या जाँचना चाहते हैं?",
  listening: "सुन रहे हैं…",
  stopListening: "सुनना बंद करें",
  orTypeQuestion: "या अपना सवाल टाइप करें",
  enterCropAndProduct: "फ़सल और दवा का नाम लिखें",
  coverageNote:
    "सत्यापित पंजीकरण सूची केवल शामिल फसलों पर लागू होती है। किसी भी फसल के लिए प्रतिबंधित दवा के बारे में पूछ सकते हैं।",
  typeTitle: "अपना सवाल लिखें",
  cropAndProduct: "फ़सल और दवा",
  typeHint: "पता हो तो कीट और फ़ॉर्मूलेशन (EC/WP) लिखें।",
  checkProduct: "दवा जाँचें",
  useVoice: "आवाज़ से पूछें",
  checkTitle: "दवा जाँचें",
  yourQuestion: "आपका सवाल",
  yesRight: "हाँ, यही है",
  noChange: "नहीं, बदलें",
  startAgain: "फिर से शुरू करें",
  whichPest: "कौन सा कीट?",
  whichFormulation: "कौन सा फ़ॉर्मूलेशन?",
  matchPacket: "पैकेट पर लिखे अक्षर मिलाएँ।",
  mixingNotChecked: "मिश्रण की जाँच नहीं होती। एक चुनें।",
  mixingDesc: "हम हर दवा को अलग-अलग जाँच सकते हैं।",
  packetPhoto: "पैकेट फोटो",
  comingSoon: "जल्द आ रहा है",
  packetDesc: "फोटो जाँच उपलब्ध नहीं है। आगे बढ़ने के लिए इसे छोड़ें।",
  skip: "छोड़ें",
  checking: "सत्यापित सूची जाँच रहे हैं…",
  cancel: "रद्द करें",
  labelResult: "जाँच परिणाम",
  registeredTitle: "इस फ़सल के लिए पंजीकृत",
  bannedTitle: "छिड़काव न करें",
  restrictedTitle: "छिड़काव न करें। प्रतिबंधित",
  notApprovedTitle: "इस फ़सल के लिए स्वीकृत नहीं",
  unknownTitle: "हम इसकी पुष्टि नहीं कर सके",
  approxDose: "अनुमानित मात्रा / एकड़",
  labelText: "लेबल पर दर्ज",
  waitingPeriod: "प्रतीक्षा अवधि",
  waitingUnknown: "प्रतीक्षा अवधि अज्ञात",
  days: "दिन",
  logSpray: "छिड़काव दर्ज करें",
  listen: "सुनें",
  stopAudio: "रोकें",
  askKvk: "KVK से पूछें",
  alreadySprayed: "मैंने यह पहले ही छिड़का है",
  fieldName: "खेत का नाम",
  areaAcres: "क्षेत्रफल (एकड़)",
  saveField: "खेत सहेजें",
  sprayLog: "छिड़काव लॉग",
  cropSeasons: "फ़सल सीज़न",
  currentSeason: "मौजूदा सीज़न",
  harvestReadiness: "कटाई तैयारी",
  view: "देखें →",
  startNewSeason: "नया सीज़न शुरू करें",
  saveSpray: "छिड़काव सहेजें",
  markMistake: "गलती के रूप में चिह्नित करें",
  markedMistake: "गलती के रूप में चिह्नित",
  keepEntry: "प्रविष्टि रखें",
  cannotGiveDate: "तारीख नहीं दे सकते",
  rulesChangedTitle: "छिड़काव के बाद नियम बदल गए हैं",
  recheckUnavailableTitle: "अभी दोबारा जाँच नहीं हो सकी",
  recheckUnavailableDesc: "नए नियम देखने के लिए फिर कोशिश करें।",
  tryAgain: "फिर कोशिश करें",
  viewSprayLog: "छिड़काव लॉग देखें",
  alerts: "सूचनाएँ",
  districtTab: "ज़िला",
  mySpraysTab: "मेरे छिड़काव",
  noCurrentBulletins: "कोई वर्तमान बुलेटिन नहीं",
  changeDistrict: "ज़िला बदलें",
  kvkHelp: "KVK मदद",
  localSupport: "स्थानीय मदद",
  callKvk: "KVK को कॉल करें",
  myLots: "मेरे लॉट",
  sharedWith: "साझा किया",
  privateLabel: "निजी",
  createLot: "लॉट बनाएँ",
  weightKg: "वज़न (किलोग्राम)",
  previewRecord: "रिकॉर्ड देखें",
  createPrivateLot: "निजी लॉट बनाएँ",
  lotDetails: "लॉट विवरण",
  withdrawAccess: "पहुँच वापस लें",
  shareLot: "लॉट साझा करें",
  keepPrivate: "निजी रखें",
  accessWithdrawn: "पहुँच वापस ली गई",
  backToLots: "लॉट पर वापस जाएँ",
  joinTitle: "FPO या खरीदार से जुड़ें",
  joinCode: "जॉइन कोड",
  joinBtn: "संगठन से जुड़ें",
  settings: "सेटिंग्स",
  language: "भाषा",
  district: "ज़िला",
  saveChanges: "बदलाव सहेजें",
  saved: "बदलाव सहेजे गए।",
  deleteAccount: "खाता हटाएँ",
  keepAccount: "मेरा खाता रखें",
  permanentlyDelete: "खाता हमेशा के लिए हटाएँ",
  overview: "सारांश",
  sharedLots: "साझा किए गए लॉट",
  members: "सदस्य",
  readyThisWeek: "इस सप्ताह तैयार",
  flagged: "चिह्नित",
  cannotVerify: "पुष्टि नहीं हो सकी",
  lotId: "लॉट आईडी",
  crop: "फ़सल",
  weight: "वज़न",
  status: "स्थिति",
  search: "खोजें",
  allDistricts: "सभी ज़िले",
  allStatuses: "सभी स्थितियाँ",
  whenShared: "साझा करने पर",
  now: "अभी",
  sprayEntries: "छिड़काव प्रविष्टियाँ",
  safetyDisclaimer:
    "प्रतीक्षा अवधि पूरी का अर्थ केवल दर्ज किए गए छिड़काव हैं। यह सुरक्षा प्रमाणपत्र नहीं है।",
  memberId: "सदस्य आईडी",
  joined: "जुड़ने की तिथि",
  date: "तिथि",
  currentStatus: "वर्तमान स्थिति",
  waiting: "प्रतीक्षा",
  waitingPeriodOver: "प्रतीक्षा अवधि पूरी",
  errorGeneric: "सेवा से संपर्क नहीं हो सका। कृपया फिर कोशिश करें।",
};

const DICTS: Record<Lang, Dictionary> = { en: EN, mr: MR, hi: HI };

export function t(lang: Lang): Dictionary {
  return DICTS[lang] ?? EN;
}

export function formatShortDate(isoDate: string | null | undefined, lang: Lang): string {
  if (!isoDate) return "";
  const dt = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const locale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-GB";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

export function formatLongDate(isoDate: string | null | undefined, lang: Lang): string {
  if (!isoDate) return "";
  const dt = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const locale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-GB";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatDayMonth(isoDate: string | null | undefined, lang: Lang): string {
  if (!isoDate) return "";
  const dt = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const locale = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-GB";
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(dt);
}

export function todayInKolkata(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

export function harvestProgressPercent(
  sprayedOn: string,
  endsOn: string | null,
  todayIso: string
): number {
  if (!endsOn) return 0;
  const total = daysBetween(sprayedOn, endsOn);
  if (total <= 0) return 100;
  const elapsed = daysBetween(sprayedOn, todayIso);
  return Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
}

