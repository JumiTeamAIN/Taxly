
export type Language = 'en' | 'es' | 'fr' | 'zh';

export interface TaxTerminology {
  withholding: string;
  gross_income: string;
  deduction: string;
  bracket: string;
  refund: string;
  balance_due: string;
}

export const translations = {
  en: {
    app_name: "Taxly",
    beta_label: "2026 Tax Season",
    voice_placeholder: "Speak your 2025 income info...",
    text_placeholder: "Paste 2025 W-2 or paystub...",
    see_estimate: "2025 Estimate",
    how_it_works: "How it works",
    safe_exit: "Safe Exit",
    pro_label: "PRO",
    disclaimer: "Taxly provides 2025 tax year estimates based on the Big Beautiful Act. It is not official tax advice.",
    welcome_message: "Hi, I’m Taxly! I'm ready for the 2026 tax season. I'll help you file your 2025 taxes and check your eligibility for the new Big Beautiful Act credits. You can upload your 2025 W-2 or paste a final paystub to start!",
    starter_chips: [
      "2025 Tax Estimate",
      "Big Beautiful Act explained",
      "Check 2026 withholding"
    ],
    terms: {
      withholding: "Withholding (tax taken out of paycheck)",
      gross_income: "Gross Income (total pay before taxes)",
      deduction: "Standard Deduction ($15,000 for 2025)",
      bracket: "Tax Bracket (your 2025 rate level)",
      refund: "Tax Refund (money back)",
      balance_due: "Balance Due (amount left to pay)"
    }
  },
  es: {
    app_name: "Taxly",
    beta_label: "Temporada 2026",
    voice_placeholder: "Diga sus ingresos de 2025...",
    text_placeholder: "Pegue su W-2 o recibo de 2025...",
    see_estimate: "Estimación 2025",
    how_it_works: "Cómo funciona",
    safe_exit: "Salida Segura",
    pro_label: "PRO",
    disclaimer: "Taxly proporciona estimaciones para el año fiscal 2025 basadas en la Ley Big Beautiful. No es asesoramiento fiscal oficial.",
    welcome_message: "¡Hola! Soy Taxly. Estoy listo para la temporada de impuestos 2026. Te ayudaré a presentar tus impuestos de 2025 y a verificar tu elegibilidad para los nuevos créditos de la Ley Big Beautiful. ¡Sube tu W-2 de 2025 para comenzar!",
    starter_chips: [
      "Estimación de impuestos 2025",
      "Explicar Ley Big Beautiful",
      "Revisar retenciones 2026"
    ],
    terms: {
      withholding: "Retención (impuestos descontados)",
      gross_income: "Ingreso Bruto (pago total)",
      deduction: "Deducción Estándar ($15,000 para 2025)",
      bracket: "Tramo Impositivo (nivel de tasa 2025)",
      refund: "Reembolso (dinero devuelto)",
      balance_due: "Saldo Pendiente (cantidad a pagar)"
    }
  }
};

export const getTranslation = (lang: Language) => translations[lang] || translations.en;

export const detectLanguage = (input: string): Language => {
  const lowercaseInput = input.toLowerCase();
  
  const spanishKeywords = [
    'hola', 'trabajo', 'impuestos', 'cuanto', 'tengo', 'ingresos', 'retencion', 
    'pago', 'dinero', 'ayuda', 'estimacion', 'recibo', 'sueldo', 'nomina',
    'estoy', 'como', 'gracias', 'por', 'favor'
  ];
  
  const englishKeywords = [
    'hello', 'hi', 'job', 'tax', 'how', 'much', 'income', 'withholding', 
    'pay', 'money', 'help', 'estimate', 'stub', 'salary', 'thanks', 'please'
  ];

  const esCount = spanishKeywords.filter(word => lowercaseInput.includes(word)).length;
  const enCount = englishKeywords.filter(word => lowercaseInput.includes(word)).length;

  if (esCount > enCount) return 'es';
  if (enCount > esCount) return 'en';
  
  return 'en';
};
