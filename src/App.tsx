import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { KarigarOnboardingScreen, LoginScreen } from './components/AuthScreens';
import { KarigarPortal } from './components/KarigarPortal';
import { MalikPortal } from './components/MalikPortal';
import { ToastStack } from './components/PWAUI';
import {
  ADMIN_EMAIL,
  advancesColRef,
  auth,
  completeRedirectSignIn,
  customerEntriesColRef,
  customersColRef,
  db,
  editRequestsColRef,
  expensesColRef,
  karigarsColRef,
  paymentsColRef,
  shopDocRef,
  signInWithGoogleSmart,
  signOutUser,
  worksColRef,
} from './lib/firebase';
import {
  computeWorkShares,
  decryptBackupPayload,
  effectiveWorkPercentage,
  encryptBackupPayload,
  round2,
  todayISO,
  toMillis,
  triggerNotification,
} from './lib/ledger';
import type {
  Customer,
  CustomerEntry,
  CustomerEntryType,
  EditRequest,
  Karigar,
  KarigarTransaction,
  Language,
  ShopExpense,
  ShopInfo,
  ThemeMode,
  ToastNotice,
  WorkItem,
} from './types/shop';

const DEFAULT_SHOP: ShopInfo = {
  shopName: 'Mashgal Haifat Noor',
  phone: '',
  location: 'Saudi Arabia',
  broadcastMessage: '',
};

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return (localStorage.getItem('mhn_lang') as Language) || 'roman_ur';
    } catch {
      return 'roman_ur';
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('mhn_theme') as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);

  const [shopInfo, setShopInfo] = useState<ShopInfo>(DEFAULT_SHOP);
  const [karigars, setKarigars] = useState<Karigar[]>([]);
  const [selfKarigar, setSelfKarigar] = useState<Karigar | null>(null);
  const [karigarResolved, setKarigarResolved] = useState(false);

  const [works, setWorks] = useState<WorkItem[]>([]);
  const [editRequests, setEditRequests] = useState<EditRequest[]>([]);
  const [advances, setAdvances] = useState<KarigarTransaction[]>([]);
  const [payments, setPayments] = useState<KarigarTransaction[]>([]);
  const [expenses, setExpenses] = useState<ShopExpense[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerEntriesMap, setCustomerEntriesMap] = useState<Record<string, CustomerEntry[]>>({});

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  // Refs for detecting real-time additions/changes after initial snapshot hydration
  const hydratedRef = useRef<{
    shop: boolean;
    works: boolean;
    karigars: boolean;
    edits: boolean;
  }>({ shop: false, works: false, karigars: false, edits: false });
  const lastBroadcastRef = useRef<string>('');

  const pushToast = useCallback((title: string, body: string, tone: ToastNotice['tone'] = 'gold') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ id, title, body, tone }, ...prev].slice(0, 4));
    triggerNotification(title, body);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 6000);
  }, []);

  // Sync dark/light mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('mhn_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('mhn_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Complete any redirect auth + watch Firebase Auth state
  useEffect(() => {
    completeRedirectSignIn();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSelfKarigar(null);
        setKarigarResolved(false);
        hydratedRef.current = { shop: false, works: false, karigars: false, edits: false };
      }
    });
    return () => unsub();
  }, []);

  const isMalik = !!user?.email && user.email.toLowerCase() === ADMIN_EMAIL;

  // Live Shop Document Listener
  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(shopDocRef(), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as ShopInfo;
        setShopInfo({
          shopName: data.shopName || 'Mashgal Haifat Noor',
          phone: data.phone || '',
          location: data.location || '',
          broadcastMessage: data.broadcastMessage || '',
          broadcastUpdatedAt: data.broadcastUpdatedAt,
        });
        const msg = data.broadcastMessage || '';
        if (hydratedRef.current.shop && msg && msg !== lastBroadcastRef.current) {
          pushToast('Shop Broadcast', msg, 'gold');
        }
        lastBroadcastRef.current = msg;
      }
      hydratedRef.current.shop = true;
    });
    return () => unsub();
  }, [user, pushToast]);

  // Role Routing & Firestore Listeners
  useEffect(() => {
    if (!user) return;
    const unsubs: Unsubscribe[] = [];

    if (isMalik) {
      // Malik Admin Mode: listen to all shop subcollections
      unsubs.push(
        onSnapshot(query(karigarsColRef(), orderBy('createdAt', 'desc')), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Karigar);
          setKarigars(list);
          if (hydratedRef.current.karigars) {
            for (const change of snap.docChanges()) {
              if (change.type === 'added') {
                const k = change.doc.data() as Karigar;
                if (k.status === 'pending') {
                  pushToast('New Karigar Request', `${k.name} (${k.email})`, 'amber');
                }
              }
            }
          }
          hydratedRef.current.karigars = true;
        }, () => {
          // Fallback without orderBy if createdAt missing on older docs
          onSnapshot(karigarsColRef(), (snap) => {
            setKarigars(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Karigar));
          });
        })
      );

      unsubs.push(
        onSnapshot(worksColRef(), (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as WorkItem)
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setWorks(list);
          if (hydratedRef.current.works) {
            for (const change of snap.docChanges()) {
              const w = change.doc.data() as WorkItem;
              if (change.type === 'added') {
                pushToast('Naya Kaam / New Work', `${w.title} · SAR ${w.bookedAmount}`, 'gold');
              } else if (change.type === 'modified' && w.specialShareStatus === 'pending') {
                pushToast('Special Share Request', `${w.title} (${w.requestedPercentage}%)`, 'amber');
              }
            }
          }
          hydratedRef.current.works = true;
        })
      );

      unsubs.push(
        onSnapshot(editRequestsColRef(), (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as EditRequest)
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setEditRequests(list);
          if (hydratedRef.current.edits) {
            for (const change of snap.docChanges()) {
              if (change.type === 'modified') {
                const er = change.doc.data() as EditRequest;
                if (er.status === 'approved' || er.status === 'rejected') {
                  pushToast(`Price Edit ${er.status}`, `SAR ${er.oldAmount} → SAR ${er.newAmount}`, 'emerald');
                }
              }
            }
          }
          hydratedRef.current.edits = true;
        })
      );

      unsubs.push(
        onSnapshot(advancesColRef(), (snap) => {
          setAdvances(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as KarigarTransaction));
        })
      );

      unsubs.push(
        onSnapshot(paymentsColRef(), (snap) => {
          setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as KarigarTransaction));
        })
      );

      unsubs.push(
        onSnapshot(expensesColRef(), (snap) => {
          setExpenses(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ShopExpense));
        })
      );

      // Customers + per-customer entries subcollection listeners
      const entryUnsubs: Record<string, Unsubscribe> = {};
      unsubs.push(
        onSnapshot(customersColRef(), (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as Customer)
            .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
          setCustomers(list);

          const activeIds = new Set(list.map((c) => c.id));
          for (const id of Object.keys(entryUnsubs)) {
            if (!activeIds.has(id)) {
              entryUnsubs[id]();
              delete entryUnsubs[id];
              setCustomerEntriesMap((prev) => {
                const copy = { ...prev };
                delete copy[id];
                return copy;
              });
            }
          }
          for (const c of list) {
            if (!entryUnsubs[c.id]) {
              entryUnsubs[c.id] = onSnapshot(customerEntriesColRef(c.id), (eSnap) => {
                const entries = eSnap.docs
                  .map((ed) => ({ id: ed.id, ...ed.data() }) as CustomerEntry)
                  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || toMillis(b.createdAt) - toMillis(a.createdAt));
                setCustomerEntriesMap((prev) => ({ ...prev, [c.id]: entries }));
              });
            }
          }
        })
      );
      unsubs.push(() => {
        Object.values(entryUnsubs).forEach((fn) => fn());
      });
    } else {
      // Karigar Mode: live listener on /shops/mashgal_haifat_noor/karigars matching email or uid
      const emailQ = query(karigarsColRef(), where('email', '==', user.email || ''));
      let docSnapRecord: Karigar | null = null;
      let querySnapRecord: Karigar | null = null;

      const reconcileSelf = () => {
        const record = docSnapRecord || querySnapRecord;
        setSelfKarigar(record);
        setKarigarResolved(true);
        if (record?.status === 'blocked') {
          setBlockedNotice(
            lang === 'roman_ur'
              ? 'Aap ka account Malik ne block kar diya hai.'
              : 'Your account has been blocked by the owner.'
          );
          signOutUser();
        }
      };

      unsubs.push(
        onSnapshot(doc(karigarsColRef(), user.uid), (d) => {
          docSnapRecord = d.exists() ? ({ id: d.id, ...d.data() } as Karigar) : null;
          reconcileSelf();
        })
      );
      unsubs.push(
        onSnapshot(emailQ, (snap) => {
          querySnapRecord = snap.empty
            ? null
            : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as Karigar);
          reconcileSelf();
        })
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, isMalik, pushToast, lang]);

  // Active Karigar Data Listeners
  useEffect(() => {
    if (!user || isMalik || selfKarigar?.status !== 'active') return;
    const matchIds = Array.from(new Set([user.uid, selfKarigar.id]));

    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(query(worksColRef(), where('karigarId', 'in', matchIds)), (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as WorkItem)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setWorks(list);
        if (hydratedRef.current.works) {
          for (const change of snap.docChanges()) {
            if (change.type === 'modified') {
              const w = change.doc.data() as WorkItem;
              if (w.specialShareStatus === 'approved' || w.specialShareStatus === 'rejected') {
                pushToast(`Special Share ${w.specialShareStatus}`, w.title, 'emerald');
              }
            }
          }
        }
        hydratedRef.current.works = true;
      })
    );

    unsubs.push(
      onSnapshot(query(editRequestsColRef(), where('karigarId', 'in', matchIds)), (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as EditRequest)
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setEditRequests(list);
        if (hydratedRef.current.edits) {
          for (const change of snap.docChanges()) {
            if (change.type === 'added') {
              const er = change.doc.data() as EditRequest;
              if (er.status === 'pending') {
                pushToast(
                  'Malik Price Edit Request',
                  `SAR ${er.oldAmount} → SAR ${er.newAmount}`,
                  'amber'
                );
              }
            }
          }
        }
        hydratedRef.current.edits = true;
      })
    );

    unsubs.push(
      onSnapshot(query(advancesColRef(), where('karigarId', 'in', matchIds)), (snap) => {
        setAdvances(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as KarigarTransaction));
      })
    );

    unsubs.push(
      onSnapshot(query(paymentsColRef(), where('karigarId', 'in', matchIds)), (snap) => {
        setPayments(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as KarigarTransaction));
      })
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, isMalik, selfKarigar, pushToast]);

  const handleSignIn = async () => {
    setAuthError(null);
    setBlockedNotice(null);
    setSigningIn(true);
    try {
      await signInWithGoogleSmart();
    } catch (err) {
      setAuthError((err as Error).message || 'Google Sign-In failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] dark:bg-[#140D0D] text-[#8B0000] dark:text-[#F3D97E] font-display text-xl">
        Mashgal Haifat Noor...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        lang={lang}
        theme={theme}
        onToggleLang={() => setLang((l) => (l === 'roman_ur' ? 'en' : 'roman_ur'))}
        onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        onSignIn={handleSignIn}
        signingIn={signingIn}
        errorMsg={authError}
        blockedNotice={blockedNotice}
      />
    );
  }

  // Malik Admin Mode
  if (isMalik) {
    return (
      <>
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
        />
        <MalikPortal
          lang={lang}
          theme={theme}
          shopInfo={shopInfo}
          karigars={karigars}
          works={works}
          editRequests={editRequests}
          advances={advances}
          payments={payments}
          expenses={expenses}
          customers={customers}
          customerEntriesMap={customerEntriesMap}
          notifPermission={notifPermission}
          onToggleLang={() => setLang((l) => (l === 'roman_ur' ? 'en' : 'roman_ur'))}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onRequestNotifications={handleRequestNotifications}
          onSignOut={signOutUser}
          onApproveKarigar={async (k, percentage) => {
            await updateDoc(doc(karigarsColRef(), k.id), {
              status: 'active',
              percentage,
              createdAt: k.createdAt || Timestamp.now(),
            });
            pushToast('Karigar Approved', `${k.name} (${percentage}%)`, 'emerald');
          }}
          onRejectKarigar={async (k) => {
            await updateDoc(doc(karigarsColRef(), k.id), { status: 'rejected' });
          }}
          onApproveSpecialShare={async (w) => {
            const newPct = w.requestedPercentage || w.karigarPercentage;
            const amt = w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount;
            const { karigarShare, shopShare } = computeWorkShares(amt, newPct);
            await updateDoc(doc(worksColRef(), w.id), {
              specialShareStatus: 'approved',
              karigarPercentage: newPct,
              karigarShare,
              shopShare,
            });
            pushToast('Special Share Approved', `${w.title} → ${newPct}%`, 'emerald');
          }}
          onRejectSpecialShare={async (w) => {
            await updateDoc(doc(worksColRef(), w.id), { specialShareStatus: 'rejected' });
          }}
          onDeliverWork={async (w, enteredAmount) => {
            if (enteredAmount < w.bookedAmount) {
              // Create editRequest for Karigar approval instead of forcing
              await addDoc(editRequestsColRef(), {
                workId: w.id,
                karigarId: w.karigarId,
                oldAmount: w.bookedAmount,
                newAmount: enteredAmount,
                status: 'pending',
                createdAt: Timestamp.now(),
              });
              pushToast(
                'Edit Request Sent',
                `${w.title}: SAR ${w.bookedAmount} → SAR ${enteredAmount}`,
                'amber'
              );
              return 'edit_requested';
            }
            const pct = effectiveWorkPercentage(w);
            const { karigarShare, shopShare } = computeWorkShares(enteredAmount, pct);
            await updateDoc(doc(worksColRef(), w.id), {
              status: 'delivered',
              deliveredAmount: enteredAmount,
              karigarShare,
              shopShare,
            });
            pushToast('Delivered', `${w.title} · SAR ${enteredAmount}`, 'emerald');
            return 'delivered';
          }}
          onRequestPriceEdit={async (w, newAmount) => {
            const oldAmount = w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount;
            await addDoc(editRequestsColRef(), {
              workId: w.id,
              karigarId: w.karigarId,
              oldAmount,
              newAmount,
              status: 'pending',
              createdAt: Timestamp.now(),
            });
            pushToast('Edit Request Sent', `${w.title} → SAR ${newAmount}`, 'amber');
          }}
          onAddKarigarTxn={async (kind, karigarId, amount, date, note) => {
            const col = kind === 'advance' ? advancesColRef() : paymentsColRef();
            await addDoc(col, {
              karigarId,
              amount: round2(amount),
              date,
              note,
              createdAt: Timestamp.now(),
            });
            pushToast(kind === 'advance' ? 'Advance Added' : 'Payment Added', `SAR ${amount}`, 'emerald');
          }}
          onToggleBlockKarigar={async (k) => {
            const nextStatus = k.status === 'blocked' ? 'active' : 'blocked';
            await updateDoc(doc(karigarsColRef(), k.id), { status: nextStatus });
          }}
          onScheduleDeleteKarigar={async (k) => {
            const targetMs = Date.now() + 30 * 24 * 60 * 60 * 1000;
            await updateDoc(doc(karigarsColRef(), k.id), {
              deleteScheduledAt: Timestamp.fromMillis(targetMs),
            });
          }}
          onCancelDeleteKarigar={async (k) => {
            await updateDoc(doc(karigarsColRef(), k.id), {
              deleteScheduledAt: null,
            });
          }}
          onDeleteImmediateKarigar={async (k) => {
            await deleteDoc(doc(karigarsColRef(), k.id));
          }}
          onAddExpense={async (data) => {
            await addDoc(expensesColRef(), {
              title: data.title,
              amount: round2(data.amount),
              category: data.category,
              date: data.date,
              notes: data.notes,
              createdAt: Timestamp.now(),
            });
          }}
          onDeleteExpense={async (id) => {
            await deleteDoc(doc(expensesColRef(), id));
          }}
          onAddCustomer={async (name, phone) => {
            await addDoc(customersColRef(), {
              name,
              phone,
              createdAt: Timestamp.now(),
            });
          }}
          onDeleteCustomer={async (customerId) => {
            const entriesSnap = await getDocs(customerEntriesColRef(customerId));
            const batch = writeBatch(db);
            entriesSnap.docs.forEach((d) => batch.delete(d.ref));
            batch.delete(doc(customersColRef(), customerId));
            await batch.commit();
          }}
          onAddCustomerEntry={async (customerId, type, amount, date, note) => {
            await addDoc(customerEntriesColRef(customerId), {
              customerId,
              type,
              amount: round2(amount),
              date,
              note,
              createdAt: Timestamp.now(),
            });
          }}
          onDeleteCustomerEntry={async (customerId, entryId) => {
            await deleteDoc(doc(customerEntriesColRef(customerId), entryId));
          }}
          onSaveShopInfo={async (info) => {
            await setDoc(shopDocRef(), info, { merge: true });
          }}
          onSendBroadcast={async (message) => {
            await setDoc(
              shopDocRef(),
              {
                broadcastMessage: message,
                broadcastUpdatedAt: Timestamp.now(),
              },
              { merge: true }
            );
          }}
          onExportEncrypted={async (passphrase) => {
            const customerPayload = customers.map((c) => ({
              ...c,
              entries: customerEntriesMap[c.id] || [],
            }));
            const payload = {
              shopInfo,
              karigars,
              works,
              editRequests,
              advances,
              payments,
              expenses,
              customers: customerPayload,
            };
            const encryptedText = await encryptBackupPayload(payload, passphrase);
            const blob = new Blob([encryptedText], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Mashgal_Haifat_Noor_Backup_${todayISO()}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          onImportEncrypted={async (fileText, passphrase) => {
            type BackupData = {
              shopInfo?: ShopInfo;
              karigars?: Karigar[];
              works?: WorkItem[];
              editRequests?: EditRequest[];
              advances?: KarigarTransaction[];
              payments?: KarigarTransaction[];
              expenses?: ShopExpense[];
              customers?: Array<Customer & { entries?: CustomerEntry[] }>;
            };
            const data = await decryptBackupPayload<BackupData>(fileText, passphrase);
            if (data.shopInfo) {
              await setDoc(shopDocRef(), data.shopInfo, { merge: true });
            }
            const writeList = async (col: ReturnType<typeof karigarsColRef>, items?: Array<{ id: string }>) => {
              if (!items) return;
              for (let i = 0; i < items.length; i += 350) {
                const batch = writeBatch(db);
                for (const item of items.slice(i, i + 350)) {
                  const { id, ...rest } = item;
                  batch.set(doc(col, id), rest, { merge: true });
                }
                await batch.commit();
              }
            };
            await writeList(karigarsColRef(), data.karigars);
            await writeList(worksColRef(), data.works);
            await writeList(editRequestsColRef(), data.editRequests);
            await writeList(advancesColRef(), data.advances);
            await writeList(paymentsColRef(), data.payments);
            await writeList(expensesColRef(), data.expenses);
            if (data.customers) {
              for (const c of data.customers) {
                const { id, entries, ...rest } = c;
                await setDoc(doc(customersColRef(), id), rest, { merge: true });
                if (entries && entries.length > 0) {
                  await writeList(customerEntriesColRef(id), entries);
                }
              }
            }
          }}
          onFactoryReset={async () => {
            const deleteAllInCol = async (col: ReturnType<typeof worksColRef>) => {
              const snap = await getDocs(col);
              for (let i = 0; i < snap.docs.length; i += 350) {
                const batch = writeBatch(db);
                snap.docs.slice(i, i + 350).forEach((d) => batch.delete(d.ref));
                await batch.commit();
              }
            };
            const custSnap = await getDocs(customersColRef());
            for (const c of custSnap.docs) {
              await deleteAllInCol(customerEntriesColRef(c.id));
            }
            await deleteAllInCol(customersColRef());
            await deleteAllInCol(worksColRef());
            await deleteAllInCol(editRequestsColRef());
            await deleteAllInCol(advancesColRef());
            await deleteAllInCol(paymentsColRef());
            await deleteAllInCol(expensesColRef());
            pushToast('Database Reset', 'All ledger data has been cleared to zero.', 'amber');
          }}
        />
      </>
    );
  }

  // Karigar Mode Routing
  if (!karigarResolved) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] dark:bg-[#140D0D] text-[#8B0000] dark:text-[#F3D97E] font-display text-xl">
        Mashgal Haifat Noor...
      </div>
    );
  }

  if (!selfKarigar || selfKarigar.status === 'pending' || selfKarigar.status === 'rejected') {
    return (
      <KarigarOnboardingScreen
        lang={lang}
        userEmail={user.email || ''}
        defaultName={user.displayName || ''}
        karigarRecord={selfKarigar}
        onSubmitJoin={async (name) => {
          await setDoc(
            doc(karigarsColRef(), user.uid),
            {
              name,
              email: user.email || '',
              percentage: selfKarigar?.percentage || 50,
              status: 'pending',
              requestedAt: Timestamp.now(),
            },
            { merge: true }
          );
        }}
        onSignOut={signOutUser}
      />
    );
  }

  return (
    <>
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
      />
      <KarigarPortal
        lang={lang}
        theme={theme}
        userUid={user.uid}
        shopInfo={shopInfo}
        karigar={selfKarigar}
        works={works}
        advances={advances}
        payments={payments}
        editRequests={editRequests}
        notifPermission={notifPermission}
        onToggleLang={() => setLang((l) => (l === 'roman_ur' ? 'en' : 'roman_ur'))}
        onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        onRequestNotifications={handleRequestNotifications}
        onSignOut={signOutUser}
        onAddWork={async ({ title, bookedAmount, photoBase64 }) => {
          const pct = selfKarigar.percentage || 50;
          const { karigarShare, shopShare } = computeWorkShares(bookedAmount, pct);
          await addDoc(worksColRef(), {
            karigarId: user.uid,
            title,
            bookedAmount: round2(bookedAmount),
            deliveredAmount: 0,
            status: 'pending',
            karigarPercentage: pct,
            karigarShare,
            shopShare,
            requestedPercentage: null,
            specialShareStatus: 'none',
            specialShareNote: '',
            ...(photoBase64
              ? {
                  photoBase64,
                  photoUploadedAt: Timestamp.now(),
                }
              : {}),
            createdAt: Timestamp.now(),
          });
          pushToast(
            photoBase64 ? 'Work + Photo Added' : 'Work Added (No Photo)',
            `${title} · SAR ${bookedAmount}`,
            'emerald'
          );
        }}
        onUpdateWorkPhoto={async (workId, photoBase64) => {
          await updateDoc(doc(worksColRef(), workId), {
            photoBase64,
            photoUploadedAt: Timestamp.now(),
          });
          pushToast('Photo Uploaded', 'Tasveer save ho gayi hai.', 'emerald');
        }}
        onDeleteWork={async (workId) => {
          await deleteDoc(doc(worksColRef(), workId));
        }}
        onRequestSpecialShare={async (work, requestedPercentage, note) => {
          await updateDoc(doc(worksColRef(), work.id), {
            requestedPercentage,
            specialShareStatus: 'pending',
            specialShareNote: note,
          });
          pushToast('Special Share Requested', `${work.title} → ${requestedPercentage}%`, 'gold');
        }}
        onRespondEditRequest={async (req, work, approve) => {
          await updateDoc(doc(editRequestsColRef(), req.id), {
            status: approve ? 'approved' : 'rejected',
          });
          if (approve && work) {
            const pct = effectiveWorkPercentage(work, selfKarigar.percentage);
            const { karigarShare, shopShare } = computeWorkShares(req.newAmount, pct);
            await updateDoc(doc(worksColRef(), work.id), {
              status: 'delivered',
              deliveredAmount: round2(req.newAmount),
              karigarShare,
              shopShare,
            });
          }
          pushToast(
            approve ? 'Price Edit Approved' : 'Price Edit Rejected',
            `SAR ${req.oldAmount} → SAR ${req.newAmount}`,
            approve ? 'emerald' : 'amber'
          );
        }}
      />
    </>
  );
}
