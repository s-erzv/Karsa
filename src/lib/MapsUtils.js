/**
 * Utility for Google Maps API interactions.
 * Required environment variable: VITE_GOOGLE_MAPS_API_KEY
 */
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

/**
 * Converts a text address into geographic coordinates (latitude and longitude).
 * 
 * @param {string} address - The physical address to geocode.
 * @returns {Promise<{lat: number, lng: number} | null>} - Returns coordinates object or null if failed.
 */
export const geocodeAddress = async (address) => {
  if (!address || !GOOGLE_MAPS_API_KEY) return null;

  try {
    
    const normalizedQuery = address.toLowerCase().includes('indonesia') 
      ? address 
      : `${address}, Indonesia`;
    
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(normalizedQuery)}&key=${GOOGLE_MAPS_API_KEY}`
    );
    
    const data = await response.json();

    if (data.status === 'OK' && data.results?.[0]) {
      const { lat, lng } = data.results[0].geometry.location;
      return { lat, lng };
    }
    
    console.warn(`Geocoding failed for address: ${address}. Status: ${data.status}`);
    return null;
  } catch (error) {
    console.error("Geocoding service error:", error);
    return null;
  }
};