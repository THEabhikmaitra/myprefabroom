import { resolveAuthorProfile } from "./authorsCatalog";

export function getAuthorAvatarUrl(name?: string | null): string {
  return resolveAuthorProfile(name).avatarUrl;
}
