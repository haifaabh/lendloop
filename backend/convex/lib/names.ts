// How a person is shown to other members: first name and last initial,
// e.g. "Karim B.". Never the full name or the email.
export function publicName(user: { name?: string; email: string }): string {
  const parts = (user.name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return user.email.split("@")[0];
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
