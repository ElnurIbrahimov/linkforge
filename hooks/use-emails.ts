import { useQuery } from "@tanstack/react-query";
import type { CollectedEmail } from "@/lib/types";
import { fetchJSON } from "./fetch-json";

export function useEmails() {
  return useQuery({
    queryKey: ["emails"],
    queryFn: () => fetchJSON("/api/emails"),
    select: (data) => data.emails as CollectedEmail[],
  });
}
