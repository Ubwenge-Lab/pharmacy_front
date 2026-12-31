export interface BranchFormValues {
  name: string;
  address: string;
  phone: string;
  branchManagerEmail: string;
  latitude: string;
  longitude: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the API's CreateBranchDto so problems show before the request. */
export function validateBranchForm(v: BranchFormValues) {
  const errors: Partial<Record<keyof BranchFormValues, string>> = {};
  const name = v.name.trim();
  const address = v.address.trim();
  if (name.length < 2) errors.name = 'Enter the branch name (2 to 100 characters).';
  else if (name.length > 100) errors.name = 'Keep the name under 100 characters.';
  if (address.length < 5) errors.address = 'Enter the street address (at least 5 characters).';
  else if (address.length > 255) errors.address = 'Keep the address under 255 characters.';
  const phone = v.phone.trim();
  if (!phone) errors.phone = 'Enter a phone number.';
  else if (phone.length > 20) errors.phone = 'Keep the phone number under 20 characters.';
  if (!EMAIL.test(v.branchManagerEmail.trim())) errors.branchManagerEmail = 'Enter a valid email for the manager.';
  const lat = Number(v.latitude);
  if (v.latitude.trim() === '' || Number.isNaN(lat)) errors.latitude = 'Enter a latitude, for example -1.9441.';
  else if (lat < -90 || lat > 90) errors.latitude = 'Latitude must be between -90 and 90.';
  const lng = Number(v.longitude);
  if (v.longitude.trim() === '' || Number.isNaN(lng)) errors.longitude = 'Enter a longitude, for example 30.0619.';
  else if (lng < -180 || lng > 180) errors.longitude = 'Longitude must be between -180 and 180.';
  return errors;
}
