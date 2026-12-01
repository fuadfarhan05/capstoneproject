import { db, auth } from "./firebase";
import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { getEventKey } from "./utils/eventIdentity";

// Saved events live at users/{uid}/savedEvents/{source:eventId}.
// Provider-aware IDs prevent events from different providers from colliding.

// Saves an event under the logged-in user's saved list
export async function saveEvent(event) {
  const user = auth.currentUser;
  if (!user) throw new Error("Must be logged in to save events");

  const eventRef = doc(db, "users", user.uid, "savedEvents", getEventKey(event));
  return setDoc(eventRef, { ...event, savedAt: serverTimestamp() });
}

// Removes an event from the logged-in user's saved list
export async function unsaveEvent(savedDocumentId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Must be logged in to unsave events");

  const eventRef = doc(db, "users", user.uid, "savedEvents", savedDocumentId);
  return deleteDoc(eventRef);
}

// Calls onChange with the user's saved events (newest first) now and after
// every change, including ones made in other tabs or on other devices.
// Returns an unsubscribe function.
export function watchSavedEvents(uid, onChange, onError) {
  const savedQuery = query(
    collection(db, "users", uid, "savedEvents"),
    orderBy("savedAt", "desc")
  );
  return onSnapshot(
    savedQuery,
    (snapshot) =>
      onChange(
        snapshot.docs.map((d) => {
          // eslint-disable-next-line no-unused-vars
          const { savedAt, ...event } = d.data();
          return { ...event, savedDocumentId: d.id };
        })
      ),
    onError
  );
}
