'use client';

import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import type { ContentItem } from '@/lib/types';

export interface SyncStats {
    channels: number;
    movies: number;
    shows: number;
}

export async function runContentSync(
  firestore: Firestore,
  playlistId: string,
  importResult: { success: boolean; error?: string; content?: ContentItem[] },
  signal: AbortSignal
): Promise<SyncStats> {
    if (signal.aborted) throw new Error('Cancelled');

    if (!importResult.success || !importResult.content) {
        throw new Error(importResult.error || "An unknown error occurred during import.");
    }
    const playlistDocRef = doc(firestore, 'playlistSources', playlistId);
    
    // Sanitize incoming data to prevent stalls on invalid data.
    const sanitizedContent = importResult.content.map(item => {
        const sanitizedItem: ContentItem = {
            id: String(item.id || ''),
            playlistId: String(item.playlistId || ''),
            type: ['tv', 'movie', 'show'].includes(item.type) ? item.type : 'tv',
            title: String(item.title || 'Untitled'),
            description: String(item.description || ''),
            posterUrl: String(item.posterUrl || ''),
            groupId: item.groupId ? String(item.groupId) : null,
            originalGroupTitle: String(item.originalGroupTitle || 'Uncategorized'),
        };
        return sanitizedItem;
    }).filter(item => item.id && item.playlistId);


    const channels = sanitizedContent.filter(c => c.type === 'tv').length;
    const movies = sanitizedContent.filter(c => c.type === 'movie').length;
    const shows = sanitizedContent.filter(c => c.type === 'show').length;

    // Helper to update progress. We make this blocking to avoid race conditions
    // on the single playlist document, but we'll call it infrequently.
    const updateProgress = async (progress: number) => {
        if (signal.aborted) return; // Don't try to update if cancelled
        try {
            await setDoc(playlistDocRef, { progress }, { merge: true });
        } catch (e) {
            // It's not critical if a progress update fails, so we just log a warning.
            console.warn("Could not update progress", e);
        }
    }
    
    await updateProgress(0);

    if (signal.aborted) throw new Error('Cancelled');
    const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
    const oldContentSnapshot = await getDocs(oldContentQuery);
    if (signal.aborted) throw new Error('Cancelled');
    
    await updateProgress(10); // Deletion starts

    // Deletions in parallel batches
    const batchSize = 499;
    const deletePromises: Promise<void>[] = [];
    const oldDocs = oldContentSnapshot.docs;
    for (let i = 0; i < oldDocs.length; i += batchSize) {
        if (signal.aborted) throw new Error('Cancelled');
        const batch = writeBatch(firestore);
        const chunk = oldDocs.slice(i, i + batchSize);
        chunk.forEach(d => batch.delete(d.ref));
        deletePromises.push(batch.commit());
    }
    await Promise.all(deletePromises);
    
    if (signal.aborted) throw new Error('Cancelled');
    await updateProgress(50); // Deletion finished, creation starts

    // Creations in parallel batches
    const createPromises: Promise<void>[] = [];
    for (let i = 0; i < sanitizedContent.length; i += batchSize) {
        if (signal.aborted) throw new Error('Cancelled');
        const batch = writeBatch(firestore);
        const chunk = sanitizedContent.slice(i, i + batchSize);
        chunk.forEach(item => {
            const contentDocRef = doc(firestore, 'content', item.id);
            batch.set(contentDocRef, item);
        });
        createPromises.push(batch.commit());
    }
    await Promise.all(createPromises);

    if (signal.aborted) throw new Error('Cancelled');

    // Final blocking update for completion status
    await setDoc(playlistDocRef, {
        status: 'success',
        lastImported: new Date().toLocaleString(),
        channelCount: channels,
        movieCount: movies,
        showCount: shows,
        progress: 100,
    }, { merge: true });

    // Clean up progress bar after a short delay (non-blocking)
    setTimeout(() => {
        setDocumentNonBlocking(playlistDocRef, { progress: null }, { merge: true });
    }, 2000);

    return { channels, movies, shows };
}
