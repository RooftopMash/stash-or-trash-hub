import { useEffect, useState } from "react";
import { fetchInbox, subscribeToRealtimeMessages } from "@/lib/messages";

export function useUnreadCount(userId: string | null | undefined) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) {
      setCount(0);
      return;
    }
    let mounted = true;

    const load = async () => {
      try {
        const conversations = await fetchInbox(userId);
        const total = conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
        if (mounted) setCount(total);
      } catch {
        if (mounted) setCount(0);
      }
    };
    void load();

    const unsubscribe = subscribeToRealtimeMessages({
      userId,
      onUpdate: () => void load(),
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [userId]);

  return count;
}
