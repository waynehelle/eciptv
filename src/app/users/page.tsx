'use client';
import { useEffect, useMemo } from 'react';
import { users as initialUsers } from '@/lib/data';
import { columns } from './components/columns';
import { DataTable } from './components/data-table';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import type { UserAccount } from '@/lib/types';
import { collection, doc, writeBatch } from 'firebase/firestore';

export default function UsersPage() {
  const { firestore, isUserLoading } = useFirebase();

  const usersQuery = useMemoFirebase(() => (firestore && !isUserLoading ? collection(firestore, 'users') : null), [firestore, isUserLoading]);
  const { data: users, isLoading: isLoadingUsers } = useCollection<UserAccount>(usersQuery);

  useEffect(() => {
    // Seed initial data
    if (firestore && !isLoadingUsers && users?.length === 0) {
      const batch = writeBatch(firestore);
      initialUsers.forEach(u => {
        const docRef = doc(firestore, 'users', u.id);
        batch.set(docRef, u);
      });
      batch.commit();
    }
  }, [firestore, users, isLoadingUsers]);


  return (
    <div className="space-y-8">
      <PageHeader title="Users" description="Manage all user accounts.">
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create User
        </Button>
      </PageHeader>
      <DataTable columns={columns} data={users || []} isLoading={isLoadingUsers || isUserLoading} />
    </div>
  );
}
