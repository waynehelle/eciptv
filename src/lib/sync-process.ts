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
    }).filter(item => item.id && item.playlistId); // Ensure basic IDs are present


    const channels = sanitizedContent.filter(c => c.type === 'tv').length;
    const movies = sanitizedContent.filter(c => c.type === 'movie').length;
    const shows = sanitizedContent.filter(c => c.type === 'show').length;

    if (signal.aborted) throw new Error('Cancelled');
    const oldContentQuery = query(collection(firestore, 'content'), where('playlistId', '==', playlistId));
    const oldContentSnapshot = await getDocs(oldContentQuery);
    if (signal.aborted) throw new Error('Cancelled');
    const oldDocs = oldContentSnapshot.docs;

    const totalSteps = oldDocs.length + sanitizedContent.length;
    let completedSteps = 0;
    let lastReportedProgress = -1;

    const updateProgress = async (force = false) => {
      if (signal.aborted) throw new Error('Cancelled');
      const progress = totalSteps > 0 ? Math.min(Math.round((completedSteps / totalSteps) * 100), 100) : 100;
      
      if (force || progress >= lastReportedProgress + 5) {
        try {
            await setDoc(playlistDocRef, { progress }, { merge: true });
        } catch (e) {
            console.warn("Could not update progress", e);
        }
        lastReportedProgress = progress;
      }
    };
    
    await updateProgress(true);

    const batchSize = 499;

    const commitBatchesSequentially = async (docList: any[], operation: 'delete' | 'create') => {
        for (let i = 0; i < docList.length; i += batchSize) {
            if (signal.aborted) throw new Error('Cancelled');
            const batch = writeBatch(firestore);
            const chunk = docList.slice(i, i + batchSize);

            if (operation === 'delete') {
                chunk.forEach(d => batch.delete(d.ref));
            } else { // create
                chunk.forEach(item => {
                    const contentDocRef = doc(firestore, 'content', item.id);
                    batch.set(contentDocRef, item);
                });
            }
            
            await batch.commit();
            completedSteps += chunk.length;
            await updateProgress();
        }
    };


    if (oldDocs.length > 0) {
        await commitBatchesSequentially(oldDocs, 'delete');
    }
    
    if (signal.aborted) throw new Error('Cancelled');
    
    if (sanitizedContent.length > 0) {
        await commitBatchesSequentially(sanitizedContent, 'create');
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
        // This final update can be non-blocking as it's just for cleanup
        setDocumentNonBlocking(playlistDocRef, { progress: null }, { merge: true });
    }, 2000);

    return { channels, movies, shows };
}
