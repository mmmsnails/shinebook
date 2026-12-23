export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, EmailAuthProvider, linkWithCredential, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, connectAuthEmulator } from 'firebase/auth';
export { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, getDoc, getDocFromServer, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, terminate, clearIndexedDbPersistence, connectFirestoreEmulator } from 'firebase/firestore';
