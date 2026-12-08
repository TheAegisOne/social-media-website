export type UiLang = 'en' | 'hi';

export const UI_COPY: Record<UiLang, Record<string, string>> = {
  en: {
    virtualOffice: 'Virtual Office',
    controlRoom: 'Master Control',
    aiStudio: 'AI Studio',
    videoEditing: 'Video Editing',
    payments: 'Subscriptions & UPI',
    employees: 'Employees',
    customers: 'Customers',
    support: 'Support',
    instagram: 'Instagram',
    onboarding: 'Profile & Onboarding',
    employeeDesk: 'My Workspace',
    signOut: 'Sign Out',
    signIn: 'Sign In',
    founderTitle: 'Founder & Owner',
    companyTagline: 'Instagram Management, AI Content Strategy & Manual Video Editing',
    switch3d: '3D Office',
    switch2d: '2D Floorplan',
    recenter: 'Recenter',
    ownerCabin: "Lucky Sir's Cabin",
    aiDisclaimer:
      'AI assists with planning, scripts, captions, analysis, and briefs. Human editors perform all actual video editing offline.',
  },
  hi: {
    virtualOffice: 'वर्चुअल ऑफिस',
    controlRoom: 'मास्टर कंट्रोल',
    aiStudio: 'एआई स्टूडियो',
    videoEditing: 'वीडियो एडिटिंग',
    payments: 'सदस्यता व यूपीआई',
    employees: 'कर्मचारी प्रबंधन',
    customers: 'ग्राहक',
    support: 'कस्टमर सपोर्ट',
    instagram: 'इंस्टाग्राम',
    onboarding: 'ऑनबोर्डिंग प्रोफ़ाइल',
    employeeDesk: 'मेरा कार्यक्षेत्र',
    signOut: 'साइन आउट',
    signIn: 'साइन इन',
    founderTitle: 'संस्थापक एवं मालिक',
    companyTagline: 'इंस्टाग्राम प्रबंधन, एआई कंटेंट स्ट्रैटेजी और मैनुअल वीडियो एडिटिंग',
    switch3d: '3D ऑफिस',
    switch2d: '2D नक्शा',
    recenter: 'रीसेंटर',
    ownerCabin: 'लकी सर केबिन',
    aiDisclaimer:
      'एआई प्लानिंग, स्क्रिप्ट, कैप्शन और ब्रीफ़ में मदद करता है। वास्तविक वीडियो एडिटिंग हमारे ह्यूमन एडिटर ऑफ़लाइन करते हैं।',
  },
};

export function t(lang: UiLang, key: string): string {
  return UI_COPY[lang]?.[key] ?? UI_COPY.en[key] ?? key;
}
