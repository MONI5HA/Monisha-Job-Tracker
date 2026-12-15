// Count a range or before/after comparison as one measurement.
export function metricCount(text: string) {
  const cleaned = text
    .replace(
      /\b(?:Java|JDK|Angular|Python|React|Vue|Node(?:\.js)?|Spring Boot|SQL Server|OAuth|HTTP|TLS|ISO|WCAG|HTML|CSS|\.?NET|version|v)[ /]*\d+(?:[./]\d+)*/gi,
      "",
    )
    .replace(
      /(?:from\s+)?\b\d+(?:[.,]\d+)*(?:%|ms|s|\s+(?:seconds|minutes|hours|days))?\s*(?:–|-|to)\s*(?=\d)/gi,
      "",
    );
  return (
    cleaned.match(
      /\b\d+(?:[.,]\d+)*(?:%|\+|×|x\b|ms\b|[kmbs]\b|\b)|\b(?:doubled|tripled|halved)\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|hundreds|thousands|millions)\s+(?:of\s+)?(?:[a-z-]+[ \t]+){0,3}(?:apis|services|applications|users|teams|records|systems|hours|minutes|days|projects|workflows|platforms|reports|percent)\b/gi,
    ) || []
  ).length;
}
