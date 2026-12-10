import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";

// Sign up a new user
export function signUp(email, password) {
  return createUserWithEmailAndPassword(auth, email, password);
}

// Log in an existing user
export function logIn(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

// Log out
export function logOut() {
  return signOut(auth);
}

// Track login state (use this to show/hide UI based on login status)
export function watchAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

// Profile pictures live in Firestore at profilePictures/{uid} as a small
// JPEG data URL (Firebase Storage isn't enabled for this project).
const PICTURE_SIZE = 256; // px, square
const PICTURE_QUALITY = 0.85;

// Center-crops the image to a square and shrinks it so the data URL stays
// far below Firestore's 1 MB document limit (usually ~20-40 KB).
async function toSquareDataUrl(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(PICTURE_SIZE, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  canvas
    .getContext("2d")
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size
    );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", PICTURE_QUALITY);
}

// Saves a new profile picture for the logged-in user. Returns the data URL.
export async function uploadProfilePicture(file) {
  const user = auth.currentUser;
  if (!user) throw new Error("You need to be logged in to change your picture");
  const dataUrl = await toSquareDataUrl(file);
  await setDoc(doc(db, "profilePictures", user.uid), {
    dataUrl,
    updatedAt: serverTimestamp(),
  });
  return dataUrl;
}

// Calls onChange with the user's picture (data URL) or null, now and on
// every change. Returns an unsubscribe function.
export function watchProfilePicture(uid, onChange, onError) {
  return onSnapshot(
    doc(db, "profilePictures", uid),
    (snap) => onChange(snap.exists() ? snap.data().dataUrl ?? null : null),
    onError
  );
}
