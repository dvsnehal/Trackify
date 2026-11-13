import { z } from "zod";

// zod schemas for every AI output (§4.2). Anything that does not parse is rejected.

export const extractedResultSchema = z.object({
  name: z.string().min(1).max(200), // test name exactly as printed
  value: z.string().min(1).max(60), // value exactly as printed, including any < or >
  unit: z.string().max(40).nullable(),
  reference_range: z.string().max(300).nullable(), // range text exactly as printed
  flag: z.enum(["H", "L"]).nullable(),
  section: z.string().max(120).nullable(),
  page: z.number().int().min(1).max(30).nullable(),
});

export const extractOutputSchema = z.object({
  lab_name: z.string().max(200).nullable(),
  report_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  collected_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  results: z.array(extractedResultSchema).max(300),
});
export type ExtractOutput = z.infer<typeof extractOutputSchema>;
export type ExtractedResult = z.infer<typeof extractedResultSchema>;

export const mapOutputSchema = z.object({ slug: z.string().max(80) }); // a dictionary slug or "unknown"
export const summaryOutputSchema = z.object({ text: z.string().max(2000) });
