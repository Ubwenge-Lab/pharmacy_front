/**
 * Build the PUT /patients/profile body. The backend DTO validates dateOfBirth
 * with @IsDateString (optional), so an empty string is a 400: omit it instead.
 * insuranceCoverage is set by staff and rejected from patients, so it is dropped.
 */
export function buildProfilePayload<T extends { dateOfBirth?: string; insuranceCoverage?: unknown }>(
  profile: T,
): Omit<T, 'insuranceCoverage' | 'dateOfBirth'> & { dateOfBirth?: string } {
  const { insuranceCoverage: _verified, dateOfBirth, ...rest } = profile;
  void _verified;
  return dateOfBirth && dateOfBirth.trim() ? { ...rest, dateOfBirth } : rest;
}
