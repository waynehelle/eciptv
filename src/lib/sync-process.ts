'use client';

import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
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
    
    const importedContent = importResult.content;
    const channels = importedContent.filter(c => c.type === 'tv').length;
    const movies = importedContent.filter(c => c.type === 'movie').length;
    const shows = importedContent.filter(c => c.type === 'show').length;

    if (signal.aborted) throw new Error('Cancelled');
    const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
    const oldContentSnapshot = await getDocs(oldContentQuery);
    if (signal.aborted) throw new Error('Cancelled');
    const oldDocs = oldContentSnapshot.docs;

    const totalSteps = oldDocs.length + importedContent.length;

    const updateProgress = (currentSteps: number) => {
      if (signal.aborted) throw new Error('Cancelled');
      const progress = totalSteps > 0 ? Math.min(Math.round((currentSteps / totalSteps) * 100), 100) : 100;
      setDocumentNonBlocking(playlistDocRef, { progress }, { merge: true });
    };
    
    updateProgress(0);

    const batchSize = 499;

    const commitInParallelChunks = async (createBatchPromises: (() => Promise<void>)[], progressOffset: number) => {
        const promiseChunks: (() => Promise<void>)[][] = [];
        for (let i = 0; i < createBatchPromises.length; i += 5) {
            promiseChunks.push(createBatchPromises.slice(i, i + 5));
        }
        
        let completedDocs = 0;
        for (const chunk of promiseChunks) {
            if (signal.aborted) throw new Error('Cancelled');
            await Promise.all(chunk.map(p => p()));
            completedDocs += chunk.length * batchSize;
            updateProgress(progressOffset + completedDocs);
        }
    };

    if (oldDocs.length > 0) {
        const deleteBatchPromises: (() => Promise<void>)[] = [];
        for (let i = 0; i < oldDocs.length; i += batchSize) {
          const batch = writeBatch(firestore);
          const chunk = oldDocs.slice(i, i + batchSize);
          chunk.forEach(d => batch.delete(d.ref));
          deleteBatchPromises.push(() => batch.commit());
        }
        await commitInParallelChunks(deleteBatchPromises, 0);
    }
    
    if (signal.aborted) throw new Error('Cancelled');
    
    if (importedContent.length > 0) {
        const createBatchPromises: (() => Promise<void>)[] = [];
        for (let i = 0; i < importedContent.length; i += batchSize) {
            const batch = writeBatch(firestore);
            const chunk = importedContent.slice(i, i + batchSize);
            chunk.forEach(item => {
                const contentDocRef = doc(firestore, 'content', item.id);
                batch.set(contentDocRef, item);
            });
            createBatchPromises.push(() => batch.commit());
        }
        await commitInParallelChunks(createBatchPromises, oldDocs.length);
    }
    
    if (signal.aborted) throw new Error('Cancelled');
    updateProgress(totalSteps);

    setDocumentNonBlocking(playlistDocRef, {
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
