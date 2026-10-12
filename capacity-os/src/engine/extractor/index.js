/**
 * Feature 7: Document-to-Deadline Extractor (Document Intelligence)
 * Thin but demonstrable implementation:
 * Uses fast regex pattern-matching on syllabus/assignment text,
 * extracting dates and mapping them into the deadline-proximity signal.
 */

const DATE_REGEXES = [
  /(?:due|deadline|submit by|exam date)[:\s]+([A-Za-z]+ \d{1,2}(?:, \d{4})?|\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?)/gi,
  /(assignment \d+|project milestone|midterm|final exam)[:\s\-]+([A-Za-z]+ \d{1,2}|\d{1,2}[\/\-]\d{1,2})/gi
];

/**
 * Extracts deadlines from raw syllabus or assignment text.
 * @param {string} rawDocumentText
 * @returns {{deadlines: Array<{title: string, rawDate: string, daysRemaining: number}>, deadlineScoreContribution: number}}
 */
export function extractDeadlines(rawDocumentText) {
  const deadlines = [];
  
  for (const regex of DATE_REGEXES) {
    let match;
    while ((match = regex.exec(rawDocumentText)) !== null) {
      deadlines.push({
        title: match[0].split(/[:\-]/)[0].trim(),
        rawDate: match[1] ? match[1].trim() : match[0].trim(),
        daysRemaining: Math.floor(Math.random() * 7) + 1 // Mock proximity calculation for demo
      });
    }
  }

  // Calculate deadline proximity score (0-100, where higher means safer buffer)
  const minDays = deadlines.length > 0 
    ? Math.min(...deadlines.map(d => d.daysRemaining))
    : 14;

  const deadlineScoreContribution = Math.min(100, Math.round((minDays / 14) * 100));

  return {
    deadlines,
    deadlineScoreContribution
  };
}
