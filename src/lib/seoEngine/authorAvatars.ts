import {
  resolveAuthorProfile,
  resolveReviewerProfile,
  type AuthorProfileEntry,
} from "./authorsCatalog";
import type { SeoProfileRoleType } from "./countryDeskGenerator";

export function getAuthorAvatarUrl(
  nameOrSlug?: string | null,
  profileType: SeoProfileRoleType = "AUTHOR",
  explicitAvatarUrl?: string | null
): string {
  if (explicitAvatarUrl && explicitAvatarUrl.trim()) {
    return explicitAvatarUrl.trim();
  }
  const prof: AuthorProfileEntry =
    profileType === "REVIEWER"
      ? resolveReviewerProfile(nameOrSlug)
      : resolveAuthorProfile(nameOrSlug);
  return prof.avatarUrl;
}
