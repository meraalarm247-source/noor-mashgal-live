import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  doc,
  collection,
  type Firestore,
} from 'firebase/firestore';

export const ADMIN_EMAIL = 'mushgalhaifatnur@gmail.com';
export const SHOP_ID = 'mashgal_haifat_noor';

const firebaseConfig = {
  apiKey: 'AIzaSyATsl-mAf81yYqCeQs4Wf1ihyl5eCba7r0',
  authDomain: 'masghal-noor.firebaseapp.com',
  projectId: 'masghal-noor',
  storageBucket: 'masghal-noor.firebasestorage.app',
  messagingSenderId: '836581915290',
  appId: '1:836581915290:web:a28704b906fc5d44fe3d23',
};

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

function isIOSStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIOS && standalone;
}

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: isIOSStandalone()
        ? persistentSingleTabManager({})
        : persistentMultipleTabManager(),
    }),
  });
} catch {
  try {
    dbInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager({}),
      }),
    });
  } catch {
    dbInstance = getFirestore(app);
  }
}

export const db: Firestore = dbInstance;
export const auth: Auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogleSmart(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completeRedirectSignIn(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// Firestore path helpers under /shops/mashgal_haifat_noor
export const shopDocRef = () => doc(db, 'shops', SHOP_ID);
export const karigarsColRef = () => collection(db, 'shops', SHOP_ID, 'karigars');
export const worksColRef = () => collection(db, 'shops', SHOP_ID, 'works');
export const editRequestsColRef = () => collection(db, 'shops', SHOP_ID, 'editRequests');
export const advancesColRef = () => collection(db, 'shops', SHOP_ID, 'advances');
export const paymentsColRef = () => collection(db, 'shops', SHOP_ID, 'payments');
export const expensesColRef = () => collection(db, 'shops', SHOP_ID, 'expenses');
export const customersColRef = () => collection(db, 'shops', SHOP_ID, 'customers');
export const customerEntriesColRef = (customerId: string) =>
  collection(db, 'shops', SHOP_ID, 'customers', customerId, 'entries');
