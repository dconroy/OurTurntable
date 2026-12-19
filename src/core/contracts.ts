import { z } from "zod";

export const artistKindSchema = z.enum(["credited", "various", "unknown"]);
export type ArtistKind = z.infer<typeof artistKindSchema>;

export const householdNameSchema = z.string().trim().min(1).max(80);
export const displayNameSchema = z.string().trim().min(1).max(60);
export const emailSchema = z.string().trim().email().max(254);

export const signUpSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(72),
  displayName: displayNameSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const resetRequestSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(72),
});

export const createHouseholdSchema = z.object({
  name: householdNameSchema,
});

export const renameHouseholdSchema = z.object({
  name: householdNameSchema,
});

export const issueInviteSchema = z.object({
  email: emailSchema,
});

export const pendingInviteSchema = z.object({
  token: z.string().min(16).max(128),
});

export const trackInputSchema = z.object({
  discNumber: z.number().int().min(1).max(50).default(1),
  ordinal: z.number().int().min(1).max(200),
  positionText: z.string().trim().max(20).nullable().optional(),
  side: z.string().trim().max(8).nullable().optional(),
  title: z.string().trim().min(1).max(300),
  artistCredit: z.string().trim().max(300).nullable().optional(),
  durationMs: z.number().int().positive().nullable().optional(),
});

export const addCopySchema = z.object({
  creationKey: z.string().uuid(),
  artistKind: artistKindSchema,
  artistCredit: z.string().trim().max(300).nullable().optional(),
  title: z.string().trim().min(1).max(300),
  originalYear: z.number().int().min(1860).max(2100).nullable().optional(),
  genre: z.string().trim().max(80).nullable().optional(),
  tracks: z.array(trackInputSchema).max(200).optional(),
  location: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  ownerUserId: z.string().uuid().nullable().optional(),
  acquiredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  duplicateDecision: z
    .enum(["add_another", "different_album", "restore"])
    .nullable()
    .optional(),
  acknowledgedCopyIds: z.array(z.string().uuid()).optional(),
  albumId: z.string().uuid().nullable().optional(),
  releaseGroupId: z.string().uuid().nullable().optional(),
});

export const editCopySchema = z.object({
  expectedVersion: z.number().int().min(1),
  location: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  ownerUserId: z.string().uuid().nullable().optional(),
  acquiredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const versionedSchema = z.object({
  expectedVersion: z.number().int().min(1),
});

export const libraryQuerySchema = z.object({
  q: z.string().max(200).optional().default(""),
  sort: z.enum(["recent", "artist", "title", "year"]).optional().default("recent"),
  view: z.enum(["grid", "list"]).optional().default("grid"),
  cursor: z.string().max(200).optional(),
});

export const replaceTracksSchema = z.object({
  expectedVersion: z.number().int().min(1),
  tracks: z.array(trackInputSchema).max(200),
});

export const changeMatchSchema = z.object({
  expectedVersion: z.number().int().min(1),
  confirmedReleaseId: z.string().uuid().nullable(),
});

export const catalogSearchSchema = z.object({
  q: z.string().trim().min(1).max(200),
});

export const attachCatalogSchema = z.object({
  releaseId: z.string().min(1).max(80),
});

export const startSessionSchema = z.object({
  defaultLocation: z.string().trim().max(80).nullable().optional(),
  defaultOwnerUserId: z.string().uuid().nullable().optional(),
});

export const reviewScanSchema = z.object({
  expectedVersion: z.number().int().min(1),
  decision: z.enum(["confirm", "change", "manual", "discard"]),
  albumId: z.string().uuid().nullable().optional(),
  artistKind: artistKindSchema.optional(),
  artistCredit: z.string().trim().max(300).nullable().optional(),
  title: z.string().trim().max(300).optional(),
  location: z.string().trim().max(80).nullable().optional(),
  duplicateDecision: z.enum(["add_another", "different_album"]).nullable().optional(),
});

export const favoriteSchema = z.object({
  albumId: z.string().uuid(),
  favorite: z.boolean(),
});
