import { z } from 'zod';
import {
  CONTACT_CHANNELS,
  EXPERIENCE_OPTIONS,
  HOURS_OPTIONS,
  NOTE_MAX_LENGTH,
  PRICE_DECISIONS,
  ROLE_OPTIONS,
  SPEND_OPTIONS,
  WALL_OPTIONS,
  needsContactGate,
  resolveRoute,
  validateContact,
} from './workflow-fit';

export const WorkflowFitSchema = z
  .object({
    experience: z.enum(EXPERIENCE_OPTIONS),
    spend: z.enum(SPEND_OPTIONS),
    hours: z.enum(HOURS_OPTIONS),
    wall: z.enum(WALL_OPTIONS),
    role: z.enum(ROLE_OPTIONS),
    price_decision: z.enum(PRICE_DECISIONS),
    channel: z.enum(CONTACT_CHANNELS),
    // Strip invisible control/format characters (bidi isolates, zero-width spaces)
    // pasted from social apps so they never enter the email subject or drop a lead.
    contact: z
      .string()
      .regex(/^[^\r\n]*$/, 'no newlines allowed')
      .transform(v => v.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()),
    // Browsers submit textarea line breaks as CRLF (\r\n), making a note that
    // fits the HTML maxlength arrive longer. Normalize \r\n to \n and trim
    // before enforcing NOTE_MAX_LENGTH.
    note: z
      .string()
      .optional()
      .default('')
      .transform(v => v.replace(/\r\n/g, '\n').trim())
      .pipe(z.string().max(NOTE_MAX_LENGTH)),
    hp_field: z.string().refine(v => v === '', { message: 'honeypot triggered' }),
  })
  .superRefine((data, ctx) => {
    const contactError = validateContact(data.channel, data.contact);
    if (contactError !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['contact'],
        message: contactError,
      });
    }
    const route = resolveRoute(data, data.price_decision);
    if (!needsContactGate(route)) {
      ctx.addIssue({
        code: 'custom',
        path: ['price_decision'],
        message: 'answers do not qualify for contact submission',
      });
    }
  });

export type WorkflowFitSubmission = z.infer<typeof WorkflowFitSchema>;
