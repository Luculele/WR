// src/utils/cloudflareKV.ts

// Helper types if needed, though Cloudflare API responses might be simpler
// interface KVReadResponse<T> {
//   result: T | null;
//   success: boolean;
//   errors: any[];
//   messages: any[];
// }

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const KV_KEY = 'maintenance_paths'; // The key we use in KV

const BASE_URL = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/storage/kv/namespaces/${NAMESPACE_ID}`;

// --- Helper to Read maintenance paths from KV --- 
export async function readMaintenancePathsFromKV(): Promise<string[]> {
  if (!ACCOUNT_ID || !NAMESPACE_ID || !API_TOKEN) {
    console.error('[KV Read] Missing Cloudflare KV environment variables');
    return []; // Default to empty on config error
  }
  try {
    const response = await fetch(`${BASE_URL}/values/${KV_KEY}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store', // Ensure we don't cache this fetch
    });

    if (response.status === 404) {
      // console.log('[KV Read] Key not found, returning empty array.');
      return []; // Key doesn't exist yet, which is fine
    }
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[KV Read] Error reading from Cloudflare KV: ${response.status}`, errorText);
      return []; // Default to empty on error
    }

    // Cloudflare KV returns the value directly as the body for GET /values/{key}
    // It might be returned as plain text representing a JSON array
    const textValue = await response.text();
    try {
      const pages = JSON.parse(textValue);
      // Basic validation
      if (Array.isArray(pages) && pages.every(p => typeof p === 'string')) {
        return pages;
      } else {
        console.error('[KV Read] Value read from KV is not a valid string array:', textValue);
        return [];
      }
    } catch (parseError) {
      console.error('[KV Read] Failed to parse JSON from KV value:', textValue, parseError);
      return [];
    }
  } catch (error) {
    console.error('[KV Read] Exception fetching from Cloudflare KV:', error);
    return []; // Default to empty on exception
  }
}

// --- Helper to Write maintenance paths to KV --- 
export async function writeMaintenancePathsToKV(pages: string[]): Promise<boolean> {
  if (!ACCOUNT_ID || !NAMESPACE_ID || !API_TOKEN) {
    console.error('[KV Write] Missing Cloudflare KV environment variables');
    return false;
  }
  try {
     // PUT /values/{key} expects the value directly in the body
    const response = await fetch(`${BASE_URL}/values/${KV_KEY}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${API_TOKEN}`,
        'Content-Type': 'application/json', // Explicitly sending JSON
      },
      body: JSON.stringify(pages), // Send the array directly as a JSON string
    });

    if (!response.ok) {
       const errorText = await response.text();
       console.error(`[KV Write] Error writing to Cloudflare KV: ${response.status}`, errorText);
       return false;
    }
    // console.log(`[KV Write] Successfully wrote to Cloudflare KV: ${JSON.stringify(pages)}`);
    return true;
  } catch (error) {
     console.error('[KV Write] Exception writing to Cloudflare KV:', error);
     return false;
  }
} 