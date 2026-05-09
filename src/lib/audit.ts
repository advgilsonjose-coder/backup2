import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase';
import { AuditLog } from '../types';

export async function createAuditLog(
  action: string, 
  targetId: string, 
  targetType: AuditLog['targetType'],
  details: string
) {
  try {
    const user = auth.currentUser;
    if (!user) return;

    await addDoc(collection(db, 'audit_logs'), {
      adminId: user.uid,
      adminName: user.displayName || user.email || 'Admin',
      action,
      targetId,
      targetType,
      details,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Failed to create audit log:", error);
  }
}
