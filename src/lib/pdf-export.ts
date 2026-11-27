import { jsPDF } from "jspdf";

export interface ConsultationPdfOptions {
  userQuery?: string;
  aiResponse: string;
  title?: string;
  date?: string;
  consultationId?: string;
}

/**
 * Sanitizes and normalizes text for standard PDF rendering.
 * Safely replaces Unicode currency and formatting symbols that default standard fonts cannot render.
 */
function sanitizePdfText(text: string): string {
  if (!text) return "";
  return text
    .replace(/[₹]/g, "INR ")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, "*")
    .replace(/\t/g, "  ");
}

/**
 * Formats a clean date string e.g. "November 26, 2026"
 */
function getFormattedDate(dateStr?: string): string {
  try {
    const d = dateStr ? new Date(dateStr) : new Date();
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return new Date().toLocaleDateString("en-US");
  }
}

/**
 * Generates and downloads a corporate-grade Consultation Report PDF.
 */
export function generateConsultationPdf(options: ConsultationPdfOptions): void {
  const { userQuery, aiResponse, title, date, consultationId } = options;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2; // 178mm
  const bottomMargin = 22;

  let y = 14;

  const primaryDark = [17, 24, 39]; // #111827
  const tealAccent = [0, 194, 168]; // #00C2A8
  const secondarySlate = [75, 85, 99]; // #4B5563
  const lightBg = [248, 250, 252]; // #F8FAFC
  const borderGray = [226, 232, 240]; // #E2E8F0

  const reportId =
    consultationId ||
    `F13-AI-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`;
  const formattedDate = getFormattedDate(date);
  const reportTitle = title || "Business Technology Consultation Report";

  // Check and add new page if needed
  const ensureSpace = (requiredHeight: number) => {
    if (y + requiredHeight > pageHeight - bottomMargin) {
      doc.addPage();
      y = 20;
      drawRunningHeader();
    }
  };

  const drawRunningHeader = () => {
    // Subtle top running header for pages 2+
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);
    doc.text("F13 TECHNOLOGIES  |  AI & DIGITAL TRANSFORMATION CONSULTING", marginX, 12);
    doc.text(reportId, pageWidth - marginX, 12, { align: "right" });

    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.3);
    doc.line(marginX, 14, pageWidth - marginX, 14);
  };

  // 1. TOP BRANDING BAR (Page 1)
  doc.setFillColor(tealAccent[0], tealAccent[1], tealAccent[2]);
  doc.rect(0, 0, pageWidth, 4, "F");

  // 2. HEADER BLOCK (Page 1)
  y = 15;
  // Brand name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
  doc.text("F13 TECHNOLOGIES", marginX, y);

  // Subtitle
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);
  doc.text("STRATEGIC TECHNOLOGY & ARTIFICIAL INTELLIGENCE ADVISORY", marginX, y);

  // Status Badge on top-right
  const badgeWidth = 42;
  const badgeHeight = 6;
  const badgeX = pageWidth - marginX - badgeWidth;
  doc.setFillColor(tealAccent[0], tealAccent[1], tealAccent[2]);
  doc.roundedRect(badgeX, y - 9, badgeWidth, badgeHeight, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text("OFFICIAL ADVISORY REPORT", badgeX + badgeWidth / 2, y - 5, {
    align: "center",
  });

  // Metadata right-aligned under badge
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);
  doc.text(`ID: ${reportId}`, pageWidth - marginX, y + 1, { align: "right" });
  doc.text(`Date: ${formattedDate}`, pageWidth - marginX, y + 5, { align: "right" });

  // Divider Line
  y += 9;
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);

  // 3. REPORT TITLE BANNER
  y += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
  doc.text(reportTitle, marginX, y);

  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);
  doc.text(
    "Automated Business Analysis & Solutions Prepared by F13 Technology-AI Architecture Engine",
    marginX,
    y
  );

  // 4. CLIENT PROBLEM STATEMENT BOX (if provided)
  if (userQuery && userQuery.trim()) {
    y += 8;
    const cleanQuery = sanitizePdfText(userQuery.trim());
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(tealAccent[0], tealAccent[1], tealAccent[2]);
    doc.text("CLIENT BUSINESS INQUIRY & PROBLEM STATEMENT", marginX, y);

    y += 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);

    const queryLines = doc.splitTextToSize(cleanQuery, contentWidth - 8);
    const boxHeight = Math.max(16, queryLines.length * 4.2 + 6);

    ensureSpace(boxHeight + 6);

    // Box background and border
    doc.setFillColor(lightBg[0], lightBg[1], lightBg[2]);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.4);
    doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, "FD");

    // Left vertical teal indicator bar
    doc.setFillColor(tealAccent[0], tealAccent[1], tealAccent[2]);
    doc.roundedRect(marginX, y, 1.8, boxHeight, 1, 1, "F");

    // Box content text
    doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
    doc.text(queryLines, marginX + 5, y + 4.5);

    y += boxHeight + 6;
  } else {
    y += 6;
  }

  // 5. EXECUTIVE CONSULTATION & RECOMMENDATIONS
  ensureSpace(12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
  doc.text("STRATEGIC RECOMMENDATIONS & SOLUTION ARCHITECTURE", marginX, y);

  // Small teal accent line below section header
  y += 2;
  doc.setDrawColor(tealAccent[0], tealAccent[1], tealAccent[2]);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, marginX + 38, y);
  y += 5;

  // Process markdown body lines
  const rawBody = sanitizePdfText(aiResponse || "");
  const lines = rawBody.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) {
      y += 2.5;
      continue;
    }

    // Markdown Headers: ### Heading or ## Heading or numbered main heading e.g. "1. Understanding Your Problem"
    const isHeading1 = /^#\s+(.+)/.test(rawLine);
    const isHeading2 = /^##\s+(.+)/.test(rawLine);
    const isHeading3 = /^###\s+(.+)/.test(rawLine);
    const isNumberedMainSection = /^([1-9]\.)\s+([A-Z].*)/.test(rawLine);

    if (isHeading1 || isHeading2 || isHeading3 || isNumberedMainSection) {
      const headingText = rawLine
        .replace(/^#+\s*/, "")
        .replace(/\*\*/g, "")
        .trim();

      ensureSpace(12);
      y += 3;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(isHeading1 ? 11.5 : isHeading2 ? 10.5 : 9.5);
      doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);

      const wrappedHeading = doc.splitTextToSize(headingText, contentWidth);
      doc.text(wrappedHeading, marginX, y);
      y += wrappedHeading.length * 4.5 + 2;

      // Subtle under-rule for major sections
      if (isHeading1 || isHeading2 || isNumberedMainSection) {
        doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
        doc.setLineWidth(0.2);
        doc.line(marginX, y - 1, marginX + contentWidth, y - 1);
        y += 1.5;
      }
      continue;
    }

    // Bullet points: * item, - item, or • item
    const isBullet = /^[-*•]\s+(.*)/.test(rawLine);
    if (isBullet) {
      const match = rawLine.match(/^[-*•]\s+(.*)/);
      const bulletContent = match ? match[1].replace(/\*\*/g, "").trim() : rawLine;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);

      const bulletLines = doc.splitTextToSize(bulletContent, contentWidth - 7);
      ensureSpace(bulletLines.length * 3.8 + 2);

      // Draw custom teal bullet circle
      doc.setFillColor(tealAccent[0], tealAccent[1], tealAccent[2]);
      doc.circle(marginX + 2, y - 1.2, 0.9, "F");

      doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
      doc.text(bulletLines, marginX + 6, y);
      y += bulletLines.length * 3.8 + 1.5;
      continue;
    }

    // Numbered list item: e.g. 1. or 2. sub-item
    const isNumberedItem = /^[0-9]+\.\s+(.*)/.test(rawLine);
    if (isNumberedItem) {
      const match = rawLine.match(/^([0-9]+\.)\s+(.*)/);
      const numPrefix = match ? match[1] : "";
      const numContent = match ? match[2].replace(/\*\*/g, "").trim() : rawLine;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(tealAccent[0], tealAccent[1], tealAccent[2]);

      ensureSpace(6);
      doc.text(numPrefix, marginX + 1, y);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(primaryDark[0], primaryDark[1], primaryDark[2]);
      const listLines = doc.splitTextToSize(numContent, contentWidth - 8);
      doc.text(listLines, marginX + 7, y);
      y += listLines.length * 3.8 + 1.5;
      continue;
    }

    // Standard paragraph line
    const cleanParagraph = rawLine.replace(/\*\*/g, "").trim();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);

    const paraLines = doc.splitTextToSize(cleanParagraph, contentWidth);
    ensureSpace(paraLines.length * 3.8 + 2);
    doc.text(paraLines, marginX, y);
    y += paraLines.length * 3.8 + 2;
  }

  // 6. FOOTER STAMP (ON EVERY PAGE)
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    // Bottom rule
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

    // Left: Company & Contact
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(secondarySlate[0], secondarySlate[1], secondarySlate[2]);
    doc.text(
      "F13 Technologies  |  info@f13.tech  |  www.f13.tech  |  Confidential & Proprietary",
      marginX,
      pageHeight - 8
    );

    // Right: Page number
    doc.setFont("helvetica", "bold");
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: "right",
    });
  }

  // 7. DOWNLOAD AS FILE
  const sanitizedFilename = `F13_Technology_Consultation_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(sanitizedFilename);
}
