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

    let lastProgress = -1;
    const updateProgress = async (progress: number) => {
        const roundedProgress = Math.floor(progress);
        if (signal.aborted || roundedProgress <= lastProgress) return;
        lastProgress = roundedProgress;
        try {
            await setDoc(playlistDocRef, { progress: roundedProgress }, { merge: true });
        } catch (e) {
            console.warn("Could not update progress", e);
        }
    }
    
    await updateProgress(0);

    if (signal.aborted) throw new Error('Cancelled');
    const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
    const oldContentSnapshot = await getDocs(oldContentQuery);
    if (signal.aborted) throw new Error('Cancelled');
    
    await updateProgress(10); 

    const batchSize = 499;
    const oldDocs = oldContentSnapshot.docs;
    const totalDeletionBatches = Math.ceil(oldDocs.length / batchSize);
    for (let i = 0; i < oldDocs.length; i += batchSize) {
        if (signal.aborted) throw new Error('Cancelled');
        const batch = writeBatch(firestore);
        const chunk = oldDocs.slice(i, i + batchSize);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
        if(totalDeletionBatches > 0) {
            const deleteProgress = ((i + chunk.length) / oldDocs.length) * 40;
            await updateProgress(10 + deleteProgress);
        }
    }
    
    if (signal.aborted) throw new Error('Cancelled');
    await updateProgress(50); 

    const totalCreationBatches = Math.ceil(sanitizedContent.length / batchSize);
    for (let i = 0; i < sanitizedContent.length; i += batchSize) {
        if (signal.aborted) throw new Error('Cancelled');
        const batch = writeBatch(firestore);
        const chunk = sanitizedContent.slice(i, i + batchSize);
        chunk.forEach(item => {
            const contentDocRef = doc(firestore, 'content', item.id);
            batch.set(contentDocRef, item);
        });
        await batch.commit();
        if(totalCreationBatches > 0) {
            const createProgress = ((i + chunk.length) / sanitizedContent.length) * 50;
            await updateProgress(50 + createProgress);
        }
    }

    if (signal.aborted) throw new Error('Cancelled');

    await setDoc(playlistDocRef, {
        status: 'success',
        lastImported: new Date().toLocaleString(),
        channelCount: channels,
        movieCount: movies,
        showCount: shows,
        progress: 100,
    }, { merge: true });

    setTimeout(() => {
        setDocumentNonBlocking(playlistDocRef, { progress: null }, { merge: true });
    }, 2000);

    return { channels, movies, shows };
}
