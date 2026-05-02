export async function computeSessionHash(ip: string, ua: string, profileId: string): Promise<string> {
  const today = new Date().toISOString().split("T")[0];
  const data = `${ip}:${ua}:${profileId}:${today}`;
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  const hash = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
  return hash;
}