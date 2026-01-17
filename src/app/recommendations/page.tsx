'use client';

import { PageHeader } from '@/components/page-header';
import { RecommendationsForm } from './components/recommendations-form';
import type { UserAccount, ContentItem, CustomGroup } from '@/lib/types';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';

export default function RecommendationsPage() {
  const { firestore } = useFirebase();

  const usersQuery = useMemoFirebase(() => (firestore ? collection(firestore, 'users') : null), [firestore]);
  const { data: users, isLoading: isLoadingUsers } = useCollection<UserAccount>(usersQuery);

  const contentQuery = useMemoFirebase(() => (firestore ? collection(firestore, 'content') : null), [firestore]);
  const { data: contentCatalog, isLoading: isLoadingContent } = useCollection<ContentItem>(contentQuery);

  const customGroupsQuery = useMemoFirebase(() => (firestore ? collection(firestore, 'customGroups') : null), [firestore]);
  const { data: customGroups, isLoading: isLoadingCustomGroups } = useCollection<CustomGroup>(customGroupsQuery);


  const isLoading = isLoadingUsers || isLoadingContent || isLoadingCustomGroups;

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI-Powered Recommendations"
        description="Generate personalized content recommendations for users based on their activity and preferences."
      />
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-10 w-10 animate-spin" />
        </div>
      ) : (
        <RecommendationsForm
          users={users || []}
          contentCatalog={contentCatalog || []}
          customGroups={customGroups || []}
        />
      )}
    </div>
  );
}
