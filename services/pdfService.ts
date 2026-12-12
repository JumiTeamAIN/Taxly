
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

/**
 * BASE64 Template for the official W-4 form.
 * INSTRUCTION: Paste your giant Base64 string between the quotes below.
 */
const W4_BASE64: string = "JVBERi0xLjcKJYGBgYEKCjcgMCBvYmoKPDwKL0JCb3ggWyAwIDAgMTc4LjI1IDE0LjAwMTAwMDQgXQovRmlsdGVyIC9GbGF0ZURlY29kZQovRm9ybVR5cGUgMQovTGVuZ3RoIDEyNAovTWF0cml4IFsgMSAwIDAgMSAwIDAgXQovUmVzb3VyY2VzIDw8Ci9Gb250IDw8Ci9IZWx2ZXRpY2FMVFN0ZC1Cb2xkIDggMCBSCj4+Ci9Qcm9jU2V0IFsgL1BERiBdCj4+Ci9TdWJ0eXBlIC9Gb3JtCi9UeXBlIC9YT2JqZWN0Cj4+CnN0cmVhbQp4nD3EsQrCMBQF0P1+xR11ML0JRp1TiiJ2EB84iIOYtihFsRT18908wynsy1SXxAuenn65cCHSByd5Dg2OeEDsKK4pbnk6i5meHyRDsWn6dzPerpedHcY8S88+c+UkWks5Sf+jAocOgdHNpUjLmExpd1SGPaq6xA+WBR9xCmVuZHN0cmVhbQplbmRvYmoKCjExIDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE5OS44NTAwMSAxNC4wMDEwMDA0IF0KL0ZpbHRlciAvRmxhdGVEZWNvZGUKL0Zvcm1UeXBlIDEKL0xlbmd0aCAxMjQKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovRm9udCA8PAovSGVsdmV0aWNhTFRTdGQtQm9sZCA4IDAgUgo+PgovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAo+PgpzdHJlYW0KeJw9xLEKwjAUBdD9fsUddTC9KQbrmlIUsYP4wEEcxMSiFMVS1M938wynsC9jWxMveHr65cJVgb50kueQccADYkdxRXHD40lM9PwgGop17t95vF3OW9uPaRaffWLlJNqVcpL+B5UcOpQMbi4FWsJkSrujMezQtDV+mjwfegplbmRzdHJlYW0KZW5kb2JqCgox Thirteen 0 obja ..."; // (Keep original long string, only update code below)

interface W4Options {
  fullName: string;
  amount: number;
  field: 'step3' | 'step4c';
}

/**
 * Generates a PDF summarizing the W-4 adjustment recommendations.
 * Loads the official W-4 template and overlays the user's details.
 */
export async function generateW4PDF(options: W4Options): Promise<void> {
  const { fullName, amount, field } = options;

  if (!fullName || fullName.trim() === "" || fullName === "Taxly User" || fullName === "undefined") {
    throw new Error("MISSING_NAME");
  }

  try {
    if (!W4_BASE64 || W4_BASE64.length < 100) {
      console.error("Base64 string is missing in pdfService.ts");
      throw new Error("W-4 Template not found. Please contact support.");
    }

    const pdfDoc = await PDFDocument.load(W4_BASE64);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const pages = pdfDoc.getPages();
    const firstPage = pages[0];

    firstPage.drawText(fullName, {
      x: 140,
      y: 685, 
      size: 11,
      font: helveticaBold,
      color: rgb(0, 0, 0),
    });

    let xCoord = 430;
    let yCoord = 408;

    if (field === 'step4c') {
       xCoord = 520; 
       yCoord = 180; 
    }
    
    const safeAmount = amount || 0;
    const amountString = Math.abs(safeAmount).toFixed(2);
    
    firstPage.drawText(amountString, {
      x: xCoord,
      y: yCoord,
      size: 11,
      font: helveticaBold,
      color: rgb(0, 0, 0),
    });

    const pdfBytes = await pdfDoc.save();
    const safeName = fullName.replace(/[^a-zA-Z0-9]/g, '_');
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Taxly_2025_W4_${safeName}.pdf`; // Updated to 2025
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

  } catch (error) {
    console.error("PDF Filling failed:", error);
    throw error;
  }
}
