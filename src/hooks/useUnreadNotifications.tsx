import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getFirestoreNotifications } from "@/services/firestoreService";

/** Live unread notification count for the signed-in user. */
export function useUnreadNotifications(userId: string | null | undefined) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) {
      setCount(0);
      return;
    }
    let mounted = true;

    const loadFromFirestore = async () => {
      if (auth.currentUser?.uid !== userId) {
        if (mounted) setCount(0);
        return;
      }
      try {
        const list = await getFirestoreNotifications(userId);
        if (mounted) setCount(list.filter((n) => !n.read).length);
      } catch {
        if (mounted) setCount(0);
      }
    };

    void loadFromFirestore();

    let unsub: (() => void) | null = null;
    if (auth.currentUser?.uid === userId) {
      try {
        const q = query(collection(db, "notifications"), where("userId", "==", userId));
        unsub = onSnapshot(
          q,
          (snap) => {
            if (!mounted) return;
            const unread = snap.docs.filter((d) => !d.data().read).length;
            setCount(unread);
          },
          () => {
            // Non-blocking listener
          },
        );
      } catch {
        unsub = null;
      }
    }

    return () => {
      mounted = false;
      unsub?.();
    };
  }, [userId]);

  return count;
}
