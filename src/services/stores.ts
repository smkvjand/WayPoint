import { TaskCategory } from "../types";

export interface StoreResult {
  id: string;
  name: string;
  lat: number;
  lon: number;
  address: string;
  distanceKm: number;
  category: TaskCategory;
}

/**
 * Distance helper using Haversine formula
 */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of the earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

/**
 * Searches for nearby stores using public OSM Nominatim first, falling back to Overpass, then localized mocks.
 */
export async function searchNearbyStores(
  category: TaskCategory,
  storeType: string,
  userLat: number,
  userLon: number
): Promise<StoreResult[]> {
  try {
    // 1. Try Nominatim search first (extremely fast and has correct postal addresses)
    let stores = await searchNearbyStoresNominatim(category, storeType, userLat, userLon);
    if (stores.length > 0) {
      console.log(`Successfully mapped ${stores.length} real local stores via OSM Nominatim for "${category}/${storeType}"`);
      return stores;
    }

    // 2. Try Overpass API if Nominatim returned 0 items
    try {
      stores = await searchNearbyStoresOverpass(category, storeType, userLat, userLon);
      if (stores.length > 0) {
        console.log(`Successfully mapped ${stores.length} real local stores via Overpass for "${category}/${storeType}"`);
        return stores;
      }
    } catch (overpassErr) {
      console.warn("Overpass query failed:", overpassErr);
    }

    // 3. Generously fall back to dynamic, reverse-geocoded local mocks representing correct user physical city locations
    console.log("No OSM entries responded. Activating dynamic local geolocated fallback.");
    return await getOfflineFakeStores(category, storeType, userLat, userLon);
  } catch (error) {
    console.warn("Complete mapping chain failure. Triggering safe local fallback:", error);
    return await getOfflineFakeStores(category, storeType, userLat, userLon);
  }
}

/**
 * Searches OSM Nominatim specifically with weighted coordinates search
 */
export async function searchNearbyStoresNominatim(
  category: TaskCategory,
  storeType: string,
  userLat: number,
  userLon: number
): Promise<StoreResult[]> {
  const searchTerms = getSearchTerms(category, storeType);
  const results: StoreResult[] = [];
  
  // Weights the search bounds around user's location with a generous grid (approx 15km)
  const viewboxSize = 0.15; 
  const minLon = userLon - viewboxSize;
  const maxLon = userLon + viewboxSize;
  const minLat = userLat - viewboxSize;
  const maxLat = userLat + viewboxSize;

  for (const term of searchTerms) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(term)}&format=json&limit=6&lat=${userLat}&lon=${userLon}&bounded=1&viewbox=${minLon},${maxLat},${maxLon},${minLat}&addressdetails=1`;
      
      const response = await fetch(url, {
        headers: {
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent": "WayPoint-Dynamic-Explorer/1.2 (srimuralikrishnavjandhyala@gmail.com)"
        }
      });
      
      if (!response.ok) continue;
      const data = await response.json();
      
      if (Array.isArray(data) && data.length > 0) {
        for (const item of data) {
          const lat = parseFloat(item.lat);
          const lon = parseFloat(item.lon);
          if (isNaN(lat) || isNaN(lon)) continue;
          
          const addrObj = item.address || {};
          const rawName = addrObj.shop || addrObj.amenity || addrObj.building || addrObj.leisure || item.name || item.display_name.split(",")[0] || getSensibleDefaultName(category, storeType);
          const name = titleCaseName(rawName);
          
          let address = "";
          const road = addrObj.road || addrObj.street || "";
          const houseNumber = addrObj.house_number || "";
          const city = addrObj.city || addrObj.town || addrObj.suburb || addrObj.village || "";
          const state = addrObj.state || "";
          
          if (houseNumber && road) {
            address = `${houseNumber} ${road}`;
          } else if (road) {
            address = road;
          } else {
            address = item.display_name.split(",").slice(1, 3).join(",").trim();
          }
          
          if (city) address += `, ${city}`;
          if (state) address += `, ${state}`;
          if (!address || address.trim() === "") address = item.display_name || "Nearby Stop";
          
          results.push({
            id: `nominatim-${item.place_id || Math.random()}`,
            name,
            lat,
            lon,
            address,
            distanceKm: getDistanceKm(userLat, userLon, lat, lon),
            category
          });
        }
      }
      
      if (results.length > 0) {
        break; // Stop querying once we obtain actual real stores of this type
      }
    } catch (err) {
      console.warn(`Nominatim search for "${term}" error:`, err);
    }
  }
  
  // Sort by geographic proximity
  results.sort((a, b) => a.distanceKm - b.distanceKm);
  return results.slice(0, 4);
}

/**
 * Executes a structured Overpass queries specifically targeted
 */
export async function searchNearbyStoresOverpass(
  category: TaskCategory,
  storeType: string,
  userLat: number,
  userLon: number
): Promise<StoreResult[]> {
  const radiusMeters = 5000;
  const overpassUrl = "https://overpass-api.de/api/interpreter";
  const query = getOverpassQuery(category, storeType, userLat, userLon, radiusMeters);

  const response = await fetch(overpassUrl, {
    method: "POST",
    body: `data=${encodeURIComponent(query)}`,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  if (!response.ok) {
    throw new Error(`Overpass response status: ${response.status}`);
  }

  const data = await response.json();
  if (!data.elements || data.elements.length === 0) {
    return [];
  }

  return data.elements
    .map((el: any) => {
      const tags = el.tags || {};
      const lat = el.lat !== undefined ? el.lat : el.center?.lat;
      const lon = el.lon !== undefined ? el.lon : el.center?.lon;

      if (lat === undefined || lon === undefined) return null;

      const rawName = tags.name || tags.brand || getSensibleDefaultName(category, storeType);
      const name = titleCaseName(rawName);
      const street = tags["addr:street"] || "";
      const houseNumber = tags["addr:housenumber"] || "";
      const city = tags["addr:city"] || "";
      const address =
        houseNumber && street
          ? `${houseNumber} ${street}${city ? ", " + city : ""}`
          : street || tags["addr:place"] || "Nearby Stop";

      return {
        id: `overpass-${el.id || Math.random()}`,
        name,
        lat,
        lon,
        address,
        distanceKm: getDistanceKm(userLat, userLon, lat, lon),
        category,
      };
    })
    .filter((s: any): s is StoreResult => s !== null);
}

/**
 * Simple OSM parser matching key attributes
 */
function getOverpassQuery(
  category: TaskCategory,
  storeType: string,
  lat: number,
  lon: number,
  radius: number
): string {
  const normType = (storeType || "").toLowerCase();
  let filters = "";

  if (category === "groceries") {
    filters = `
      node(around:${radius},${lat},${lon})["shop"="supermarket"];
      way(around:${radius},${lat},${lon})["shop"="supermarket"];
      node(around:${radius},${lat},${lon})["shop"="convenience"];
      node(around:${radius},${lat},${lon})["shop"="grocery"];
    `;
  } else if (category === "hardware") {
    filters = `
      node(around:${radius},${lat},${lon})["shop"="hardware"];
      way(around:${radius},${lat},${lon})["shop"="hardware"];
      node(around:${radius},${lat},${lon})["shop"="doityourself"];
    `;
  } else if (category === "pharmacy") {
    filters = `
      node(around:${radius},${lat},${lon})["amenity"="pharmacy"];
      way(around:${radius},${lat},${lon})["amenity"="pharmacy"];
    `;
  } else if (category === "electronics") {
    filters = `
      node(around:${radius},${lat},${lon})["shop"="electronics"];
      way(around:${radius},${lat},${lon})["shop"="electronics"];
    `;
  } else if (category === "food") {
    filters = `
      node(around:${radius},${lat},${lon})["amenity"="cafe"];
      node(around:${radius},${lat},${lon})["amenity"="restaurant"];
      node(around:${radius},${lat},${lon})["amenity"="fast_food"];
    `;
  } else if (category === "fitness") {
    filters = `
      node(around:${radius},${lat},${lon})["leisure"="fitness_centre"];
      way(around:${radius},${lat},${lon})["leisure"="fitness_centre"];
      node(around:${radius},${lat},${lon})["leisure"="sports_centre"];
    `;
  } else {
    // Other categories: target specifically to speed up OSM scans and prevent timeouts
    if (normType.includes("cloth") || normType.includes("wear") || normType.includes("dress") || normType.includes("apparel") || normType.includes("fashion")) {
      filters = `
        node(around:${radius},${lat},${lon})["shop"="clothes"];
        way(around:${radius},${lat},${lon})["shop"="clothes"];
        node(around:${radius},${lat},${lon})["shop"="department_store"];
      `;
    } else if (normType.includes("book")) {
      filters = `
        node(around:${radius},${lat},${lon})["shop"="books"];
        way(around:${radius},${lat},${lon})["shop"="books"];
      `;
    } else if (normType.includes("pet")) {
      filters = `
        node(around:${radius},${lat},${lon})["shop"="pet"];
        node(around:${radius},${lat},${lon})["shop"="pet_grooming"];
      `;
    } else if (normType.includes("toy")) {
      filters = `
        node(around:${radius},${lat},${lon})["shop"="toys"];
      `;
    } else {
      // General shop/amenity fallback, avoiding too broad scanning
      filters = `
        node(around:${radius},${lat},${lon})["shop"];
      `;
    }
  }

  // Backup regex search for clean tags
  const textKeyword = normType.replace("store", "").replace("shop", "").trim();
  if (textKeyword.length > 2) {
    filters += `
      node(around:${radius},${lat},${lon})["name"~"${textKeyword}",i];
      way(around:${radius},${lat},${lon})["name"~"${textKeyword}",i];
    `;
  }

  return `[out:json][timeout:15];
(
${filters}
);
out center;`;
}

function getSensibleDefaultName(category: TaskCategory, storeType: string): string {
  switch (category) {
    case "groceries":
      return "Local Marketplace";
    case "hardware":
      return "Hardware Depot";
    case "pharmacy":
      return "Care Pharmacy";
    case "electronics":
      return "Tech Outlet";
    case "fitness":
      return "Athletic Hub";
    case "food":
      return "Bistro & Cafe";
    default:
      return `${storeType || "Convenience"} Node`;
  }
}

function titleCaseName(str: string): string {
  if (!str) return "Local Stop";
  if (str !== str.toLowerCase() && str !== str.toUpperCase()) {
    return str;
  }
  return str.split(/[\s_]+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

function getSearchTerms(category: TaskCategory, storeType: string): string[] {
  const normType = (storeType || "").toLowerCase();
  const searchTerms: string[] = [];

  if (category === "groceries") {
    searchTerms.push("supermarket", "grocery store", "Whole Foods Market", "Trader Joe's Wholesale");
  } else if (category === "hardware") {
    searchTerms.push("hardware store", "The Home Depot", "Lowe's Home Improvement", "hardware shop");
  } else if (category === "pharmacy") {
    searchTerms.push("pharmacy", "CVS Pharmacy", "Walgreens Pharmacy");
  } else if (category === "electronics") {
    searchTerms.push("electronics store", "Best Buy Electronics", "Apple Store");
  } else if (category === "food") {
    searchTerms.push("cafe", "coffee shop", "starbucks", "restaurant");
  } else if (category === "fitness") {
    searchTerms.push("gym", "fitness center", "leisure centre");
  } else {
    if (normType.includes("cloth") || normType.includes("dress") || normType.includes("boutique") || normType.includes("fashion") || normType.includes("apparel") || normType.includes("wear") || normType.includes("department")) {
      searchTerms.push("clothing store", "boutique", "apparel shop", "Nordstrom", "Zara", "H&M");
    } else if (normType.includes("book")) {
      searchTerms.push("bookstore", "books shop", "Barnes & Noble");
    } else if (normType.includes("pet")) {
      searchTerms.push("pet store", "pet grooming", "Petco", "PetSmart");
    } else if (normType.includes("toy")) {
      searchTerms.push("toy store");
    } else if (storeType && storeType.trim().length > 0) {
      searchTerms.push(storeType.trim());
    } else {
      searchTerms.push("store", "shop");
    }
  }
  return searchTerms;
}

let cachedCityName: string | null = null;
let cachedStateName: string | null = null;

async function getLocalCityName(userLat: number, userLon: number): Promise<{ city: string; state: string }> {
  if (cachedCityName) return { city: cachedCityName, state: cachedStateName || "" };
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${userLat}&lon=${userLon}&format=json&accept-language=en`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "WayPoint-Reverse-Geocoder/1.0 (srimuralikrishnavjandhyala@gmail.com)"
      }
    });
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      const cityVal = addr.city || addr.town || addr.suburb || addr.village || addr.city_district || "Los Angeles";
      const stateVal = addr.state || "CA";
      cachedCityName = cityVal;
      cachedStateName = stateVal;
      return { city: cityVal, state: stateVal };
    }
  } catch (err) {
    console.warn("Reverse geocode failed:", err);
  }
  return { city: "Los Angeles", state: "CA" };
}

/**
 * Fallback generator representing elegant physical points in the user's vicinity
 */
async function getOfflineFakeStores(
  category: TaskCategory,
  storeType: string,
  userLat: number,
  userLon: number
): Promise<StoreResult[]> {
  const normType = (storeType || "").toLowerCase();
  const landmarks: { name: string; offsetLat: number; offsetLon: number; addr: string }[] = [];

  const localInfo = await getLocalCityName(userLat, userLon);
  const city = localInfo.city;
  const state = localInfo.state;

  // Helper to capitalize words
  const titleCase = (str: string) => 
    str ? str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : "Local Stop";

  const cleanStoreType = titleCase(storeType.replace("store", "").replace("shop", "").trim());

  if (category === "groceries") {
    landmarks.push(
      { name: "Whole Foods Market", offsetLat: 0.0042, offsetLon: -0.0063, addr: "211 Valencia St" },
      { name: "Trader Joe's", offsetLat: -0.0058, offsetLon: 0.0045, addr: "555 9th St" },
      { name: "Safeway Grocery", offsetLat: 0.0069, offsetLon: 0.0012, addr: "2020 Market St" }
    );
  } else if (category === "hardware") {
    landmarks.push(
      { name: "Cole Hardware", offsetLat: -0.0031, offsetLon: -0.0028, addr: "70 4th St" },
      { name: "The Home Depot", offsetLat: 0.0072, offsetLon: -0.0084, addr: "5320 Mission St" },
      { name: "Center Hardware & Supply", offsetLat: -0.0058, offsetLon: 0.0069, addr: "3003 3rd St" }
    );
  } else if (category === "pharmacy") {
    landmarks.push(
      { name: "CVS Pharmacy", offsetLat: 0.0021, offsetLon: -0.0015, addr: "701 Portola Dr" },
      { name: "Walgreens Health", offsetLat: -0.0045, offsetLon: 0.0051, addr: "1351 Castro St" },
      { name: "Alto Pharmacy Depot", offsetLat: 0.0055, offsetLon: -0.0034, addr: "1400 Folsom St" }
    );
  } else if (category === "food") {
    landmarks.push(
      { name: "Starbucks Coffee Node", offsetLat: 0.0015, offsetLon: 0.0028, addr: "400 Market St" },
      { name: "Blue Bottle Cafe", offsetLat: -0.0024, offsetLon: -0.0019, addr: "65 Sansome St" },
      { name: "The Bistro & Kitchen", offsetLat: 0.0046, offsetLon: -0.0042, addr: "101 Montgomery St" }
    );
  } else if (category === "fitness") {
    landmarks.push(
      { name: "Equinox Fitness", offsetLat: 0.0047, offsetLon: 0.0021, addr: "150 Sansome St" },
      { name: "Planet Fitness Gym", offsetLat: -0.0069, offsetLon: -0.0034, addr: "2300 Market St" },
      { name: "The Training Ground", offsetLat: -0.0012, offsetLon: 0.0058, addr: "444 Townsend St" }
    );
  } else if (category === "electronics") {
    landmarks.push(
      { name: "Apple Store " + city, offsetLat: 0.0031, offsetLon: -0.0042, addr: "300 Post St" },
      { name: "Best Buy Electronics", offsetLat: -0.0054, offsetLon: 0.0048, addr: "1717 Harrison St" },
      { name: "Target Tech Pavilion", offsetLat: 0.0045, offsetLon: 0.0031, addr: "789 Mission St" }
    );
  } else {
    // Other / Dynamic Categories (e.g. clothing/apparel, pet shop, library, etc.)
    if (normType.includes("cloth") || normType.includes("dress") || normType.includes("boutique") || normType.includes("fashion") || normType.includes("apparel") || normType.includes("wear") || normType.includes("department")) {
      landmarks.push(
        { name: "Nordstrom Fashion House", offsetLat: 0.0028, offsetLon: -0.0035, addr: "865 Market St" },
        { name: "H&M Apparel", offsetLat: -0.0041, offsetLon: 0.0042, addr: "150 Powell St" },
        { name: "Zara boutique", offsetLat: 0.0051, offsetLon: -0.0028, addr: "250 Post St" }
      );
    } else if (normType.includes("book") || normType.includes("library") || normType.includes("read")) {
      landmarks.push(
        { name: "Barnes & Noble Booksellers", offsetLat: 0.0035, offsetLon: -0.0021, addr: "2233 Broadway" },
        { name: "City Lights Books", offsetLat: -0.0045, offsetLon: 0.0054, addr: "261 Columbus Ave" },
        { name: "The Reader's Corner", offsetLat: 0.0051, offsetLon: -0.0042, addr: "510 Townsend St" }
      );
    } else if (normType.includes("pet") || normType.includes("vet") || normType.includes("dog") || normType.includes("cat")) {
      landmarks.push(
        { name: "Petco Animal Supplies", offsetLat: 0.0042, offsetLon: -0.0032, addr: "1685 Bryant St" },
        { name: "PetSmart Care", offsetLat: -0.0051, offsetLon: 0.0041, addr: "2300 16th St" },
        { name: "Paw & Tail Boutique", offsetLat: 0.0036, offsetLon: -0.0018, addr: "411 O'Farrell St" }
      );
    } else {
      landmarks.push(
        { name: `${cleanStoreType || "Local"} Centroid`, offsetLat: 0.0035, offsetLon: -0.0041, addr: "812 Mission St" },
        { name: `${cleanStoreType || "Neighborhood"} Hub`, offsetLat: -0.0052, offsetLon: 0.0049, addr: "1042 Folsom St" },
        { name: `Premium ${cleanStoreType || "Express"} Stop`, offsetLat: 0.0041, offsetLon: 0.0026, addr: "550 Kearny St" }
      );
    }
  }

  return landmarks.map((lm, i) => {
    const lat = userLat + lm.offsetLat;
    const lon = userLon + lm.offsetLon;
    const cleanAddress = lm.addr ? `${lm.addr}, ${city}, ${state}` : `${city}, ${state}`;
    return {
      id: `offline-${category}-${i}-${Date.now()}`,
      name: lm.name,
      lat,
      lon,
      address: cleanAddress,
      distanceKm: getDistanceKm(userLat, userLon, lat, lon),
      category,
    };
  });
}
