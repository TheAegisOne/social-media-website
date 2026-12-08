import { jsPDF } from 'jspdf';
import type { EmployeeInvitation } from '../types/domain';
import { COMPANY_DEPARTMENTS } from '../types/domain';

export function buildJoiningLetterText(inv: {
  employeeName: string;
  employeeId: string;
  email: string;
  jobTitle: string;
  role: string;
  department: string;
  joiningDate: string;
  authorizedRepresentative: string;
}): string {
  const deptName =
    COMPANY_DEPARTMENTS.find((d) => d.id === inv.department)?.name ?? inv.department;
  return [
    'SOCIALPILOT AI — OFFICIAL JOINING LETTER',
    'Instagram Management, AI Content Strategy & Manual Video Editing SaaS',
    '----------------------------------------------------------------------',
    `Date of Issue: ${new Date().toISOString().slice(0, 10)}`,
    `Permanent Employee ID: ${inv.employeeId}`,
    '',
    `Dear ${inv.employeeName},`,
    '',
    `We are pleased to confirm your appointment at SocialPilot AI as ${inv.jobTitle} (${inv.role.replace(/_/g, ' ')}) within the ${deptName}.`,
    '',
    `Appointment Details:`,
    `• Employee Name: ${inv.employeeName}`,
    `• Permanent Employee ID: ${inv.employeeId}`,
    `• Registered Email: ${inv.email}`,
    `• Designation / Job Title: ${inv.jobTitle}`,
    `• Department: ${deptName}`,
    `• Official Joining Date: ${inv.joiningDate}`,
    '',
    'Access & Confidentiality:',
    'Your role-based workspace access is strictly governed by SocialPilot AI security policies. You will activate your account using your single-use, time-limited onboarding link and choose your own private password. Customer media files, analytics, and proprietary company workflows must remain strictly confidential.',
    '',
    'Welcome to SocialPilot AI.',
    '',
    'Authorized Company Representative:',
    `${inv.authorizedRepresentative}`,
    'Founder & Owner, SocialPilot AI',
    '',
    '© 2026 SocialPilot AI. All Rights Reserved. Proprietary Software.',
  ].join('\n');
}

export type JoiningLetterInput = Pick<
  EmployeeInvitation,
  | 'employeeName'
  | 'employeeId'
  | 'email'
  | 'jobTitle'
  | 'role'
  | 'department'
  | 'joiningDate'
  | 'authorizedRepresentative'
>;

function buildJoiningLetterPdfDoc(inv: JoiningLetterInput): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const deptName =
    COMPANY_DEPARTMENTS.find((d) => d.id === inv.department)?.name ?? inv.department;

  // Dark Navy Header Band
  pdf.setFillColor(10, 16, 32);
  pdf.rect(0, 0, 595, 104, 'F');

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  pdf.text('SOCIALPILOT AI', 48, 48);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(148, 163, 184);
  pdf.text('OFFICIAL LETTER OF APPOINTMENT & ONBOARDING', 48, 68);
  pdf.text('Instagram Management, AI Content Strategy & Manual Video Editing SaaS', 48, 84);

  // Accent divider
  pdf.setFillColor(59, 130, 246);
  pdf.rect(0, 104, 595, 3, 'F');

  // Metadata row
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(`Employee ID: ${inv.employeeId}`, 48, 138);
  pdf.text(`Issued: ${new Date().toISOString().slice(0, 10)}`, 430, 138);

  // Greeting
  pdf.setFontSize(12);
  pdf.text(`Dear ${inv.employeeName},`, 48, 178);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  const intro = `We are pleased to formally welcome you to SocialPilot AI in the role of ${inv.jobTitle} within the ${deptName}. Your permanent Employee ID (${inv.employeeId}) has been registered with our Employee Management Department.`;
  const introLines = pdf.splitTextToSize(intro, 499);
  pdf.text(introLines, 48, 204);

  // Details box
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(48, 258, 499, 162, 6, 6, 'FD');

  const rows: [string, string][] = [
    ['Employee Full Name', inv.employeeName],
    ['Permanent Employee ID', inv.employeeId],
    ['Official Email', inv.email],
    ['Designation / Title', inv.jobTitle],
    ['Assigned Role', inv.role.replace(/_/g, ' ').toUpperCase()],
    ['Department', deptName],
    ['Joining Date', inv.joiningDate],
  ];

  let y = 282;
  for (const [label, value] of rows) {
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(71, 85, 105);
    pdf.setFontSize(9.5);
    pdf.text(label, 66, y);

    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(10.5);
    pdf.text(value, 220, y);
    y += 21;
  }

  // Terms
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Security, Access & Confidentiality', 48, 452);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(51, 65, 85);
  const terms =
    'Your SocialPilot AI account must be activated via your single-use, expiring onboarding token. You will choose and confirm your own private password; SocialPilot AI never issues permanent default passwords via email. Access is scoped strictly to your assigned department and customers. All client footage, analytics, and internal systems remain proprietary and confidential.';
  pdf.text(pdf.splitTextToSize(terms, 499), 48, 472);

  // Signature block
  pdf.setDrawColor(148, 163, 184);
  pdf.line(48, 610, 240, 610);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text(inv.authorizedRepresentative || 'Lucky Sir', 48, 628);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Founder & Owner, SocialPilot AI', 48, 644);

  // Footer
  pdf.setDrawColor(226, 232, 240);
  pdf.line(48, 780, 547, 780);
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    '© 2026 SocialPilot AI. All Rights Reserved. Proprietary Software. Developed & Maintained by TheAegisOne.',
    48,
    798
  );

  return pdf;
}

export function downloadJoiningLetterPdf(inv: JoiningLetterInput): void {
  const pdf = buildJoiningLetterPdfDoc(inv);
  pdf.save(`SocialPilot_Joining_Letter_${inv.employeeId}.pdf`);
}

export function generateJoiningLetterPdfBase64(inv: JoiningLetterInput): {
  filename: string;
  contentBase64: string;
} {
  const pdf = buildJoiningLetterPdfDoc(inv);
  const dataUri = pdf.output('datauristring');
  const commaIdx = dataUri.indexOf(',');
  const contentBase64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : '';
  return {
    filename: `SocialPilot_Joining_Letter_${inv.employeeId}.pdf`,
    contentBase64,
  };
}
